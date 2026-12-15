"""Vendor master verification specialist agent."""

from datetime import UTC, datetime

import httpx

from middleware.sap.odata_client import SAPClient
from shared.contracts.enrichment import SupplierEnrichment
from shared.contracts.risk import AuditEvent, InvestigationRequest, RiskSignal
from shared.services.enrichment import SupplierEnrichmentService


def run_vendor_agent(
    request: InvestigationRequest,
    sap_client: SAPClient | None = None,
    enrichment_service: SupplierEnrichmentService | None = None,
) -> tuple[dict, list[RiskSignal], list[AuditEvent]]:
    """Verify supplier master data via SAP OData (when configured), bank-change cues,
    and offline enrichment checks (IBAN, sanctions, company name).
    """
    sap_supplier = None
    sap_status = "skipped_unconfigured"

    client = sap_client or SAPClient()
    owns_client = sap_client is None
    try:
        if client.config.sap_base_url:
            try:
                sap_supplier = client.get_supplier(request.supplier_id)
                sap_status = "found" if sap_supplier else "not_found"
            except (httpx.HTTPError, ValueError) as exc:  # pragma: no cover - live SAP fallback
                sap_status = f"error:{type(exc).__name__}"
    finally:
        if owns_client:
            client.close()

    signals: list[RiskSignal] = []

    # --- Bank-change recency signal ---
    if (
        request.days_since_bank_change is not None
        and request.days_since_bank_change <= 30
        and not request.bank_account_changed
    ):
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

    # --- Offline enrichment checks ---
    svc = enrichment_service or SupplierEnrichmentService()
    enrichment: SupplierEnrichment = svc.enrich(
        supplier_id=request.supplier_id,
        supplier_name=request.supplier_name,
        iban=None,  # IBAN not in InvestigationRequest; supplied separately via /enrich endpoint
    )

    for signal_text in enrichment.enrichment_signals:
        # Map enrichment findings to fraud signals.
        if "IBAN" in signal_text or "iban" in signal_text.lower():
            signals.append(
                RiskSignal(
                    code="INVALID_IBAN",
                    severity="high",
                    explanation=signal_text,
                    source="enrichment-iban",
                )
            )
        elif "watchlist" in signal_text.lower() or "sanctions" in signal_text.lower():
            signals.append(
                RiskSignal(
                    code="SANCTIONS_WATCHLIST_HIT",
                    severity="high",
                    explanation=signal_text,
                    source="enrichment-sanctions",
                )
            )
        elif "company name" in signal_text.lower() or "name flag" in signal_text.lower():
            signals.append(
                RiskSignal(
                    code="SUSPICIOUS_COMPANY_NAME",
                    severity="medium",
                    explanation=signal_text,
                    source="enrichment-company",
                )
            )

    enrichment_summary = (
        f"enrichment_signals={len(enrichment.enrichment_signals)}"
        if enrichment.enrichment_signals
        else "enrichment_clean"
    )

    verification = {
        "status": "flagged" if (request.bank_account_changed or signals) else "verified",
        "supplier_id": request.supplier_id,
        "supplier_name": sap_supplier.name if sap_supplier else request.supplier_name,
        "sap_lookup": sap_status,
        "bank_account_changed": request.bank_account_changed,
        "days_since_bank_change": request.days_since_bank_change,
        "enrichment": enrichment.model_dump(),
    }
    audit = [
        AuditEvent(
            agent="vendor",
            action="vendor_verified",
            details=(
                f"Checked supplier {request.supplier_id} "
                f"(sap={sap_status}, bank_changed={request.bank_account_changed}, "
                f"{enrichment_summary})."
            ),
            timestamp=datetime.now(UTC).isoformat(),
        )
    ]
    return verification, signals, audit
