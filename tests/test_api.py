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
