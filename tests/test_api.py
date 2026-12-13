from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_demo_assessment() -> None:
    response = client.post(
        "/api/v1/assessments/demo",
        json={
            "invoice_reference": "SYN-1003",
            "supplier_id": "SUP-003",
            "invoice_amount": 1200,
            "purchase_order_amount": 1000,
        },
    )
    assert response.status_code == 200
    assert response.json()["risk_level"] == "medium"


def test_full_agentic_assessment_endpoint() -> None:
    response = client.post(
        "/api/v1/assessments/",
        json={
            "invoice_reference": "SYN-AI-2001",
            "supplier_id": "VEND-7823",
            "supplier_name": "Acme Industrial Supplies",
            "invoice_amount": 15420.50,
            "purchase_order_amount": 15000.00,
            "bank_account_changed": False,
            "duplicate_reference": False,
            "invoice_text": (
                "Urgent request: please remit to new bank details and updated iban immediately."
            ),
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["risk_level"] in {"medium", "high"}
    assert body["ml_score"] is not None
    assert body["ml_score"]["fraud_probability"] > 0.6
    assert any(s["code"] == "ML_TEXT_ANOMALY" for s in body["signals"])
    assert len(body["intel_matches"]) >= 1
    assert len(body["audit_trail"]) >= 6


def test_cases_crud_lifecycle_and_filters() -> None:
    from uuid import uuid4

    from backend.api.routes.cases import _CASES_STORE

    _CASES_STORE.clear()

    suspicious_resp = client.post(
        "/api/v1/cases/",
        json={
            "invoice_id": "INV-CASE-9001",
            "supplier_id": "VEND-7823",
            "description": (
                "Urgent request: please remit to new bank details and updated iban immediately."
            ),
        },
    )
    assert suspicious_resp.status_code == 201
    suspicious_case = suspicious_resp.json()
    assert suspicious_case["invoice_id"] == "INV-CASE-9001"
    assert suspicious_case["risk_level"] in {"medium", "high"}
    assert suspicious_case["status"] == "investigating"
    assert len(suspicious_case["signals"]) >= 1

    clean_resp = client.post(
        "/api/v1/cases/",
        json={
            "invoice_id": "INV-CASE-9002",
            "supplier_id": "VEND-5612",
            "description": "Routine monthly office supplies delivery.",
        },
    )
    assert clean_resp.status_code == 201
    clean_case = clean_resp.json()
    assert clean_case["risk_level"] == "low"
    assert clean_case["status"] == "open"

    get_resp = client.get(f"/api/v1/cases/{suspicious_case['id']}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == suspicious_case["id"]

    not_found_resp = client.get(f"/api/v1/cases/{uuid4()}")
    assert not_found_resp.status_code == 404

    list_all = client.get("/api/v1/cases/")
    assert list_all.status_code == 200
    assert len(list_all.json()) == 2

    filtered_open = client.get("/api/v1/cases/?status=open")
    assert filtered_open.status_code == 200
    assert [c["id"] for c in filtered_open.json()] == [clean_case["id"]]

    paginated = client.get("/api/v1/cases/?limit=1&offset=1")
    assert paginated.status_code == 200
    assert len(paginated.json()) == 1


def test_case_patch_updates_status_and_reviewer_note() -> None:
    """PATCH /api/v1/cases/{id} should update status and reviewer note without full replacement."""
    from backend.api.routes.cases import _CASES_STORE

    _CASES_STORE.clear()

    create_resp = client.post(
        "/api/v1/cases/",
        json={
            "invoice_id": "INV-PATCH-001",
            "supplier_id": "VEND-7823",
            "description": "Test case for patch endpoint.",
        },
    )
    assert create_resp.status_code == 201
    case_id = create_resp.json()["id"]

    patch_resp = client.patch(
        f"/api/v1/cases/{case_id}",
        json={"status": "approved", "reviewer_note": "No anomaly confirmed after callback."},
    )
    assert patch_resp.status_code == 200
    patched = patch_resp.json()
    assert patched["status"] == "approved"
    assert patched["reviewer_note"] == "No anomaly confirmed after callback."

    # Only status changes — note should persist
    patch_status_only = client.patch(
        f"/api/v1/cases/{case_id}",
        json={"status": "closed"},
    )
    assert patch_status_only.status_code == 200
    assert patch_status_only.json()["status"] == "closed"
    assert patch_status_only.json()["reviewer_note"] == "No anomaly confirmed after callback."


def test_case_patch_rejects_invalid_status() -> None:
    from backend.api.routes.cases import _CASES_STORE

    _CASES_STORE.clear()

    create_resp = client.post(
        "/api/v1/cases/",
        json={"invoice_id": "INV-PATCH-002", "supplier_id": "VEND-5612"},
    )
    case_id = create_resp.json()["id"]

    bad_resp = client.patch(
        f"/api/v1/cases/{case_id}",
        json={"status": "not_a_status"},
    )
    assert bad_resp.status_code == 422


def test_showcase_demo_case_and_hf_models_endpoints() -> None:
    create_resp = client.post(
        "/api/v1/Cases",
        json={
            "caseNumber": "DEMO-TEST-001",
            "invoiceId": "INV-50002",
            "supplierId": "VEND-3421",
            "supplierName": "Global Tech Solutions",
            "invoiceAmount": 45000,
            "currency": "USD",
            "invoiceDate": "2024-02-16",
            "status": "open",
            "priority": "high",
            "assignedTo": "demo-user@finguard.com",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["caseNumber"] == "DEMO-TEST-001"
    assert any(
        s["signalCode"] == "BANK_CHANGE_REQUIRES_VERIFICATION" for s in created["signals"]
    )

    assess_resp = client.post(
        "/api/v1/runAssessment",
        json={"caseId": created["ID"], "assessmentType": "full"},
    )
    assert assess_resp.status_code == 200
    assessment = assess_resp.json()
    assert assessment["riskScore"] >= 40
    assert assessment["findings"]["summary"]["riskLevel"] in {"medium", "high"}

    detail_resp = client.get(f"/api/v1/Cases/{created['ID']}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["explainability"] is not None

    status_resp = client.get("/api/v1/hf-models/status")
    assert status_resp.status_code == 200
    status_body = status_resp.json()
    assert len(status_body["models"]) == 3

    warmup_resp = client.post(
        "/api/v1/hf-models/warmup",
        json={"modelType": "classification"},
    )
    assert warmup_resp.status_code == 200
    assert warmup_resp.json()["success"] is True

    bad_warmup = client.post(
        "/api/v1/hf-models/warmup",
        json={"modelType": "unknown"},
    )
    assert bad_warmup.status_code == 400


def test_showcase_patch_case_status_and_note() -> None:
    """PATCH /api/v1/Cases/{id} updates status and reviewer note on a showcase case."""
    # Use an existing demo case ID
    list_resp = client.get("/api/v1/Cases")
    assert list_resp.status_code == 200
    cases = list_resp.json()["value"]
    assert cases, "No demo cases found"

    case_id = cases[0]["ID"]

    patch_resp = client.patch(
        f"/api/v1/Cases/{case_id}",
        json={"status": "approved", "reviewer_note": "Verified via phone callback."},
    )
    assert patch_resp.status_code == 200
    patched = patch_resp.json()
    assert patched["status"] == "approved"
    assert patched["reviewer_note"] == "Verified via phone callback."

    # Bad status is rejected
    bad_resp = client.patch(
        f"/api/v1/Cases/{case_id}",
        json={"status": "not_a_valid_status"},
    )
    assert bad_resp.status_code == 422


def test_showcase_assessment_document_analysis_populated() -> None:
    """After running an assessment, the explainability findings include document analysis."""
    create_resp = client.post(
        "/api/v1/Cases",
        json={
            "invoiceId": "INV-50004",
            "supplierId": "VEND-9234",
            "supplierName": "Eastern Europe Logistics",
            "invoiceAmount": 88000,
            "currency": "USD",
            "invoiceDate": "2024-02-18",
            "status": "open",
            "priority": "high",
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

    doc = findings.get("documentAnalysis")
    assert doc is not None, "documentAnalysis must be present in findings"
    assert doc["status"] == "completed"
    assert "invoiceId" in doc
    assert isinstance(doc["anomalies"], list)


def test_hf_model_local_download_and_status(tmp_path, monkeypatch) -> None:
    from pathlib import Path

    import huggingface_hub

    from backend.api.routes.showcase import _DOWNLOADED_MODELS, _WARMED_MODELS

    _DOWNLOADED_MODELS.clear()
    _WARMED_MODELS.clear()
    monkeypatch.setenv("HF_HOME", str(tmp_path))

    def _fake_snapshot_download(repo_id: str, local_dir: str, token: str | None = None) -> str:
        Path(local_dir).mkdir(parents=True, exist_ok=True)
        (Path(local_dir) / "config.json").write_text(f'{{"_name_or_path": "{repo_id}"}}')
        return local_dir

    monkeypatch.setattr(huggingface_hub, "snapshot_download", _fake_snapshot_download)

    dl_cls = client.post(
        "/api/v1/hf-models/download",
        json={"modelType": "classification", "modelId": "microsoft/deberta-v3-small"},
    )
    assert dl_cls.status_code == 200
    body = dl_cls.json()
    assert body["success"] is True
    assert body["modelId"] == "microsoft/deberta-v3-small"
    assert body["sizeMb"] == 140

    dl_emb = client.post(
        "/api/v1/hf-models/download",
        json={"modelType": "embedding", "modelId": "thenlper/gte-small"},
    )
    assert dl_emb.status_code == 200
    assert dl_emb.json()["sizeMb"] == 67

    dl_llm = client.post(
        "/api/v1/hf-models/download",
        json={"modelType": "explainability"},
    )
    assert dl_llm.status_code == 400

    status_resp = client.get("/api/v1/hf-models/status")
    assert status_resp.status_code == 200
    models = {m["name"]: m for m in status_resp.json()["models"]}
    assert models["classification"]["localCached"] is True
    assert models["classification"]["status"] == "ready"
    assert models["embedding"]["localCached"] is True
    assert models["embedding"]["status"] == "ready"
