from apps.api.main import create_demo_assessment
from packages.contracts.risk import DemoAssessmentRequest


def test_bank_change_is_flagged_for_human_verification() -> None:
    result = create_demo_assessment(
        DemoAssessmentRequest(
            invoice_reference="SYN-1001",
            supplier_id="SUP-001",
            invoice_amount=1000,
            purchase_order_amount=1000,
            bank_account_changed=True,
        )
    )
    assert result.risk_level == "medium"
    assert any(s.code == "BANK_CHANGE_REQUIRES_VERIFICATION" for s in result.signals)
    assert "human" in result.recommendation.lower()


def test_clean_demo_invoice_has_no_rule_signals() -> None:
    result = create_demo_assessment(
        DemoAssessmentRequest(
            invoice_reference="SYN-1002",
            supplier_id="SUP-002",
            invoice_amount=1000,
            purchase_order_amount=1000,
        )
    )
    assert result.risk_level == "low"
    assert result.score == 0
