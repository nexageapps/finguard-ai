from shared.contracts.risk import DemoAssessmentRequest
from shared.services.detection.rules import assess_demo_invoice, blend_risk_scores


def test_bank_change_is_flagged_for_human_verification() -> None:
    result = assess_demo_invoice(
        DemoAssessmentRequest(
            invoice_reference="SYN-1001",
            supplier_id="SUP-001",
            invoice_amount=1000,
            purchase_order_amount=1000,
            bank_account_changed=True,
        )
    )
    assert result.risk_level == "high"
    assert any(s.code == "BANK_CHANGE_REQUIRES_VERIFICATION" for s in result.signals)
    assert "human" in result.recommendation.lower()


def test_clean_demo_invoice_has_no_rule_signals() -> None:
    result = assess_demo_invoice(
        DemoAssessmentRequest(
            invoice_reference="SYN-1002",
            supplier_id="SUP-002",
            invoice_amount=125,
            purchase_order_amount=125,
        )
    )
    assert result.risk_level == "low"
    assert result.score == 0


def test_blend_risk_scores_preserves_rule_floor() -> None:
    # Hard rule score cannot be downgraded by a low ML score.
    assert blend_risk_scores(rule_score=50, ml_probability=0.05) == 50
    # Borderline rule score can be elevated by a high ML probability.
    assert blend_risk_scores(rule_score=20, ml_probability=0.95) > 20
