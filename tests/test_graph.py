import pytest

pytest.importorskip("langgraph")

from agents.orchestrator.graph import build_graph
from packages.contracts.risk import DemoAssessmentRequest


def test_langgraph_runs_typed_invoice_assessment() -> None:
    workflow = build_graph()
    result = workflow.invoke(
        {
            "request": DemoAssessmentRequest(
                invoice_reference="SYN-GRAPH-001",
                supplier_id="SYN-SUP-001",
                invoice_amount=1250,
                purchase_order_amount=1000,
                bank_account_changed=False,
                duplicate_reference=False,
            ),
            "status": "received",
        }
    )

    assert result["status"] == "assessed"
    assert result["assessment"].risk_level == "medium"
    assert any(
        signal.code == "PO_AMOUNT_MISMATCH"
        for signal in result["assessment"].signals
    )
