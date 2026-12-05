"""Tests for Tier-2 Hugging Face classifier integration and semantic intel retrieval."""

import httpx

from ai.agents.detect.classifier import FraudTextClassifier
from ai.agents.risk.agent import run_risk_agent
from backend.core.config import settings
from shared.contracts.risk import InvestigationRequest, RiskSignal
from shared.services.vectorstore import AdvisoryStore


def test_offline_classifier_flags_bec_language() -> None:
    clf = FraudTextClassifier(api_key="")
    res = clf.score("Urgent: updated iban, remit to new bank details and do not call.")
    assert res.backend == "offline-lexical-logistic"
    assert res.fraud_probability >= 0.75
    assert res.label == "suspicious"
    assert "new bank" in res.matched_cues


def test_hf_inference_api_response_parsing() -> None:
    def fake_post(url: str, headers: dict, json: dict, timeout: float) -> httpx.Response:
        assert "ProsusAI/finbert" in url
        assert headers["Authorization"] == "Bearer hf_test"
        return httpx.Response(
            200,
            json=[
                [
                    {"label": "negative", "score": 0.87},
                    {"label": "neutral", "score": 0.10},
                    {"label": "positive", "score": 0.03},
                ]
            ],
            request=httpx.Request("POST", url),
        )

    clf = FraudTextClassifier(
        model_name="ProsusAI/finbert",
        api_key="hf_test",
        post_fn=fake_post,
    )
    res = clf.score("Urgent bank account change before wire transfer.")
    assert res.backend == "huggingface-inference-api"
    assert res.fraud_probability == 0.87
    assert res.label == "suspicious"


def test_hf_explainability_uses_minimized_evidence(monkeypatch) -> None:
    monkeypatch.setattr(settings, "llm_provider", "huggingface")
    monkeypatch.setattr(settings, "llm_model", "meta-llama/Llama-3.1-8B-Instruct:fastest")
    monkeypatch.setattr(settings, "huggingface_api_key", "hf_test")
    captured: dict = {}

    def fake_post(url: str, headers: dict, json: dict, timeout: float) -> httpx.Response:
        captured["url"] = url
        captured["headers"] = headers
        captured["payload"] = json
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "content": (
                                '{"reasoning":"A bank change needs independent verification.",'
                                '"recommendation":"Verify the change using a trusted contact."}'
                            )
                        }
                    }
                ]
            },
            request=httpx.Request("POST", url),
        )

    monkeypatch.setattr("ai.agents.risk.agent.httpx.post", fake_post)
    request = InvestigationRequest(
        invoice_reference="PRIVATE-INVOICE-73",
        supplier_id="PRIVATE-SUPPLIER-19",
        invoice_amount=15000,
        purchase_order_amount=15000,
        invoice_text="PRIVATE RAW INVOICE NOTES",
    )
    assessment, _ = run_risk_agent(
        request=request,
        rule_score=50,
        signals=[
            RiskSignal(
                code="BANK_CHANGE_REQUIRES_VERIFICATION",
                severity="high",
                explanation="A bank-detail change requires independent verification.",
            )
        ],
        ml_score=None,
        intel_matches=[],
        prior_audit=[],
    )

    evidence_text = captured["payload"]["messages"][1]["content"]
    assert captured["url"] == "https://router.huggingface.co/v1/chat/completions"
    assert captured["headers"]["Authorization"] == "Bearer hf_test"
    assert "PRIVATE-INVOICE-73" not in evidence_text
    assert "PRIVATE-SUPPLIER-19" not in evidence_text
    assert "PRIVATE RAW INVOICE NOTES" not in evidence_text
    assert assessment.explanation_provider == "huggingface"
    assert assessment.explanation_model == settings.llm_model
    assert assessment.score == 50
    assert "independent verification" in assessment.reasoning


def test_hf_explainability_falls_back_without_a_key(monkeypatch) -> None:
    monkeypatch.setattr(settings, "llm_provider", "huggingface")
    monkeypatch.setattr(settings, "huggingface_api_key", "")

    def unexpected_request(*args, **kwargs):
        raise AssertionError("The app must not call Hugging Face without a token.")

    monkeypatch.setattr("ai.agents.risk.agent.httpx.post", unexpected_request)
    assessment, _ = run_risk_agent(
        request=InvestigationRequest(
            invoice_reference="INV-LOCAL",
            supplier_id="SUP-LOCAL",
            invoice_amount=15000,
            purchase_order_amount=15000,
        ),
        rule_score=50,
        signals=[
            RiskSignal(
                code="BANK_CHANGE_REQUIRES_VERIFICATION",
                severity="high",
                explanation="Verify the account change independently.",
            )
        ],
        ml_score=None,
        intel_matches=[],
        prior_audit=[],
    )

    assert assessment.score == 50
    assert assessment.explanation_provider == "deterministic"
    assert assessment.explanation_model == "rule-based"


def test_advisory_store_retrieves_relevant_bec_guidance() -> None:
    store = AdvisoryStore()
    matches = store.search("urgent bank account iban spoofing email", top_k=2)
    assert len(matches) >= 1
    assert matches[0].publisher == "CERT NZ"
    assert matches[0].similarity > 0.1
