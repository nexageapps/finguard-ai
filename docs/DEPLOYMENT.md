# FinGuard AI Deployment Guide

## Architecture Overview

FinGuard AI is an SAP-focused fraud investigation platform designed to integrate with SAP S/4HANA via OData APIs.

**Stack:**
- Frontend: Gradio (interactive demo) or SAP UI5 (enterprise)
- Backend: FastAPI + Python 3.12
- Database: PostgreSQL 16 + pgvector
- Integration: SAP S/4HANA OData (read-only)
- AI/ML: LangChain + LangGraph agents

## Deployment Options

### 1. SAP BTP Cloud Foundry (Production)

**Prerequisites:**
- SAP BTP account with Cloud Foundry environment enabled
- Cloud Foundry CLI installed
- PostgreSQL service available in marketplace

**Setup:**

1. **Configure GitHub Secrets** (Settings → Secrets and variables → Actions):
   ```
   CF_API: https://api.cf.sap.hana.ondemand.com
   CF_ORG: your-org-name
   CF_SPACE: dev | staging | production
   CF_USERNAME: your-technical-user
   CF_PASSWORD: your-password
   SAP_BASE_URL: https://your-s4hana.com
   SAP_CLIENT_ID: your-oauth-client-id
   SAP_CLIENT_SECRET: your-oauth-secret
   ANTHROPIC_API_KEY: your-anthropic-key
   LANGSMITH_API_KEY: your-langsmith-key (optional)
   ```

2. **Create PostgreSQL service:**
   ```bash
   cf login -a https://api.cf.sap.hana.ondemand.com
   cf target -o your-org -s dev
   cf marketplace | grep postgres
   cf create-service postgresql-db small finguard-postgres
   ```

3. **Deploy via GitHub Actions:**
   - Go to Actions → Deploy to SAP BTP Cloud Foundry
   - Click "Run workflow"
   - Select environment (dev/staging/production)

4. **Or deploy manually:**
   ```bash
   cf push -f manifest.yml
   ```

**Configure SAP Destination:**

Create a destination in SAP BTP Cockpit:
- Name: `S4HANA_ODATA`
- URL: Your SAP S/4HANA base URL
- Authentication: OAuth2ClientCredentials
- Client ID: `${SAP_CLIENT_ID}`
- Client Secret: `${SAP_CLIENT_SECRET}`

**Database Migrations:**

```bash
cf ssh finguard-ai
export DATABASE_URL=$(echo $VCAP_SERVICES | jq -r '.postgresql[0].credentials.uri')
psql $DATABASE_URL < /app/infra/postgres/init.sql
exit
```

---

### 2. Hugging Face Spaces (Public Demo Only)

**⚠️ Warning:** Hugging Face deployment is for PUBLIC demonstration with synthetic data only. Never deploy with real customer data or SAP credentials.

**Setup:**

1. Create a Hugging Face Space:
   - Go to https://huggingface.co/new-space
   - Name: `finguard-ai-demo`
   - SDK: Docker
   - Hardware: CPU Basic (free) or GPU for faster inference

2. **Configure GitHub**:
   - Add secret `HF_TOKEN`: Your Hugging Face write token
   - Add variable `HF_SPACE_REPO`: `your-username/finguard-ai-demo`

3. **Deploy:**
   - Go to Actions → Deploy to Hugging Face Space (Demo Only)
   - Click "Run workflow"

4. **Configure Space Secrets** (Hugging Face Space Settings):
   ```
   ANTHROPIC_API_KEY=your-demo-key
   APP_ENV=demo
   ```

The Space will be available at: `https://huggingface.co/spaces/your-username/finguard-ai-demo`

---

### 3. Local Development

**Prerequisites:**
- Docker & Docker Compose
- Python 3.12+

**Quick Start:**

```bash
# Clone and setup
cp .env.example .env
# Edit .env with your local configuration

# Option A: Docker (recommended)
docker compose up --build

# Option B: Local Python
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -e ".[dev,agents,demo,db,sap]"
make run
```

Access:
- Demo UI: http://localhost:8000
- API Docs: http://localhost:8000/docs
- PostgreSQL: localhost:5432

---

## SAP Integration Configuration

### Read-Only OData Access

FinGuard requires the following SAP OData services:

1. **Business Partner API** (`API_BUSINESS_PARTNER`)
   - Entity: `A_Supplier`
   - Fields: Supplier, SupplierName, Country, BankAccount, IBAN

2. **Supplier Invoice API** (`API_SUPPLIERINVOICE_PROCESS_SRV`)
   - Entity: `A_SupplierInvoice`
   - Fields: SupplierInvoice, SupplierID, DocumentDate, InvoiceGrossAmount

3. **Purchase Order API** (`API_PURCHASEORDER_PROCESS_SRV`)
   - Entity: `A_PurchaseOrder`
   - Fields: PurchaseOrder, Supplier, PurchaseOrderDate, TotalNetAmount

### SAP Technical User Setup

Create a technical user with **read-only** access:

```abap
* User: FINGUARD_RO
* Authorizations:
  - S_RFC: READ for OData services
  - F_BKPF_BUK: Display for accounting documents
  - F_LFA1_BUK: Display for supplier master
  - M_BEST_EKO: Display for purchase orders
```

### OAuth2 Configuration

1. Register OAuth client in SAP:
   - Transaction: `/IWFND/OAUTH_ADM`
   - Client ID: `FINGUARD_CLIENT`
   - Redirect URI: `https://your-finguard.cfapps.sap.hana.ondemand.com/oauth/callback`
   - Scope: Read-only AP data

2. Store credentials securely:
   - Use SAP BTP environment variables
   - Never commit to Git

---

## Security Checklist

- ✅ SAP credentials stored in environment variables only
- ✅ OAuth2 tokens with read-only scope
- ✅ PostgreSQL connection over TLS
- ✅ No customer data in Hugging Face Space
- ✅ API key rotation enabled
- ✅ Audit logging configured
- ✅ Rate limiting enabled on API endpoints
- ✅ CORS restricted to known origins

---

## Monitoring & Observability

**LangSmith (Optional):**
```bash
cf set-env finguard-ai LANGSMITH_TRACING "true"
cf set-env finguard-ai LANGSMITH_PROJECT "finguard-production"
cf restage finguard-ai
```

**Cloud Foundry Logs:**
```bash
cf logs finguard-ai --recent
cf logs finguard-ai  # live tail
```

**Health Check:**
```bash
curl https://your-app.cfapps.sap.hana.ondemand.com/health
```

Expected response:
```json
{"status": "ok", "service": "finguard-api"}
```

---

## Troubleshooting

**Issue: PostgreSQL connection failed**
```bash
cf service finguard-postgres  # Check service status
cf bind-service finguard-ai finguard-postgres
cf restage finguard-ai
```

**Issue: SAP OData 401 Unauthorized**
- Verify OAuth credentials are set correctly
- Check token expiry and refresh logic
- Confirm technical user has proper authorizations

**Issue: Out of memory**
```bash
cf scale finguard-ai -m 2G  # Increase to 2GB
```

**Issue: Slow response times**
- Enable LangSmith tracing to identify bottlenecks
- Check database query performance
- Consider upgrading CF instance type

---

## Rollback

**Cloud Foundry:**
```bash
cf rollback finguard-ai
```

**Hugging Face:**
- Revert Git commit
- Re-run deployment workflow

---

## Support

- **Internal Issues**: Create GitHub issue
- **SAP Integration**: Contact SAP Basis team
- **Security Concerns**: See SECURITY.md
