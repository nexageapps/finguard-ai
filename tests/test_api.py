from fastapi.testclient import TestClient

from apps.api.main import app

client = TestClient(app)


def test_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_demo_assessment() -> None:
    response = client.post(
        "/v1/demo/assessments",
        json={
            "invoice_reference": "SYN-1003",
            "supplier_id": "SUP-003",
            "invoice_amount": 1200,
            "purchase_order_amount": 1000,
        },
    )
    assert response.status_code == 200
    assert response.json()["risk_level"] == "medium"
