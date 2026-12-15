"""
SupplierEnrichmentService — orchestrates IBAN, sanctions, and company checks.

Call enrich() to run all available checks for a supplier. Each check
degrades gracefully: if the input is missing (e.g. no IBAN provided),
that check is skipped and its result is None in the output.
"""

from shared.contracts.enrichment import SupplierEnrichment
from shared.services.enrichment.company import check_company_name
from shared.services.enrichment.iban import validate_iban
from shared.services.enrichment.sanctions import screen_supplier


class SupplierEnrichmentService:
    """
    Runs offline enrichment checks for a supplier.

    All checks are deterministic and require no network access.
    Replace individual checkers with live-API variants by subclassing
    or by passing alternative callables to the constructor.
    """

    def enrich(
        self,
        supplier_id: str,
        supplier_name: str | None = None,
        iban: str | None = None,
    ) -> SupplierEnrichment:
        """
        Run all available enrichment checks.

        Parameters
        ----------
        supplier_id:    Internal supplier identifier (required).
        supplier_name:  Supplier display name (optional — skips name-based checks when absent).
        iban:           IBAN from a bank-change notification (optional — skips IBAN check when absent).

        Returns
        -------
        SupplierEnrichment with populated sub-results and a plain-text
        enrichment_signals list summarising any findings.
        """
        iban_result    = validate_iban(iban) if iban else None
        sanctions_result = screen_supplier(supplier_name) if supplier_name else None
        company_result = check_company_name(supplier_name, supplier_id) if supplier_name else None

        signals: list[str] = []

        if iban_result and not iban_result.valid_format:
            signals.append(
                f"IBAN '{iban}' failed ISO 13616 format/checksum validation "
                f"(country={iban_result.country_code or 'unknown'})."
            )

        if sanctions_result and sanctions_result.hit:
            signals.append(
                f"Supplier name '{supplier_name}' matched watchlist pattern: "
                f"{sanctions_result.matched_entry}."
            )

        if company_result and company_result.name_suspicious:
            for flag in company_result.flags:
                signals.append(f"Company name flag: {flag}.")

        return SupplierEnrichment(
            supplier_id=supplier_id,
            supplier_name=supplier_name,
            iban_check=iban_result,
            sanctions_check=sanctions_result,
            company_check=company_result,
            enrichment_signals=signals,
        )
