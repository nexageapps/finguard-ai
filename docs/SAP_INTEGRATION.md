# SAP S/4HANA integration

FinGuard AI is designed to assess structured invoice, supplier, and purchase-order data from SAP. The repository includes a prototype OData client, but the integration is not production-ready or fully connected to the assessment API.

## Current status

- The assessment API accepts a FinGuard JSON request. It does not accept PDF uploads or arbitrary SAP OData response objects.
- `middleware/sap/odata_client.py` contains supplier, supplier-invoice, and purchase-order lookup methods.
- The vendor agent can attempt a supplier lookup when `SAP_BASE_URL` is set. It does not currently call `authenticate()` before the request.
- The OAuth method is a placeholder and assumes a token URL/shape that must be confirmed for the target SAP landscape.
- Invoice/PO field mapping, bank-account-change history, and duplicate-invoice checks are not automatically implemented by the SAP client.
- Do not send full SAP responses, account numbers, or credentials to public issues or source control. Use sanitized examples while building the adapter.

## Data flow

The intended integration is:

1. A trusted backend adapter retrieves the invoice, supplier, and related PO from SAP using a least-privilege read-only identity.
2. The adapter validates and maps the SAP response fields to the `InvestigationRequest` contract.
3. The adapter submits the mapped JSON to `POST /api/v1/assessments/`.
4. FinGuard returns a risk assessment for a human reviewer. It does not approve or block payments.

No PDF or OCR step is needed when SAP provides the structured invoice and PO values. An optional short `invoice_text` field exists for line-item descriptions or change-note context; leave it empty if not needed. Use only the minimum data required for the assessment.

## Field mapping

SAP field names vary by OData service and configuration. Confirm actual response fields and amount semantics with the SAP team before mapping.

| FinGuard request field | Typical SAP source | Notes |
|---|---|---|
| `invoice_reference` | Supplier invoice document number | String, required |
| `supplier_id` | Supplier number | String, required |
| `supplier_name` | Supplier master name | Optional |
| `invoice_amount` | Invoice gross amount | Positive number, required |
| `purchase_order_amount` | Related PO amount | Positive number, required; compare on a consistent net/gross basis |
| `po_number` | Purchase order reference | Optional |
| `currency` | Document currency | Three-character currency code |
| `bank_account_changed` | Change-history comparison | Boolean supplied by the adapter; do not pass the bank account itself |
| `days_since_bank_change` | Supplier master change history | Optional integer; derive only if the source is reliable |
| `duplicate_reference` | AP invoice history / duplicate check | Boolean supplied by the adapter; not computed by the current SAP client |
| `invoice_text` | Optional line-item or change-note text | Optional; avoid names, banking details, and unnecessary personal data |

## Example assessment request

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

Send it to the assessment endpoint:

```bash
curl -X POST http://localhost:8000/api/v1/assessments/ \
  -H 'Content-Type: application/json' \
  --data @assessment.json
```

Check `/docs` while the app is running for the authoritative request and response schema.

## SAP credentials and production readiness

The prototype reads `SAP_BASE_URL`, `SAP_CLIENT_ID`, `SAP_CLIENT_SECRET`, and `SAP_TIMEOUT` from environment configuration. For a Hugging Face Space, store secrets in Space Secrets; never put credentials in a public README, source file, test fixture, or screenshot. Before connecting to SAP, complete and test OAuth for the target landscape, field mapping, response validation, timeouts, retry limits, data minimization, audit handling, and least-privilege authorization.

The current case and showcase stores are in memory. PostgreSQL/pgvector schema files exist but the case routes are not connected to them. Add and validate durable storage before relying on stored investigations across Space restarts.

For vulnerabilities or accidental disclosure, follow [SECURITY.md](../SECURITY.md). For the current deployment boundary, see [the architecture guide](ARCHITECTURE.md) and [Hugging Face deployment guide](deployment/HUGGINGFACE_DEPLOYMENT.md).
