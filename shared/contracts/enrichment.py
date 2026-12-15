"""External supplier enrichment contracts."""

from pydantic import BaseModel, Field


class IBANCheckResult(BaseModel):
    """Structural and country-plausibility result for a bank IBAN."""
    iban: str
    valid_format: bool
    bank_code: str | None = None
    country_code: str | None = None
    source: str = "offline-iban-validator"


class SanctionsCheckResult(BaseModel):
    """Sanctions list screening result for a supplier name."""
    supplier_name: str
    hit: bool
    matched_entry: str | None = None
    list_name: str = "OFAC-SDN-lite"
    source: str = "offline-sanctions-list"


class CompanyCheckResult(BaseModel):
    """Company name plausibility check."""
    supplier_name: str
    supplier_id: str
    name_suspicious: bool
    flags: list[str] = Field(default_factory=list)
    source: str = "offline-name-heuristics"


class SupplierEnrichment(BaseModel):
    """Aggregated enrichment findings for a supplier."""
    supplier_id: str
    supplier_name: str | None = None
    iban_check: IBANCheckResult | None = None
    sanctions_check: SanctionsCheckResult | None = None
    company_check: CompanyCheckResult | None = None
    enrichment_signals: list[str] = Field(default_factory=list)
    """Human-readable signal descriptions generated from enrichment findings."""
