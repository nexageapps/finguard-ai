from ai.agents.orchestrator.graph import build_graph
from shared.contracts.risk import DemoAssessmentRequest, InvestigationRequest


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
            "fraud_signals": [],
            "audit_trail": [],
        }
    )

    assert result["status"] == "assessed"
    assert result["assessment"].risk_level == "medium"
    assert any(
        signal.code == "PO_AMOUNT_MISMATCH"
        for signal in result["assessment"].signals
    )
    assert result["next_action"] == "human_review"


def test_langgraph_parallel_branches_combine_vendor_detect_and_intel() -> None:
    workflow = build_graph()
    result = workflow.invoke(
        {
            "request": InvestigationRequest(
                invoice_reference="SYN-GRAPH-002",
                supplier_id="VEND-9234",
                invoice_amount=25_000,
                purchase_order_amount=25_000,
                days_since_bank_change=7,
                invoice_text="Urgent: remit to new bank details immediately.",
            ),
            "status": "received",
            "fraud_signals": [],
            "audit_trail": [],
        }
    )

    assessment = result["assessment"]
    codes = {s.code for s in assessment.signals}
    assert "RECENT_VENDOR_BANK_CHANGE" in codes
    assert "ML_TEXT_ANOMALY" in codes
    assert "MISSING_PO_REFERENCE" in codes
    assert assessment.risk_level == "high"
    assert len(assessment.intel_matches) >= 1
    assert {e.agent for e in assessment.audit_trail} == {
        "document",
        "vendor",
        "detect",
        "intel",
        "risk",
        "audit",
    }
