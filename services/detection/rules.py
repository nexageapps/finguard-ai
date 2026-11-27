from uuid import uuid4

from packages.contracts.risk import DemoAssessmentRequest, RiskAssessment, RiskSignal


def assess_demo_invoice(request: DemoAssessmentRequest) -> RiskAssessment:
    """Transparent demonstration rules; not a validated fraud model."""
    signals: list[RiskSignal] = []
    score = 0

    difference = abs(request.invoice_amount - request.purchase_order_amount)
    tolerance = max(request.purchase_order_amount * 0.02, 1.0)

    if difference > tolerance:
        signals.append(
            RiskSignal(
                code="PO_AMOUNT_MISMATCH",
                severity="medium",
                explanation="Invoice amount exceeds the illustrative 2% PO demo tolerance.",
            )
        )
        score += 30

    if request.bank_account_changed:
        signals.append(
            RiskSignal(
                code="BANK_CHANGE_REQUIRES_VERIFICATION",
                severity="high",
                explanation=(
                    "A bank-detail change is present in this synthetic example. "
                    "Verify using a trusted, independently obtained contact channel."
                ),
            )
        )
        score += 50

    if request.duplicate_reference:
        signals.append(
            RiskSignal(
                code="POSSIBLE_DUPLICATE",
                severity="high",
                explanation="The invoice reference is flagged as a possible duplicate.",
            )
        )
        score += 40

    score = min(score, 100)
    level = "high" if score >= 60 else "medium" if score >= 30 else "low"
    recommendation = (
        "Route for human investigation before payment processing."
        if level != "low"
        else "No demo rule triggered. Continue normal independent controls."
    )

    return RiskAssessment(
        case_id=f"demo-{uuid4().hex[:12]}",
        risk_level=level,
        score=score,
        signals=signals,
        recommendation=recommendation,
    )
