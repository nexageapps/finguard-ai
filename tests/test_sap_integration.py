"""Tests for SAP S/4HANA OData integration."""

from backend.core.config import Settings
from middleware.sap.odata_client import SAPClient


def test_sap_config_from_env(monkeypatch) -> None:
    """Test SAP configuration loading from environment."""
    monkeypatch.setenv("SAP_BASE_URL", "https://test.s4hana.com")
    monkeypatch.setenv("SAP_CLIENT_ID", "test-client")
    monkeypatch.setenv("SAP_CLIENT_SECRET", "test-secret")

    config = Settings()
    assert config.sap_base_url == "https://test.s4hana.com"
    assert config.sap_client_id == "test-client"
    assert config.sap_client_secret == "test-secret"
    assert config.sap_timeout == 30


def test_sap_client_initialization() -> None:
    """Test SAP client can be initialized with explicit settings."""
    config = Settings(
        sap_base_url="https://test.s4hana.com",
        sap_client_id="test",
        sap_client_secret="secret",
    )
    client = SAPClient(config)
    assert client.config.sap_base_url == "https://test.s4hana.com"
    client.close()


def test_sap_client_context_manager() -> None:
    """Test SAP client works as context manager."""
    config = Settings(sap_base_url="https://test.s4hana.com")
    with SAPClient(config) as client:
        assert client is not None


def test_sap_client_no_config() -> None:
    """Test SAP client gracefully handles missing configuration."""
    client = SAPClient(Settings(sap_base_url=""))
    supplier = client.get_supplier("TEST123")
    assert supplier is None
    client.close()
