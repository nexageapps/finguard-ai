## SAP S/4HANA Integration Guide

FinGuard AI has a prototype SAP S/4HANA OData client for read-oriented AP data. It is not yet a complete production integration: OAuth is a placeholder, the agent does not authenticate before its supplier lookup, and arbitrary OData response bodies are not accepted by the assessment endpoint.

## Current data input

No invoice PDF is required or accepted by the current assessment API. Send structured JSON to `POST /api/v1/assessments/` after mapping relevant SAP fields to the `InvestigationRequest` contract. For example:

| FinGuard field | SAP source (typical) |
|---|---|
| `invoice_reference` | Supplier invoice document number |
| `supplier_id` | Supplier number |
| `supplier_name` | Supplier master name |
| `invoice_amount` | Invoice gross amount |
| `purchase_order_amount` | PO total using the same currency and amount basis |
| `po_number` | Referenced purchase order |
| `currency` | SAP document currency |
| `bank_account_changed`, `days_since_bank_change` | Must be derived from authorized supplier master change history |
| `duplicate_reference` | Must be derived from invoice history or duplicate checks |

The current connector does not derive the bank-change or duplicate indicators automatically. Do not send full supplier bank details when a boolean risk indicator is sufficient. Keep real SAP responses and credentials private; use sanitized samples when preparing mappings in public issues or documentation.

Example request:

```json
{
  "invoice_reference": "5100000001",
  "supplier_id": "1000001",
  "supplier_name": "Example Supplier",
  "invoice_amount": 12500.00,
  "purchase_order_amount": 12000.00,
  "bank_account_changed": false,
  "duplicate_reference": false,
  "po_number": "4500000001",
  "currency": "USD",
  "invoice_text": "",
  "days_since_bank_change": null
}
```

## Architecture

```
┌─────────────────────────────────────────────┐
│  SAP S/4HANA                                │
│  ├── Business Partner API                  │
│  ├── Supplier Invoice API                  │
│  └── Purchase Order API                    │
└───────────────┬─────────────────────────────┘
                │ OData v2/v4 (HTTPS)
                │ OAuth 2.0 Client Credentials
┌───────────────▼─────────────────────────────┐
│  FinGuard AI - Middleware Layer             │
│  middleware/sap/odata_client.py             │
│  - Authentication                           │
│  - Request/response mapping                 │
│  - Error handling                           │
│  - Rate limiting                            │
└───────────────┬─────────────────────────────┘
                │
┌───────────────▼─────────────────────────────┐
│  AI Agent Layer                             │
│  - Document extraction                      │
│  - Vendor verification                      │
│  - Fraud detection                          │
└─────────────────────────────────────────────┘
```

## Required SAP APIs

### 1. Business Partner API (`API_BUSINESS_PARTNER`)

**Purpose:** Retrieve supplier master data

**Entity:** `A_Supplier`

**Fields:**
- `Supplier` - Supplier ID
- `SupplierName` - Supplier name
- `Country` - Country code
- `BankAccount` - Bank account number
- `IBAN` - International bank account number
- `CreationDate` - Master record creation date
- `LastChangeDate` - Last modification date

**Example OData URL:**
```
GET /sap/opu/odata/sap/API_BUSINESS_PARTNER/A_Supplier('1000001')
```

### 2. Supplier Invoice API (`API_SUPPLIERINVOICE_PROCESS_SRV`)

**Purpose:** Retrieve invoice documents

**Entity:** `A_SupplierInvoice`

**Fields:**
- `SupplierInvoice` - Invoice document number
- `SupplierID` - Supplier number
- `DocumentDate` - Invoice date
- `InvoiceGrossAmount` - Total invoice amount
- `DocumentCurrency` - Currency code
- `PurchaseOrder` - Referenced PO number
- `SupplierInvoiceStatus` - Status (posted, parked, etc.)

**Example OData URL:**
```
GET /sap/opu/odata/sap/API_SUPPLIERINVOICE_PROCESS_SRV/A_SupplierInvoice('5100000001')
```

### 3. Purchase Order API (`API_PURCHASEORDER_PROCESS_SRV`)

**Purpose:** Retrieve purchase order headers

**Entity:** `A_PurchaseOrder`

**Fields:**
- `PurchaseOrder` - PO number
- `Supplier` - Supplier ID
- `PurchaseOrderDate` - PO creation date
- `TotalNetAmount` - Total PO value
- `DocumentCurrency` - Currency
- `PurchaseOrderStatus` - Status

**Example OData URL:**
```
GET /sap/opu/odata/sap/API_PURCHASEORDER_PROCESS_SRV/A_PurchaseOrder('4500000001')
```

## Authentication Setup

### SAP BTP OAuth2 Configuration

1. **Create OAuth Client in SAP:**
   - Transaction: `/IWFND/OAUTH_ADM` or SAP BTP Cockpit
   - Client ID: `FINGUARD_CLIENT`
   - Grant Type: `client_credentials`
   - Redirect URI: Not required for client credentials
   - Scope: Read-only AP data

2. **Assign Authorizations:**
   
   Create technical user with read-only permissions:
   
   ```abap
   User: FINGUARD_TECH
   
   Authorization Objects:
   - S_RFC: Display (Read) for OData services
   - F_BKPF_BUK: Display for accounting documents
   - F_LFA1_BUK: Display for supplier master
   - M_BEST_EKO: Display for purchase orders
   - S_SERVICE: Execute for required OData services
   ```

3. **Configure in FinGuard:**
   
   Set environment variables:
   ```bash
   SAP_BASE_URL=https://your-s4hana.com
   SAP_CLIENT_ID=FINGUARD_CLIENT
   SAP_CLIENT_SECRET=your-secret-here
   SAP_TIMEOUT=30
   ```

## Code Usage

### Initialize SAP Client

```python
from middleware.sap import SAPClient

# Client uses settings from environment
client = SAPClient()
client.authenticate()

# Retrieve supplier data
supplier = client.get_supplier("1000001")
if supplier:
    print(f"Supplier: {supplier.name}")
    print(f"IBAN: {supplier.iban}")

# Retrieve invoice
invoice = client.get_invoice("5100000001")
if invoice:
    print(f"Amount: {invoice.amount} {invoice.currency}")
    print(f"PO: {invoice.po_reference}")

client.close()
```

### Context Manager

```python
with SAPClient() as client:
    client.authenticate()
    supplier = client.get_supplier("1000001")
    invoice = client.get_invoice("5100000001")
```

## Security Best Practices

✅ **DO:**
- Use OAuth2 client credentials flow
- Rotate credentials regularly
- Use read-only technical user
- Log all SAP API calls for audit
- Implement rate limiting
- Use TLS 1.2+ for all connections
- Store credentials in environment variables or secrets manager
- Implement request timeout (default: 30s)

❌ **DON'T:**
- Use named user credentials
- Grant write/change permissions
- Hard-code credentials in source code
- Commit credentials to Git
- Share credentials across environments
- Expose SAP credentials in Hugging Face deployment

## Error Handling

```python
from middleware.sap import SAPClient
import httpx

client = SAPClient()

try:
    client.authenticate()
    supplier = client.get_supplier("INVALID")
except httpx.HTTPStatusError as e:
    if e.response.status_code == 404:
        print("Supplier not found")
    elif e.response.status_code == 401:
        print("Authentication failed")
    else:
        print(f"SAP error: {e}")
except httpx.RequestError as e:
    print(f"Network error: {e}")
finally:
    client.close()
```

## Testing

### Unit Tests (Mocked)

```python
def test_sap_client_no_config():
    """Client gracefully handles missing configuration."""
    client = SAPClient()
    supplier = client.get_supplier("TEST")
    assert supplier is None
```

### Integration Tests (Real SAP)

```bash
# Set SAP credentials
export SAP_BASE_URL=https://sandbox.s4hana.com
export SAP_CLIENT_ID=test-client
export SAP_CLIENT_SECRET=test-secret

# Run integration tests
pytest tests/integration/test_sap.py --run-integration
```

## Rate Limiting

SAP S/4HANA APIs typically enforce rate limits:
- 100 requests per minute per client
- 1000 requests per hour per client

FinGuard implements automatic retry with exponential backoff for 429 responses.

## Troubleshooting

### Issue: 401 Unauthorized

**Cause:** Invalid OAuth credentials or expired token

**Solution:**
1. Verify `SAP_CLIENT_ID` and `SAP_CLIENT_SECRET`
2. Check OAuth client is active in SAP
3. Verify technical user has proper authorizations

### Issue: 404 Not Found

**Cause:** Invalid OData endpoint or entity key

**Solution:**
1. Verify OData service is activated: `/n/IWFND/MAINT_SERVICE`
2. Check entity key format (leading zeros, etc.)
3. Confirm data exists in SAP

### Issue: 500 Internal Server Error

**Cause:** SAP backend error or missing authorization

**Solution:**
1. Check SAP application logs: `ST22`, `SLG1`
2. Verify user authorizations in `SU53`
3. Check OData service error log in `/IWFND/ERROR_LOG`

### Issue: Timeout

**Cause:** Slow SAP response or network latency

**Solution:**
1. Increase `SAP_TIMEOUT` environment variable
2. Check SAP system performance
3. Optimize OData queries with `$select` and `$filter`

## Performance Optimization

1. **Use field selection:**
   ```
   /A_Supplier('1000001')?$select=Supplier,SupplierName,IBAN
   ```

2. **Batch requests** (if supported):
   ```
   POST /$batch
   ```

3. **Cache frequently accessed data**
   - Supplier master data (changes infrequently)
   - PO headers

4. **Use async calls** for multiple independent requests

## Monitoring

Log all SAP API calls for audit and debugging:

```python
import logging

logger = logging.getLogger("finguard.sap")
logger.info(f"SAP API call: GET {url}")
logger.info(f"Response: {response.status_code} in {elapsed}ms")
```

## Support

- **SAP API Documentation:** https://api.sap.com/
- **SAP Community:** https://community.sap.com/
- **Internal SAP Team:** Contact your SAP Basis administrator
