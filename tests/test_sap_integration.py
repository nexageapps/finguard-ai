"""Tests for SAP S/4HANA OData integration."""

import pytest
from integrations.sap import SAPClient, SAPConfig


def test_sap_config_from_env(monkeypatch):
    """Test SAP configuration loading from environment."""
    monkeypatch.setenv("SAP_BASE_URL", "https://test.s4hana.com")
    monkeypatch.setenv("SAP_CLIENT_ID", "test-client")
    monkeypatch.setenv("SAP_CLIENT_SECRET", "test-secret")
    
    config = SAPConfig()
    assert config.sap_base_url == "https://test.s4hana.com"
    assert config.sap_client_id == "test-client"
    assert config.sap_client_secret == "test-secret"
    assert config.sap_timeout == 30


def test_sap_client_initialization():
    """Test SAP client can be initialized."""
    config = SAPConfig(
        sap_base_url="https://test.s4hana.com",
        sap_client_id="test",
        sap_client_secret="secret"
    )
    client = SAPClient(config)
    assert client.config.sap_base_url == "https://test.s4hana.com"
    client.close()


def test_sap_client_context_manager():
    """Test SAP client works as context manager."""
    config = SAPConfig(sap_base_url="https://test.s4hana.com")
    with SAPClient(config) as client:
        assert client is not None


def test_sap_client_no_config():
    """Test SAP client gracefully handles missing configuration."""
    client = SAPClient()
    supplier = client.get_supplier("TEST123")
    assert supplier is None
    client.close()


@pytest.mark.skipif(
    not pytest.config.getoption("--run-integration"),
    reason="Integration tests require --run-integration flag"
)
def test_sap_supplier_retrieval_integration():
    """
    Integration test for actual SAP supplier retrieval.
    Requires SAP credentials in environment and --run-integration flag.
    """
    client = SAPClient()
    if not client.config.sap_base_url:
        pytest.skip("SAP_BASE_URL not configured")
    
    client.authenticate()
    supplier = client.get_supplier("TEST_SUPPLIER_001")
    
    if supplier:
        assert supplier.supplier_id
        assert supplier.name
    
    client.close()


def pytest_addoption(parser):
    """Add custom pytest options."""
    parser.addoption(
        "--run-integration",
        action="store_true",
        default=False,
        help="Run integration tests that connect to real SAP systems"
    )
