"""Tests for Hugging Face model downloads, settings, assessment results, and explainability."""

import sys
import types
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from ai.agents.detect.classifier import FraudTextClassifier
from ai.agents.risk.agent import run_risk_agent
from backend.api.routes.showcase import (
    _ADMIN_SETTINGS,
    _DEMO_ASSESSMENTS,
    _DEMO_CASES,
    _DOWNLOADED_MODELS,
    _LOCAL_MODEL_CATALOG,
    _WARMED_MODELS,
)
from backend.core.config import settings
from backend.main import app
from shared.contracts.risk import IntelMatch, InvestigationRequest, MLSignalScore, RiskSignal
from shared.services.vectorstore.advisories import HFEmbeddingClient

client = TestClient(app)


@pytest.fixture(autouse=True)
def _restore_showcase_state():
    """Preserve global showcase and settings state across tests."""
    saved_admin = dict(_ADMIN_SETTINGS)
    saved_cls = settings.hf_classification_model
    saved_emb = settings.hf_embedding_model
    saved_cases = list(_DEMO_CASES)
    saved_assessments = dict(_DEMO_ASSESSMENTS)
    saved_downloaded = set(_DOWNLOADED_MODELS)
    saved_warmed = set(_WARMED_MODELS)
    try:
        yield
    finally:
        _ADMIN_SETTINGS.clear()
        _ADMIN_SETTINGS.update(saved_admin)
        settings.hf_classification_model = saved_cls
        settings.hf_embedding_model = saved_emb
        _DEMO_CASES[:] = saved_cases
        _DEMO_ASSESSMENTS.clear()
        _DEMO_ASSESSMENTS.update(saved_assessments)
        _DOWNLOADED_MODELS.clear()
        _DOWNLOADED_MODELS.update(saved_downloaded)
        _WARMED_MODELS.clear()
        _WARMED_MODELS.update(saved_warmed)


def test_download_all_catalog_classification_and_embedding_models(tmp_path, monkeypatch) -> None:
    import huggingface_hub

    _DOWNLOADED_MODELS.clear()
    _WARMED_MODELS.clear()
    monkeypatch.setenv("HF_HOME", str(tmp_path))

    def _fake_snapshot_download(repo_id: str, local_dir: str, token: str | None = None) -> str:
        Path(local_dir).mkdir(parents=True, exist_ok=True)
        (Path(local_dir) / "config.json").write_text(f'{{"_name_or_path": "{repo_id}"}}')
        return local_dir

    monkeypatch.setattr(huggingface_hub, "snapshot_download", _fake_snapshot_download)

    for model_type, catalog in _LOCAL_MODEL_CATALOG.items():
        for model_id, meta in catalog.items():
            resp = client.post(
                "/api/v1/hf-models/download",
                json={"modelType": model_type, "modelId": model_id},
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["success"] is True
            assert body["modelType"] == model_type
            assert body["modelId"] == model_id
            assert body["sizeMb"] == meta["sizeMb"]
            assert Path(body["cacheDir"], "config.json").is_file()

    status_resp = client.get("/api/v1/hf-models/status")
    assert status_resp.status_code == 200
    models = {m["name"]: m for m in status_resp.json()["models"]}
    assert models["classification"]["localCached"] is True
    assert models["embedding"]["localCached"] is True


def test_download_model_uses_current_setting_when_model_id_omitted(tmp_path, monkeypatch) -> None:
    import huggingface_hub

    _DOWNLOADED_MODELS.clear()
    monkeypatch.setenv("HF_HOME", str(tmp_path))
    monkeypatch.setattr(
        huggingface_hub,
        "snapshot_download",
        lambda repo_id, local_dir, token=None: (
            Path(local_dir).mkdir(parents=True, exist_ok=True),
            (Path(local_dir) / "config.json").write_text("{}"),
            local_dir,
        )[-1],
    )

    put_resp = client.put(
        "/api/v1/settings",
        json={"hfClassificationModel": "distilbert-base-uncased"},
    )
    assert put_resp.status_code == 200

    dl_resp = client.post("/api/v1/hf-models/download", json={"modelType": "classification"})
    assert dl_resp.status_code == 200
    assert dl_resp.json()["modelId"] == "distilbert-base-uncased"
    assert dl_resp.json()["sizeMb"] == 260


def test_download_model_validation_and_error_cases(tmp_path, monkeypatch) -> None:
    import huggingface_hub

    monkeypatch.setenv("HF_HOME", str(tmp_path))

    # Explainability LLMs are rejected for local download
    llm_resp = client.post("/api/v1/hf-models/download", json={"modelType": "explainability"})
    assert llm_resp.status_code == 400

    # Invalid modelType
    bad_type = client.post("/api/v1/hf-models/download", json={"modelType": "audio"})
    assert bad_type.status_code == 400

    # Unsupported modelId outside catalog
    bad_model = client.post(
        "/api/v1/hf-models/download",
        json={"modelType": "classification", "modelId": "org/unsupported-model"},
    )
    assert bad_model.status_code == 400

    # Upstream HuggingFace Hub failure returns 502
    def _failing_download(repo_id: str, local_dir: str, token: str | None = None) -> str:
        raise RuntimeError("HF Hub unreachable")

    monkeypatch.setattr(huggingface_hub, "snapshot_download", _failing_download)
    fail_resp = client.post(
        "/api/v1/hf-models/download",
        json={"modelType": "embedding", "modelId": "thenlper/gte-small"},
    )
    assert fail_resp.status_code == 502


def test_settings_update_and_validation() -> None:
    get_resp = client.get("/api/v1/settings")
    assert get_resp.status_code == 200
    initial = get_resp.json()
    assert "secretsStatus" in initial
    assert "services" in initial

    put_resp = client.put(
        "/api/v1/settings",
        json={
            "hfClassificationModel": "microsoft/deberta-v3-small",
            "hfEmbeddingModel": "thenlper/gte-small",
            "llmProvider": "offline",
            "llmModel": "microsoft/Phi-3-mini-4k-instruct",
            "fusionAlpha": 0.7,
            "highRiskThreshold": 75,
            "mediumRiskThreshold": 35,
            "humanReviewRequired": False,
        },
    )
    assert put_resp.status_code == 200
    updated = put_resp.json()["settings"]
    assert updated["hfClassificationModel"] == "microsoft/deberta-v3-small"
    assert updated["hfEmbeddingModel"] == "thenlper/gte-small"
    assert updated["llmProvider"] == "offline"
    assert updated["llmModel"] == "microsoft/Phi-3-mini-4k-instruct"
    assert updated["fusionAlpha"] == 0.7
    assert updated["humanReviewRequired"] is False

    invalid_alpha = client.put("/api/v1/settings", json={"fusionAlpha": 1.5})
    assert invalid_alpha.status_code == 422


def test_local_downloaded_classifier_is_used_in_scoring(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("HF_HOME", str(tmp_path))
    local_dir = tmp_path / "finguard" / "microsoft--deberta-v3-small"
    local_dir.mkdir(parents=True)
    (local_dir / "config.json").write_text('{"architectures": ["DebertaV2ForSequenceClassification"]}')

    def _fake_pipeline(task: str, model: str, top_k=None):
        assert task == "text-classification"
        assert model == str(local_dir)
        return lambda text: [[{"label": "LABEL_1", "score": 0.82}, {"label": "LABEL_0", "score": 0.18}]]

    fake_transformers = types.ModuleType("transformers")
    fake_transformers.pipeline = _fake_pipeline  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "transformers", fake_transformers)

    clf = FraudTextClassifier(model_name="microsoft/deberta-v3-small", api_key="")
    result = clf.score("Urgent wire transfer to new bank account.")
    assert result.backend == "local-transformers"
    assert result.model_name == "microsoft/deberta-v3-small"
    assert result.fraud_probability == 0.82
    assert result.label == "suspicious"


def test_embedding_client_hf_api_and_offline_hash_fallback() -> None:
    def _fake_post(url: str, headers: dict, json: dict, timeout: float) -> httpx.Response:
        assert "BAAI/bge-small-en-v1.5" in url
        return httpx.Response(
            200,
            json=[3.0, 4.0],
            request=httpx.Request("POST", url),
        )

    hf_client = HFEmbeddingClient(
        model_name="BAAI/bge-small-en-v1.5",
        api_key="hf_test",
        post_fn=_fake_post,
    )
    vec = hf_client.embed("bank account change")
    assert len(vec) == 2
    assert pytest.approx(vec[0], abs=1e-6) == 0.6
    assert pytest.approx(vec[1], abs=1e-6) == 0.8

    offline_client = HFEmbeddingClient(api_key="")
    offline_vec = offline_client.embed("bank account change")
    assert len(offline_vec) == 128
    assert any(v != 0.0 for v in offline_vec)


def test_showcase_case_results_before_and_after_assessment() -> None:
    create_resp = client.post(
        "/api/v1/Cases",
        json={
            "caseNumber": "DEMO-CLEAN-001",
            "invoiceId": "INV-50005",
            "supplierId": "VEND-5612",
            "supplierName": "Pacific Office Supplies",
            "invoiceAmount": 2500,
            "poAmount": 2500,
            "bankAccountChanged": False,
            "duplicateReference": False,
        },
    )
    assert create_resp.status_code == 201
    case_id = create_resp.json()["ID"]

    before_detail = client.get(f"/api/v1/Cases/{case_id}")
    assert before_detail.status_code == 200
    assert before_detail.json()["explainability"] is None

    assess_resp = client.post(
        "/api/v1/runAssessment",
        json={"caseId": case_id, "assessmentType": "full"},
    )
    assert assess_resp.status_code == 200
    assessment = assess_resp.json()
    assert assessment["status"] == "completed"
    assert assessment["riskScore"] < 40
    findings = assessment["findings"]
    assert set(findings.keys()) >= {
        "summary",
        "vendorVerification",
        "fraudDetection",
        "intelligenceSearch",
        "agentTrace",
        "reasoning",
        "recommendation",
    }

    after_detail = client.get(f"/api/v1/Cases/{case_id}")
    assert after_detail.status_code == 200
    assert after_detail.json()["explainability"] is not None
    assert after_detail.json()["vendor"]["vendorId"] == "VEND-5612"


def test_create_investigation_and_lookup_invoice_endpoints() -> None:
    ok_lookup = client.get("/api/v1/lookupInvoice/INV-50001")
    assert ok_lookup.status_code == 200
    assert ok_lookup.json()["invoiceId"] == "INV-50001"

    missing_lookup = client.get("/api/v1/lookupInvoice/INV-99999")
    assert missing_lookup.status_code == 404

    inv_resp = client.post(
        "/api/v1/createInvestigation",
        json={
            "invoiceId": "INV-NEW-777",
            "supplierId": "VEND-7823",
            "supplierName": "Acme Industrial Supplies",
            "invoiceAmount": 22000,
            "poAmount": 15000,
            "bankAccountChanged": True,
            "duplicateReference": False,
        },
    )
    assert inv_resp.status_code == 200
    created = inv_resp.json()
    assert created["riskLevel"] == "high"
    assert any(s["signalCode"] == "BANK_CHANGE_REQUIRES_VERIFICATION" for s in created["signals"])


def test_risk_agent_deterministic_narrative_with_and_without_signals(monkeypatch) -> None:
    monkeypatch.setattr(settings, "anthropic_api_key", "")
    req = InvestigationRequest(
        invoice_reference="INV-NARR-1",
        supplier_id="VEND-5612",
        invoice_amount=1000.0,
        purchase_order_amount=1000.0,
    )

    clean_assessment, clean_audit = run_risk_agent(
        request=req,
        rule_score=0,
        signals=[],
        ml_score=None,
        intel_matches=[],
        prior_audit=[],
    )
    assert clean_assessment.risk_level == "low"
    assert "Deterministic checks passed" in clean_assessment.reasoning
    assert "Continue normal independent controls" in clean_assessment.recommendation
    assert len(clean_audit) == 1

    flagged_assessment, _ = run_risk_agent(
        request=req,
        rule_score=50,
        signals=[
            RiskSignal(
                code="BANK_CHANGE_REQUIRES_VERIFICATION",
                severity="high",
                explanation="Bank account changed recently.",
                source="rule-engine",
            )
        ],
        ml_score=MLSignalScore(
            model_name="ProsusAI/finbert",
            backend="local-transformers",
            fraud_probability=0.88,
            label="suspicious",
            matched_cues=["new bank"],
        ),
        intel_matches=[
            IntelMatch(
                source_id="cert-nz-invoice-001",
                publisher="CERT NZ",
                title="Business Email Compromise and Supplier Bank Change Scams",
                summary="Verify out-of-band.",
                similarity=0.74,
            )
        ],
        prior_audit=[],
    )
    assert flagged_assessment.risk_level == "high"
    assert "BANK_CHANGE_REQUIRES_VERIFICATION" in flagged_assessment.reasoning
    assert "ProsusAI/finbert" in flagged_assessment.reasoning
    assert "CERT NZ" in flagged_assessment.reasoning
    assert "out-of-band verification" in flagged_assessment.recommendation


def test_showcase_assessment_explainability_captures_evidence() -> None:
    create_resp = client.post(
        "/api/v1/Cases",
        json={
            "caseNumber": "DEMO-EXPLAIN-001",
            "invoiceId": "INV-EXPLAIN-1",
            "supplierId": "VEND-8923",
            "supplierName": "Continental Manufacturing",
            "invoiceAmount": 45000,
            "poAmount": 30000,
            "bankAccountChanged": True,
            "duplicateReference": False,
        },
    )
    assert create_resp.status_code == 201
    case_id = create_resp.json()["ID"]

    assess_resp = client.post(
        "/api/v1/runAssessment",
        json={"caseId": case_id, "assessmentType": "full"},
    )
    assert assess_resp.status_code == 200
    findings = assess_resp.json()["findings"]

    assert findings["summary"]["finalScore"] >= 40
    assert findings["summary"]["riskLevel"] == "high"
    assert len(findings["fraudDetection"]["patterns"]) >= 1
    assert findings["intelligenceSearch"]["similarCases"] >= 1
    assert len(findings["agentTrace"]) >= 6
    assert findings["reasoning"]
    assert findings["recommendation"]
