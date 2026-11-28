"""
SAP S/4HANA OData client for read-only AP data retrieval.
Supports supplier master, purchase orders, invoices, and goods receipts.
"""

from typing import Any, Optional
from urllib.parse import urljoin

import httpx
from pydantic import BaseModel

from backend.core.config import Settings, settings


class SAPSupplier(BaseModel):
    """Supplier master record."""
    supplier_id: str
    name: str
    country: str
    bank_account: Optional[str] = None
    iban: Optional[str] = None
    created_date: Optional[str] = None
    changed_date: Optional[str] = None


class SAPInvoice(BaseModel):
    """Invoice document header."""
    invoice_id: str
    supplier_id: str
    invoice_date: str
    amount: float
    currency: str
    po_reference: Optional[str] = None
    status: str


class SAPPurchaseOrder(BaseModel):
    """Purchase order header."""
    po_number: str
    supplier_id: str
    po_date: str
    total_value: float
    currency: str
    status: str


class SAPClient:
    """Read-only SAP S/4HANA OData API client."""

    def __init__(self, config: Settings | None = None):
        self.config = config or settings
        self.client = httpx.Client(timeout=self.config.sap_timeout)
        self._token: str | None = None
    
    def _get_headers(self) -> dict[str, str]:
        """Build request headers with authentication."""
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
        if self._token:
            headers["Authorization"] = f"Bearer {self._token}"
        return headers
    
    def authenticate(self) -> None:
        """Obtain OAuth2 token from SAP."""
        if not self.config.sap_base_url:
            raise ValueError("SAP_BASE_URL not configured")
        
        # Placeholder: implement actual OAuth2 flow
        # This depends on your SAP BTP OAuth configuration
        auth_url = urljoin(self.config.sap_base_url, "/oauth/token")
        response = self.client.post(
            auth_url,
            data={
                "grant_type": "client_credentials",
                "client_id": self.config.sap_client_id,
                "client_secret": self.config.sap_client_secret,
            },
        )
        response.raise_for_status()
        self._token = response.json()["access_token"]
    
    def get_supplier(self, supplier_id: str) -> Optional[SAPSupplier]:
        """Fetch supplier master data by ID."""
        if not self.config.sap_base_url:
            return None
        
        url = urljoin(
            self.config.sap_base_url,
            f"/sap/opu/odata/sap/API_BUSINESS_PARTNER/A_Supplier('{supplier_id}')",
        )
        response = self.client.get(url, headers=self._get_headers())
        
        if response.status_code == 404:
            return None
        
        response.raise_for_status()
        data = response.json()["d"]
        
        return SAPSupplier(
            supplier_id=data["Supplier"],
            name=data["SupplierName"],
            country=data["Country"],
            bank_account=data.get("BankAccount"),
            iban=data.get("IBAN"),
            created_date=data.get("CreationDate"),
            changed_date=data.get("LastChangeDate"),
        )
    
    def get_invoice(self, invoice_id: str) -> Optional[SAPInvoice]:
        """Fetch invoice document by ID."""
        if not self.config.sap_base_url:
            return None
        
        url = urljoin(
            self.config.sap_base_url,
            f"/sap/opu/odata/sap/API_SUPPLIERINVOICE_PROCESS_SRV/A_SupplierInvoice('{invoice_id}')",
        )
        response = self.client.get(url, headers=self._get_headers())
        
        if response.status_code == 404:
            return None
        
        response.raise_for_status()
        data = response.json()["d"]
        
        return SAPInvoice(
            invoice_id=data["SupplierInvoice"],
            supplier_id=data["SupplierID"],
            invoice_date=data["DocumentDate"],
            amount=float(data["InvoiceGrossAmount"]),
            currency=data["DocumentCurrency"],
            po_reference=data.get("PurchaseOrder"),
            status=data["SupplierInvoiceStatus"],
        )
    
    def get_purchase_order(self, po_number: str) -> Optional[SAPPurchaseOrder]:
        """Fetch purchase order header by number."""
        if not self.config.sap_base_url:
            return None
        
        url = urljoin(
            self.config.sap_base_url,
            f"/sap/opu/odata/sap/API_PURCHASEORDER_PROCESS_SRV/A_PurchaseOrder('{po_number}')",
        )
        response = self.client.get(url, headers=self._get_headers())
        
        if response.status_code == 404:
            return None
        
        response.raise_for_status()
        data = response.json()["d"]
        
        return SAPPurchaseOrder(
            po_number=data["PurchaseOrder"],
            supplier_id=data["Supplier"],
            po_date=data["PurchaseOrderDate"],
            total_value=float(data["TotalNetAmount"]),
            currency=data["DocumentCurrency"],
            status=data["PurchaseOrderStatus"],
        )
    
    def close(self) -> None:
        """Close HTTP client."""
        self.client.close()
    
    def __enter__(self):
        return self
    
    def __exit__(self, *args):
        self.close()
