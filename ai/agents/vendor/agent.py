"""Vendor master verification specialist agent."""

from datetime import UTC, datetime

from middleware.sap.odata_client import SAPClient
from shared.contracts.risk import AuditEvent, InvestigationRequest, RiskSignal


def run_vendor_agent(
    request: InvestigationRequest,
    sap_client: SAPClient | None = None,
) -> tuple[dict, list[RiskSignal], list[AuditEvent]]:
    """Verify supplier master data via SAP OData (when configured) and bank-change cues."""
    sap_supplier = None
    sap_status = "skipped_unconfigured"

    client = sap_client or SAPClient()
    owns_client = sap_client is None
    try:
        if client.config.sap_base_url:
            try:
                sap_supplier = client.get_supplier(request.supplier_id)
                sap_status = "found" if sap_supplier else "not_found"
            except Exception as exc:  # pragma: no cover - defensive fallback for live SAP
                sap_status = f"error:{type(exc).__name__}"
    finally:
        if owns_client:
            client.close()

    signals: list[RiskSignal] = []
    if request.days_since_bank_change is not None and request.days_since_bank_change <= 30:
        if not request.bank_account_changed:
            signals.append(
                RiskSignal(
                    code="RECENT_VENDOR_BANK_CHANGE",
                    severity="high",
                    explanation=(
                        f"Supplier bank details changed {request.days_since_bank_change} days ago "
                        "(within 30-day high-risk window)."
                    ),
                    source="vendor-agent",
                )
            )

    verification = {
        "status": "flagged" if (request.bank_account_changed or signals) else "verified",
        "supplier_id": request.supplier_id,
        "supplier_name": sap_supplier.name if sap_supplier else request.supplier_name,
        "sap_lookup": sap_status,
        "bank_account_changed": request.bank_account_changed,
        "days_since_bank_change": request.days_since_bank_change,
    }
    audit = [
        AuditEvent(
            agent="vendor",
            action="vendor_verified",
            details=(
                f"Checked supplier {request.supplier_id} "
                f"(sap={sap_status}, bank_changed={request.bank_account_changed})."
            ),
            timestamp=datetime.now(UTC).isoformat(),
        )
    ]
    return verification, signals, audit
