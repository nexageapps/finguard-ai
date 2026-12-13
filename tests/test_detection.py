from datetime import UTC, datetime, timedelta

from shared.contracts.risk import DemoAssessmentRequest, InvestigationRequest
from shared.services.detection.rules import (
    _days_since_invoice,
    assess_demo_invoice,
    blend_risk_scores,
    evaluate_rule_signals,
)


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


# --- LATE_SUBMISSION rule ---

def test_late_submission_flag_for_old_invoice() -> None:
    old_date = (datetime.now(UTC) - timedelta(days=120)).strftime("%Y-%m-%d")
    req = InvestigationRequest(
        invoice_reference="SYN-LATE-001",
        supplier_id="SUP-001",
        invoice_amount=500,
        purchase_order_amount=500,
        invoice_date=old_date,
    )
    score, signals = evaluate_rule_signals(req)
    codes = [s.code for s in signals]
    assert "LATE_SUBMISSION" in codes
    late = next(s for s in signals if s.code == "LATE_SUBMISSION")
    assert late.severity == "medium"
    assert score >= 20


def test_recent_invoice_does_not_trigger_late_submission() -> None:
    recent_date = (datetime.now(UTC) - timedelta(days=10)).strftime("%Y-%m-%d")
    req = InvestigationRequest(
        invoice_reference="SYN-RECENT-001",
        supplier_id="SUP-001",
        invoice_amount=500,
        purchase_order_amount=500,
        invoice_date=recent_date,
    )
    _score, signals = evaluate_rule_signals(req)
    assert not any(s.code == "LATE_SUBMISSION" for s in signals)


def test_late_submission_rule_absent_for_demo_request() -> None:
    """DemoAssessmentRequest has no invoice_date — the LATE_SUBMISSION rule must not fire."""
    req = DemoAssessmentRequest(
        invoice_reference="SYN-DEMO-001",
        supplier_id="SUP-001",
        invoice_amount=500,
        purchase_order_amount=500,
    )
    _, signals = evaluate_rule_signals(req)
    assert not any(s.code == "LATE_SUBMISSION" for s in signals)


def test_days_since_invoice_parsing() -> None:
    yesterday = (datetime.now(UTC) - timedelta(days=1)).strftime("%Y-%m-%d")
    days = _days_since_invoice(yesterday)
    assert days == 1

    assert _days_since_invoice("not-a-date") is None
    assert _days_since_invoice(None) is None  # type: ignore[arg-type]
