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
