"""
Company name heuristic checks.

Flags supplier names that share common patterns with fictitious or
shell-company names used in AP fraud. This is an offline heuristic —
no company registry API call is made.

To wire a live registry (e.g. Companies House UK REST API, OpenCorporates,
or SEC EDGAR company search), implement _lookup_via_api() and call it when
the relevant API key / base URL is configured.
"""

import re

from shared.contracts.enrichment import CompanyCheckResult

# Patterns that commonly appear in fraudulent or shell-company names.
_SHELL_PATTERNS: list[tuple[str, str]] = [
    (r"^[\w\s]{1,8}\s+(llc|ltd|inc|corp|co)\.?$",   "Very short name with generic suffix"),
    (r"\b(holdings?|ventures?|capital)\s+(llc|ltd|inc)\b", "Holdings/Ventures/Capital shell pattern"),
    (r"\btest\b|\bdummy\b|\bfake\b|\btemp\b",          "Test or placeholder name"),
    (r"\d{4,}",                                         "Name contains long numeric sequence"),
    (r"^[a-z]\s*&\s*[a-z]\s+(llc|ltd|inc)?$",         "Single-letter initials with suffix"),
]

# Single-word names with no suffix are low-information and worth flagging.
_SINGLE_WORD_MIN_LENGTH = 3


def check_company_name(supplier_name: str, supplier_id: str) -> CompanyCheckResult:
    """
    Apply heuristic checks to a supplier name and return findings.

    Returns CompanyCheckResult. name_suspicious=True means at least
    one pattern was matched — escalate for human review.
    """
    normalised = re.sub(r"\s+", " ", supplier_name.lower().strip())
    flags: list[str] = []

    for pattern, label in _SHELL_PATTERNS:
        if re.search(pattern, normalised):
            flags.append(label)

    # Flag names that are a single very short word with no company suffix.
    words = normalised.split()
    has_suffix = bool(re.search(r"\b(llc|ltd|inc|corp|co|gmbh|sarl|ag|bv|nv|plc)\b", normalised))
    if len(words) == 1 and len(words[0]) <= _SINGLE_WORD_MIN_LENGTH and not has_suffix:
        flags.append("Single very short word — low-information supplier name")

    return CompanyCheckResult(
        supplier_name=supplier_name,
        supplier_id=supplier_id,
        name_suspicious=len(flags) > 0,
        flags=flags,
        source="offline-name-heuristics",
    )
