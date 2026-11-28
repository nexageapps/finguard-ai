"""Intelligence search specialist agent."""

from datetime import UTC, datetime

from shared.contracts.risk import AuditEvent, IntelMatch, InvestigationRequest
from shared.services.vectorstore import AdvisoryStore


def run_intel_agent(
    request: InvestigationRequest,
    store: AdvisoryStore | None = None,
    top_k: int = 2,
) -> tuple[list[IntelMatch], list[AuditEvent]]:
    """Retrieve relevant fraud advisories matching invoice risk characteristics."""
    query_parts = [f"invoice {request.invoice_reference} supplier {request.supplier_id}"]
    if request.bank_account_changed or (
        request.days_since_bank_change is not None and request.days_since_bank_change <= 30
    ):
        query_parts.append("bank account changed iban urgent email spoofing")
    if abs(request.invoice_amount - request.purchase_order_amount) > max(
        request.purchase_order_amount * 0.02, 1.0
    ):
        query_parts.append("invoice overbilling purchase order variance")
    if request.duplicate_reference:
        query_parts.append("duplicate invoice resubmission round dollar wire")
    if request.invoice_text.strip():
        query_parts.append(request.invoice_text.strip())

    advisory_store = store or AdvisoryStore()
    matches = advisory_store.search(" ".join(query_parts), top_k=top_k)

    audit = [
        AuditEvent(
            agent="intel",
            action="intelligence_searched",
            details=f"Retrieved {len(matches)} matching fraud advisory pattern(s).",
            timestamp=datetime.now(UTC).isoformat(),
        )
    ]
    return matches, audit
