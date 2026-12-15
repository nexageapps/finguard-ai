"""Tests for the supplier enrichment service and /Cases/{id}/enrich endpoint."""

from fastapi.testclient import TestClient

from backend.main import app
from shared.services.enrichment.company import check_company_name
from shared.services.enrichment.iban import validate_iban
from shared.services.enrichment.sanctions import screen_supplier
from shared.services.enrichment.supplier import SupplierEnrichmentService

client = TestClient(app)


# ---------------------------------------------------------------------------
# IBAN validator
# ---------------------------------------------------------------------------

class TestIBANValidator:
    def test_valid_german_iban(self):
        result = validate_iban("DE89370400440532013000")
        assert result.valid_format is True
        assert result.country_code == "DE"

    def test_valid_gb_iban(self):
        result = validate_iban("GB29NWBK60161331926819")
        assert result.valid_format is True
        assert result.country_code == "GB"

    def test_invalid_checksum(self):
        # Corrupt the check digits
        result = validate_iban("DE00370400440532013000")
        assert result.valid_format is False

    def test_wrong_length_for_country(self):
        # DE IBANs must be 22 chars; this is 20
        result = validate_iban("DE893704004405320130")
        assert result.valid_format is False

    def test_whitespace_stripped(self):
        result = validate_iban("DE89 3704 0044 0532 0130 00")
        assert result.valid_format is True

    def test_empty_string(self):
        result = validate_iban("")
        assert result.valid_format is False

    def test_gibberish(self):
        result = validate_iban("NOT_AN_IBAN")
        assert result.valid_format is False


# ---------------------------------------------------------------------------
# Sanctions screener
# ---------------------------------------------------------------------------

class TestSanctionsScreener:
    def test_clean_supplier_clears(self):
        result = screen_supplier("Acme Industrial Supplies")
        assert result.hit is False

    def test_watchlist_pattern_matches(self):
        result = screen_supplier("Universal Trading LLC")
        assert result.hit is True
        assert result.matched_entry is not None

    def test_case_insensitive(self):
        result = screen_supplier("RAPID TRANSFER INC")
        assert result.hit is True

    def test_partial_match_in_longer_name(self):
        # "rapid transfer" embedded in a longer name should still match
        result = screen_supplier("Pacific Rapid Transfer Services")
        assert result.hit is True


# ---------------------------------------------------------------------------
# Company name checker
# ---------------------------------------------------------------------------

class TestCompanyNameChecker:
    def test_legitimate_name_passes(self):
        result = check_company_name("Eastern Europe Logistics GmbH", "VEND-001")
        assert result.name_suspicious is False
        assert result.flags == []

    def test_test_placeholder_flagged(self):
        result = check_company_name("Test Supplier LLC", "VEND-TEST")
        assert result.name_suspicious is True
        assert any("test" in f.lower() or "placeholder" in f.lower() for f in result.flags)

    def test_very_short_single_word_flagged(self):
        result = check_company_name("AB", "VEND-002")
        assert result.name_suspicious is True

    def test_holdings_shell_pattern(self):
        result = check_company_name("Alpha Holdings LLC", "VEND-003")
        assert result.name_suspicious is True


# ---------------------------------------------------------------------------
# SupplierEnrichmentService — integration
# ---------------------------------------------------------------------------

class TestSupplierEnrichmentService:
    def test_all_checks_clean(self):
        svc = SupplierEnrichmentService()
        result = svc.enrich(
            supplier_id="VEND-7823",
            supplier_name="Acme Industrial Supplies",
            iban="DE89370400440532013000",
        )
        assert result.iban_check is not None
        assert result.iban_check.valid_format is True
        assert result.sanctions_check is not None
        assert result.sanctions_check.hit is False
        assert result.company_check is not None
        assert result.company_check.name_suspicious is False
        assert result.enrichment_signals == []

    def test_invalid_iban_produces_signal(self):
        svc = SupplierEnrichmentService()
        result = svc.enrich(
            supplier_id="VEND-001",
            supplier_name="Good Supplier Ltd",
            iban="DE00000000000000000000",   # bad checksum
        )
        assert result.iban_check.valid_format is False
        assert any("IBAN" in s for s in result.enrichment_signals)

    def test_sanctions_hit_produces_signal(self):
        svc = SupplierEnrichmentService()
        result = svc.enrich(
            supplier_id="VEND-002",
            supplier_name="Universal Trading LLC",
        )
        assert result.sanctions_check.hit is True
        assert any("watchlist" in s.lower() or "sanctions" in s.lower()
                   for s in result.enrichment_signals)

    def test_no_iban_skips_iban_check(self):
        svc = SupplierEnrichmentService()
        result = svc.enrich(supplier_id="VEND-003", supplier_name="Normal Supplier Co")
        assert result.iban_check is None

    def test_no_supplier_name_skips_name_checks(self):
        svc = SupplierEnrichmentService()
        result = svc.enrich(supplier_id="VEND-004", supplier_name=None)
        assert result.sanctions_check is None
        assert result.company_check is None


# ---------------------------------------------------------------------------
# /Cases/{id}/enrich API endpoint
# ---------------------------------------------------------------------------

class TestEnrichEndpoint:
    def _get_first_case_id(self) -> str:
        resp = client.get("/api/v1/Cases")
        assert resp.status_code == 200
        cases = resp.json()["value"]
        assert cases, "No demo cases"
        return cases[0]["ID"]

    def test_enrich_returns_200_with_results(self):
        case_id = self._get_first_case_id()
        resp = client.post(f"/api/v1/Cases/{case_id}/enrich", json={})
        assert resp.status_code == 200
        body = resp.json()
        assert "enrichment" in body
        assert "signalCount" in body
        assert isinstance(body["hasFindings"], bool)

    def test_enrich_with_valid_iban_hint(self):
        case_id = self._get_first_case_id()
        resp = client.post(
            f"/api/v1/Cases/{case_id}/enrich",
            json={"iban": "GB29NWBK60161331926819"},
        )
        assert resp.status_code == 200
        enrichment = resp.json()["enrichment"]
        assert enrichment["iban_check"] is not None
        assert enrichment["iban_check"]["valid_format"] is True

    def test_enrich_with_invalid_iban_hint_produces_finding(self):
        case_id = self._get_first_case_id()
        resp = client.post(
            f"/api/v1/Cases/{case_id}/enrich",
            json={"iban": "GB00INVALID000000000000"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["enrichment"]["iban_check"]["valid_format"] is False
        assert body["hasFindings"] is True
        assert body["signalCount"] >= 1

    def test_enrich_result_persisted_on_get(self):
        case_id = self._get_first_case_id()
        # Run enrichment
        client.post(f"/api/v1/Cases/{case_id}/enrich", json={})
        # Fetch the case — enrichment should be present
        get_resp = client.get(f"/api/v1/Cases/{case_id}")
        assert get_resp.status_code == 200
        assert get_resp.json().get("enrichment") is not None

    def test_enrich_unknown_case_returns_404(self):
        resp = client.post("/api/v1/Cases/does-not-exist/enrich", json={})
        assert resp.status_code == 404

    def test_settings_includes_enrichment_status(self):
        resp = client.get("/api/v1/settings")
        assert resp.status_code == 200
        body = resp.json()
        assert "enrichmentStatus" in body
        status = body["enrichmentStatus"]
        assert "ibanApiConfigured" in status
        assert "sanctionsApiConfigured" in status
        assert "companiesHouseConfigured" in status
        # In test env no API keys are set — all should be False
        assert status["ibanApiConfigured"] is False
        assert status["sanctionsApiConfigured"] is False
        assert status["companiesHouseConfigured"] is False
