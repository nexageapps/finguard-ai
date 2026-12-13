"""Deterministic fraud detection rules and score-fusion helpers."""

from datetime import UTC, datetime
from uuid import uuid4

from shared.contracts.risk import (
    DemoAssessmentRequest,
    InvestigationRequest,
    RiskAssessment,
    RiskSignal,
)

# Invoices submitted more than this many days after their stated date are flagged.
_LATE_SUBMISSION_DAYS = 90


def _days_since_invoice(invoice_date: str) -> int | None:
    """Return number of calendar days since ``invoice_date`` (YYYY-MM-DD), or None if unparseable."""
    try:
        issued = datetime.strptime(invoice_date, "%Y-%m-%d").replace(tzinfo=UTC)
        delta = datetime.now(UTC) - issued
        return delta.days
    except (ValueError, TypeError):
        return None


def evaluate_rule_signals(request: DemoAssessmentRequest) -> tuple[int, list[RiskSignal]]:
    """Evaluate transparent deterministic fraud rules and return (rule_score, signals)."""
    signals: list[RiskSignal] = []
    score = 0

    difference = abs(request.invoice_amount - request.purchase_order_amount)
    tolerance = max(request.purchase_order_amount * 0.02, 1.0)

    if difference > tolerance:
        pct_diff = (difference / request.purchase_order_amount) * 100
        severity = "high" if pct_diff > 10 else "medium"
        points = 35 if pct_diff > 10 else 30
        signals.append(
            RiskSignal(
                code="PO_AMOUNT_MISMATCH",
                severity=severity,
                explanation=(
                    f"Invoice amount differs from PO by {pct_diff:.1f}% "
                    "(exceeds 2% demo tolerance)."
                ),
                source="rule-engine",
            )
        )
        score += points

    if request.bank_account_changed:
        signals.append(
            RiskSignal(
                code="BANK_CHANGE_REQUIRES_VERIFICATION",
                severity="high",
                explanation=(
                    "A bank-detail change is present in this synthetic example. "
                    "Verify using a trusted, independently obtained contact channel."
                ),
                source="rule-engine",
            )
        )
        score += 50

    if request.duplicate_reference:
        signals.append(
            RiskSignal(
                code="POSSIBLE_DUPLICATE",
                severity="high",
                explanation="The invoice reference is flagged as a possible duplicate.",
                source="rule-engine",
            )
        )
        score += 40

    if request.invoice_amount > 50_000:
        signals.append(
            RiskSignal(
                code="HIGH_VALUE",
                severity="low",
                explanation="Transaction exceeds $50,000 review threshold.",
                source="rule-engine",
            )
        )
        score += 10

    if request.invoice_amount >= 1000 and request.invoice_amount % 1000 == 0:
        signals.append(
            RiskSignal(
                code="ROUND_AMOUNT",
                severity="low",
                explanation="Invoice amount is an exact multiple of 1,000.",
                source="rule-engine",
            )
        )
        score += 5

    # Late submission check — only on InvestigationRequest which carries invoice_date.
    if isinstance(request, InvestigationRequest) and request.invoice_date:
        days_old = _days_since_invoice(request.invoice_date)
        if days_old is not None and days_old > _LATE_SUBMISSION_DAYS:
            signals.append(
                RiskSignal(
                    code="LATE_SUBMISSION",
                    severity="medium",
                    explanation=(
                        f"Invoice is {days_old} days old (threshold: {_LATE_SUBMISSION_DAYS} days). "
                        "Late submissions may indicate altered or reused invoice documents."
                    ),
                    source="rule-engine",
                )
            )
            score += 20

    return min(score, 100), signals


def blend_risk_scores(
    rule_score: int,
    ml_probability: float | None,
    alpha: float = 0.65,
) -> int:
    """Fuse deterministic rule score and ML fraud probability with a rule-floor guard.

    Using ``max(rule_score, blended)`` ensures an ML model cannot silently downgrade
    a hard deterministic control failure (e.g. a verified bank-account change).
    """
    clamped_rule = max(0, min(100, int(rule_score)))
    if ml_probability is None:
        return clamped_rule

    prob = max(0.0, min(1.0, float(ml_probability)))
    blended = round(alpha * clamped_rule + (1.0 - alpha) * (prob * 100.0))
    return max(clamped_rule, min(100, blended))


def risk_level_from_score(score: int) -> str:
    """Map numeric risk score (0-100) to categorical risk level."""
    if score >= 40:
        return "high"
    if score >= 30:
        return "medium"
    return "low"


def assess_demo_invoice(request: DemoAssessmentRequest) -> RiskAssessment:
    """Transparent demonstration rules; not a validated fraud model."""
    score, signals = evaluate_rule_signals(request)
    level = risk_level_from_score(score)
    recommendation = (
        "Route for human investigation before payment processing."
        if level != "low"
        else "No demo rule triggered. Continue normal independent controls."
    )

    return RiskAssessment(
        case_id=f"demo-{uuid4().hex[:12]}",
        risk_level=level,
        score=score,
        rule_score=score,
        signals=signals,
        recommendation=recommendation,
    )
