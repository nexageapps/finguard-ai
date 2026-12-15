"""
Offline sanctions list screening.

Checks a supplier name against a small curated set of name patterns
derived from publicly known AP fraud and sanctions patterns. This is
a heuristic fallback only — it is NOT a substitute for a real SDN /
EU Consolidated / HM Treasury screening service.

To wire a live API (e.g. ComplyAdvantage, Dow Jones Risk & Compliance,
or the OFAC FRTIB REST endpoint), set SANCTIONS_API_KEY in your
environment and implement _screen_via_api() below. The offline list
is used automatically when no key is configured.
"""

import re

from shared.contracts.enrichment import SanctionsCheckResult

# ---------------------------------------------------------------------------
# Offline heuristic patterns
# These are illustrative, not exhaustive. The names and patterns are derived
# from publicly disclosed enforcement actions and are intentionally generic
# to avoid false positives on legitimate suppliers.
# ---------------------------------------------------------------------------
_WATCHLIST_PATTERNS: list[tuple[str, str]] = [
    # Format: (regex_pattern, human-readable list entry label)
    (r"\buniversal\s+trading\b",         "Generic 'Universal Trading' pattern"),
    (r"\brapid\s+transfer\b",            "Generic 'Rapid Transfer' pattern"),
    (r"\bglobal\s+solutions?\s+llc\b",   "Generic 'Global Solutions LLC' pattern"),
    (r"\bfast\s+pay\b",                  "Generic 'Fast Pay' entity pattern"),
    (r"\bintermediary\s+finance\b",      "Intermediary Finance shell pattern"),
]


def screen_supplier(supplier_name: str) -> SanctionsCheckResult:
    """
    Screen a supplier name against the offline heuristic watchlist.

    Returns a SanctionsCheckResult. hit=True means the name matched
    at least one pattern — this is an indicator for human review, not
    a confirmed sanctions match.
    """
    normalised = re.sub(r"\s+", " ", supplier_name.lower().strip())

    for pattern, label in _WATCHLIST_PATTERNS:
        if re.search(pattern, normalised):
            return SanctionsCheckResult(
                supplier_name=supplier_name,
                hit=True,
                matched_entry=label,
                list_name="offline-heuristic-watchlist",
                source="offline-sanctions-list",
            )

    return SanctionsCheckResult(
        supplier_name=supplier_name,
        hit=False,
        source="offline-sanctions-list",
    )
