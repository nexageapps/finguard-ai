"""Document extraction and PO-reconciliation specialist agent."""

from datetime import UTC, datetime

from shared.contracts.risk import AuditEvent, InvestigationRequest, RiskSignal


def run_document_agent(
    request: InvestigationRequest,
) -> tuple[dict, list[RiskSignal], list[AuditEvent]]:
    """Validate extracted invoice fields against purchase order metadata."""
    variance_amount = round(request.invoice_amount - request.purchase_order_amount, 2)
    variance_pct = round(
        (abs(variance_amount) / request.purchase_order_amount) * 100.0, 2
    )
    has_po = bool(request.po_number)

    signals: list[RiskSignal] = []
    if not has_po and request.invoice_amount >= 10_000:
        signals.append(
            RiskSignal(
                code="MISSING_PO_REFERENCE",
                severity="medium",
                explanation="High-value invoice submitted without an explicit PO number.",
                source="document-agent",
            )
        )

    analysis = {
        "status": "completed",
        "invoice_reference": request.invoice_reference,
        "currency": request.currency,
        "po_number": request.po_number,
        "variance_amount": variance_amount,
        "variance_pct": variance_pct,
        "has_invoice_text": bool(request.invoice_text.strip()),
    }
    audit = [
        AuditEvent(
            agent="document",
            action="document_reconciled",
            details=(
                f"Reconciled {request.invoice_reference}: "
                f"amount={request.invoice_amount} {request.currency}, "
                f"po_variance={variance_pct}%."
            ),
            timestamp=datetime.now(UTC).isoformat(),
        )
    ]
    return analysis, signals, audit
