"""
IBAN structural validator.

Performs offline format and checksum validation per ISO 13616.
No network call is made — this checks structure only, not whether
the account exists. For live bank reachability, wire an external
API (e.g. IBAN.com or your bank's open-banking endpoint) and call
it only when IBAN_API_KEY is set.
"""

import re

from shared.contracts.enrichment import IBANCheckResult

# Country code → expected total IBAN length (ISO 13616-1:2020 Annex A).
# Covers the countries most commonly encountered in AP fraud scenarios.
_IBAN_LENGTHS: dict[str, int] = {
    "AD": 24, "AE": 23, "AL": 28, "AT": 20, "AZ": 28,
    "BA": 20, "BE": 16, "BG": 22, "BH": 22, "BR": 29,
    "BY": 28, "CH": 21, "CR": 22, "CY": 28, "CZ": 24,
    "DE": 22, "DK": 18, "DO": 28, "EE": 20, "EG": 29,
    "ES": 24, "FI": 18, "FO": 18, "FR": 27, "GB": 22,
    "GE": 22, "GI": 23, "GL": 18, "GR": 27, "GT": 28,
    "HR": 21, "HU": 28, "IE": 22, "IL": 23, "IQ": 23,
    "IS": 26, "IT": 27, "JO": 30, "KW": 30, "KZ": 20,
    "LB": 28, "LC": 32, "LI": 21, "LT": 20, "LU": 20,
    "LV": 21, "LY": 25, "MC": 27, "MD": 24, "ME": 22,
    "MK": 19, "MR": 27, "MT": 31, "MU": 30, "NL": 18,
    "NO": 15, "PK": 24, "PL": 28, "PS": 29, "PT": 25,
    "QA": 29, "RO": 24, "RS": 22, "SA": 24, "SC": 31,
    "SE": 24, "SI": 19, "SK": 24, "SM": 27, "ST": 25,
    "SV": 28, "TL": 23, "TN": 24, "TR": 26, "UA": 29,
    "VA": 22, "VG": 24, "XK": 20,
}


def _mod97(iban_rearranged: str) -> int:
    """Compute IBAN MOD-97 checksum on a digit-only string."""
    n = 0
    for ch in iban_rearranged:
        n = (n * 10 + int(ch)) % 97
    return n


def _letters_to_digits(s: str) -> str:
    """Convert letters to their numeric equivalents (A=10 … Z=35)."""
    result = []
    for ch in s.upper():
        if ch.isalpha():
            result.append(str(ord(ch) - ord("A") + 10))
        else:
            result.append(ch)
    return "".join(result)


def validate_iban(iban_raw: str) -> IBANCheckResult:
    """
    Validate IBAN structure and ISO 13616 MOD-97 checksum offline.

    Returns IBANCheckResult with valid_format=True only if the IBAN
    passes both format and checksum checks.
    """
    # Normalise: strip whitespace, uppercase.
    iban = re.sub(r"\s+", "", iban_raw).upper()

    if len(iban) < 4 or not iban[:2].isalpha() or not iban[2:4].isdigit():
        return IBANCheckResult(iban=iban_raw, valid_format=False)

    country = iban[:2]
    expected_len = _IBAN_LENGTHS.get(country)

    if expected_len is not None and len(iban) != expected_len:
        return IBANCheckResult(iban=iban_raw, valid_format=False, country_code=country)

    # Rearrange: move first 4 chars to the end, then convert letters → digits.
    rearranged = _letters_to_digits(iban[4:] + iban[:4])

    if not rearranged.isdigit():
        return IBANCheckResult(iban=iban_raw, valid_format=False, country_code=country)

    checksum_ok = _mod97(rearranged) == 1

    # Extract bank code (chars 4–8 for most countries; heuristic only).
    bank_code = iban[4:8] if len(iban) > 8 else None

    return IBANCheckResult(
        iban=iban_raw,
        valid_format=checksum_ok,
        bank_code=bank_code,
        country_code=country,
        source="offline-iban-validator",
    )
