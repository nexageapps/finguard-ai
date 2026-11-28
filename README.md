<div align="center">

<img src="assets/finguard-logo.png" width="120" height="120" alt="FinGuard AI Logo" />

# FinGuard AI

### Agentic Fraud Investigation & Invoice Verification Platform

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg?style=flat-square)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=flat-square&logo=python&logoColor=white)](pyproject.toml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi&logoColor=white)](backend/main.py)
[![SAP CAP](https://img.shields.io/badge/SAP-CAP_%2F_Express-0FAAFF?style=flat-square&logo=sap&logoColor=white)](backend/package.json)
[![OpenUI5](https://img.shields.io/badge/OpenUI5-1.120+-FF9900?style=flat-square&logo=sap&logoColor=white)](frontend/webapp/manifest.json)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_%2B_pgvector-316192?style=flat-square&logo=postgresql&logoColor=white)](docker-compose.yml)

---

**FinGuard AI** is an SAP-focused fraud investigation and invoice verification platform combining deterministic fraud scoring, an OpenUI5/Fiori dashboard, SAP S/4HANA OData integration, PostgreSQL (`pgvector`), and a LangGraph multi-agent orchestration workflow.

[Features](#features) • [Architecture](#architecture) • [Quick Start](#quick-start) • [API & Scoring](#api--scoring) • [Project Structure](#project-structure) • [Deployment](#deployment)

</div>

---

## <img src="https://api.iconify.design/lucide/target.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Features

### Implemented Capabilities
- **SAP UI5 / Fiori Dashboard (`frontend/webapp/`)**: OpenUI5 (`sap_horizon` theme) interface using an MVP (`Model-View-Presenter`) structure with KPI tiles, case table, risk/status badges, and a New Investigation modal with synthetic invoice auto-lookup (`INV-50001` – `INV-50005`).
- **Node.js / Express + CAP Service Layer (`backend/server.js`, `backend/srv/`, `backend/db/`)**:
  - Serves the UI5 frontend and OData-style REST API on port `4004`.
  - Connects to PostgreSQL (`finguard_Cases`, `finguard_RiskSignals`, `finguard_Vendors`, `finguard_AuditEntries`, `finguard_Assessments`, `finguard_Documents`, `finguard_FraudIntelligence`).
  - Runs deterministic invoice risk scoring on investigation creation and records risk signals and audit trail entries.
  - Includes SAP CAP CDS models (`backend/db/schema.cds`) and service definitions (`backend/srv/finguard-service.cds`).
- **Python FastAPI Service (`backend/main.py`)**:
  - Provides `/health`, `POST /api/v1/assessments/demo` (deterministic rules in `shared/services/detection/rules.py`), and `POST /api/v1/assessments/` (full LangGraph multi-agent workflow).
  - Exposes `/api/v1/cases` routes as `501 Not Implemented` stubs pending PostgreSQL repository wiring.
- **LangGraph Multi-Agent Pipeline (`ai/agents/`)**:
  - Orchestrates `document` → parallel (`vendor`, `detect`, `intel`) → `risk` → `audit` in `ai/agents/orchestrator/graph.py`.
  - **Tier-1 Rules + Tier-2 Hugging Face Scoring (`ai/agents/detect/`)**: Combines deterministic rules with `FraudTextClassifier` (Hugging Face Inference API / `transformers` / offline logistic fallback) using a rule-floor fusion formula (`blend_risk_scores`).
  - **Semantic Advisory Search (`ai/agents/intel/`, `shared/services/vectorstore/advisories.py`)**: Correlates invoices against fraud advisories (CERT NZ, Scamwatch AU, FBI IC3) via `HFEmbeddingClient` + `AdvisoryStore`.
  - **Tier-3 Risk Synthesis & Audit (`ai/agents/risk/`, `ai/agents/audit/`)**: Uses `ChatAnthropic` structured output when `ANTHROPIC_API_KEY` is set (with deterministic summary fallback) and appends timestamped provenance.
- **SAP S/4HANA OData Client (`middleware/sap/odata_client.py`)**: Read-only `httpx` client for `API_BUSINESS_PARTNER` (`A_Supplier`), `API_SUPPLIERINVOICE_PROCESS_SRV` (`A_SupplierInvoice`), and `API_PURCHASEORDER_PROCESS_SRV` (`A_PurchaseOrder`).
- **PostgreSQL + `pgvector` Schemas (`infra/postgres/`, `backend/db/`)**: Relational schemas and sample data scripts for cases, signals, vendors, audit entries, and vector-enabled fraud intelligence.

### Planned / Next Enhancements
- **PostgreSQL Case Persistence & Live `pgvector` Queries**: Wire `backend/api/routes/cases.py`, `middleware/database/repositories/`, and `pgvector` SQL queries for `finguard_FraudIntelligence`.
- **Node.js Async Agent Bridge**: Connect `POST /api/v1/runAssessment` in `backend/server.js` to FastAPI `POST /api/v1/assessments/`.

---

## <img src="https://api.iconify.design/lucide/layers.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Architecture

The repository currently contains two complementary backend entry points sharing the PostgreSQL database and UI5 frontend:

```mermaid
flowchart TB
    UI["SAP UI5 Frontend (frontend/webapp - OpenUI5 MVP)"]
    CAP["Node.js / Express + SAP CAP (backend/server.js - Port 4004)"]
    API["Python FastAPI Backend (backend/main.py - Port 8000)"]
    ORCH["LangGraph Orchestrator (Document -> Vendor, Detect, Intel -> Risk -> Audit)"]
    HF["Hugging Face Inference API / Embeddings & Anthropic LLM (Optional)"]
    SAP["SAP S/4HANA OData APIs (Optional Read-Only)"]
    DB["PostgreSQL 16 + pgvector (infra/postgres & backend/db)"]

    UI -->|"Port 4004 (UI + OData API)"| CAP
    UI -->|"Port 8000 (REST API)"| API
    API --> ORCH
    ORCH --> HF
    ORCH --> SAP
    CAP --> DB
    API --> DB
```

For detailed design and mathematical specifications, see [docs/TECHNICAL_SPEC.md](docs/TECHNICAL_SPEC.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/SAP_INTEGRATION.md](docs/SAP_INTEGRATION.md).

---

## <img src="https://api.iconify.design/lucide/rocket.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Quick Start

### Prerequisites
- **Python 3.12+** (for FastAPI, LangGraph, and `pyproject.toml` dependencies)
- **Node.js 18+** (for the Express / SAP CAP backend in `backend/server.js`)
- **Docker & Docker Compose** (for PostgreSQL 16 with `pgvector`)

### Option 1: Node.js + CAP Backend & UI5 Dashboard (Recommended for Full UI Demo)

1. **Start PostgreSQL:**
   ```bash
   docker compose up -d db
   ```

2. **Install backend dependencies & deploy CAP PostgreSQL schema + sample CSV data:**
   ```bash
   cd backend
   npm install
   node deploy-postgres.js
   ```

3. **Start the server:**
   ```bash
   node server.js
   ```

4. **Access the application:**
   - **UI5 Dashboard:** http://localhost:4004
   - **Cases API:** http://localhost:4004/api/v1/Cases
   - **OData Metadata:** http://localhost:4004/api/v1/$metadata
   - **Health Check:** http://localhost:4004/health

### Option 2: Python FastAPI Backend & Docker Compose

1. **Configure environment:**
   ```bash
   cp .env.example .env
   ```

2. **Install Python dependencies and run locally:**
   ```bash
   make install        # pip install -e ".[dev,agents,db]"
   docker compose up -d db
   make run            # uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
   ```

   Or run the full Python stack via Docker Compose (exposes FastAPI on port `8000` mapped to container port `7860`):
   ```bash
   make infra          # docker compose up --build
   ```

   You can also use the convenience scripts (starts PostgreSQL, loads `infra/postgres/sample_data.sql`, runs FastAPI on port `8000`, and serves `frontend/webapp` on port `3000`):
   ```bash
   ./start-finguard.sh
   ./stop-finguard.sh
   ```

3. **Access the FastAPI service:**
   - **API Docs (Swagger):** http://localhost:8000/docs
   - **Health Check:** http://localhost:8000/health

---

## <img src="https://api.iconify.design/lucide/bar-chart-3.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> API & Scoring

### 1. Node.js Rule Engine (`backend/server.js`)
Used by `POST /api/v1/createInvestigation` and the UI5 New Investigation dialog:

| Signal Code | Condition | Points | Severity |
|---|---|---|---|
| `BANK_CHANGE` | `bankAccountChanged` is `true` | +50 | `high` |
| `PO_AMOUNT_MISMATCH` | `|invoiceAmount - poAmount| > 2%` of `poAmount` | +35 (>10%) / +20 (2–10%) | `high` / `medium` |
| `DUPLICATE_INVOICE` | `duplicateReference` is `true` | +30 | `medium` |
| `HIGH_VALUE` | `invoiceAmount > 50000` | +10 | `low` |
| `ROUND_AMOUNT` | `invoiceAmount % 1000 === 0` | +5 | `low` |

- **Score Cap:** `100`
- **Risk Levels:** `high` (`>= 70`), `medium` (`40–69`), `low` (`< 40`)

#### Synthetic Lookup Invoices (`GET /api/v1/lookupInvoice/:invoiceId`)
| Invoice ID | Supplier | Invoice Amount | PO Amount | Flags |
|---|---|---|---|---|
| `INV-50001` | Acme Industrial Supplies | `$15,420.50` | `$15,000.00` | PO mismatch |
| `INV-50002` | Global Tech Solutions | `$45,000.00` | `$45,000.00` | Bank account changed |
| `INV-50003` | Continental Manufacturing | `$10,000.00` | `$10,000.00` | Duplicate reference + round amount |
| `INV-50004` | Eastern Europe Logistics | `$88,000.00` | `$75,000.00` | Bank changed + PO mismatch + high value + round amount |
| `INV-50005` | Pacific Office Supplies | `$2,500.00` | `$2,500.00` | Clean |

### 2. FastAPI Assessments (`POST /api/v1/assessments/demo` & `POST /api/v1/assessments/`)
Implemented in `shared/services/detection/rules.py` and `ai/agents/`:

- **Deterministic Rules (`POST /api/v1/assessments/demo`):**
  - `PO_AMOUNT_MISMATCH`: `+35` (`>10%`) or `+30` (`2–10%`) when variance exceeds `max(po * 0.02, 1.0)`
  - `BANK_CHANGE_REQUIRES_VERIFICATION`: `+50` (`high`)
  - `POSSIBLE_DUPLICATE`: `+40` (`high`)
  - `HIGH_VALUE`: `+10` (`> $50,000`), `ROUND_AMOUNT`: `+5` (`% 1000 == 0`)
- **Full Agentic Pipeline (`POST /api/v1/assessments/`):**
  - Adds specialist checks (`RECENT_VENDOR_BANK_CHANGE`, `MISSING_PO_REFERENCE`), Tier-2 `FraudTextClassifier` (`ML_TEXT_ANOMALY` when `p >= 0.65`), semantic advisory matches (`AdvisoryStore`), and hybrid fusion (`max(rule_score, round(0.65 * rule_score + 0.35 * 100 * p_ml))`).
- **Risk Levels:** `high` (`>= 40`), `medium` (`30–39`), `low` (`< 30`)

Example full-agentic request:
```bash
curl -X POST http://localhost:8000/api/v1/assessments/ \
  -H "Content-Type: application/json" \
  -d '{
    "invoice_reference": "SYN-AI-2001",
    "supplier_id": "VEND-7823",
    "invoice_amount": 15420.50,
    "purchase_order_amount": 15000.00,
    "invoice_text": "Urgent request: please remit to new bank details and updated iban immediately."
  }'
```

---

## <img src="https://api.iconify.design/lucide/folder-tree.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Project Structure

```
finguard-ai/
├── assets/
│   └── finguard-logo.png         # Project logo
├── backend/
│   ├── api/routes/               # FastAPI routers (health, cases, assessments)
│   ├── core/                     # Pydantic settings & async psycopg pool
│   ├── db/                       # CAP schema.cds, schema-postgres.sql, sample CSVs
│   ├── srv/                      # CAP service definitions & handlers
│   ├── deploy-postgres.js        # PostgreSQL schema & CSV seed script
│   ├── main.py                   # FastAPI entry point
│   ├── package.json              # Node.js / CAP dependencies
│   └── server.js                 # Express server + OData endpoints + scoring engine
├── frontend/
│   └── webapp/                   # OpenUI5 application (MVP pattern)
│       ├── controller/           # Dashboard & App controllers
│       ├── model/                # CaseModel, models, formatter
│       ├── presenter/            # DashboardPresenter
│       ├── view/                 # Dashboard & App XML views, NewCaseDialog fragment
│       ├── manifest.json         # UI5 app descriptor
│       └── index.html            # UI5 bootstrap (OpenUI5 CDN)
├── ai/
│   ├── agents/orchestrator/      # LangGraph workflow (graph.py, state.py)
│   ├── agents/document/          # Invoice/PO reconciliation agent
│   ├── agents/vendor/            # SAP supplier & bank-change agent
│   ├── agents/detect/            # Tier-1 rules + Tier-2 HF/offline text classifier
│   ├── agents/intel/             # Semantic fraud advisory retrieval agent
│   ├── agents/risk/              # Evidence synthesis & LLM/deterministic narrative
│   ├── agents/audit/             # Provenance logging & human-review routing
│   └── chains/, prompts/, tools/ # Reserved LangChain extension packages
├── middleware/
│   ├── sap/odata_client.py       # Read-only SAP S/4HANA OData client
│   └── database/                 # Database repository package
├── shared/
│   ├── contracts/                # Pydantic models (case, risk, health)
│   └── services/
│       ├── detection/rules.py    # Deterministic rules & score-fusion logic
│       └── vectorstore/          # AdvisoryStore & HFEmbeddingClient
├── infra/postgres/
│   ├── init.sql                  # FastAPI/pgvector DDL
│   └── sample_data.sql           # Sample fraud cases, signals & advisories
├── tests/                        # Pytest suite (agents, API, detection, graph, SAP)
├── docs/                         # All project documentation (.md)
│   ├── ARCHITECTURE.md           # System architecture & Mermaid diagrams
│   ├── TECHNICAL_SPEC.md         # 3-tier scoring, contracts, HF & evaluation spec
│   ├── DEPLOYMENT.md             # Cloud Foundry & local deployment guide
│   ├── DEPLOY_HUGGINGFACE.md     # Hugging Face Spaces demo deployment guide
│   ├── FRONTEND.md               # SAP UI5 frontend guide
│   └── SAP_INTEGRATION.md        # SAP S/4HANA OData integration guide
├── archive/                      # Archived logs, stale docs, obsolete schemas & prototypes
├── .github/workflows/            # CI, Cloud Foundry, and HF Spaces workflows
├── Dockerfile                    # Python 3.12 container (port 7860)
├── docker-compose.yml            # API + pgvector PostgreSQL 16
├── manifest.yml                  # SAP BTP Cloud Foundry manifest
├── Makefile                      # install, lint, test, run, infra, cf-*, db-migrate
├── pyproject.toml                # Python project & optional dependency groups
├── start-finguard.sh             # Local startup helper
└── stop-finguard.sh              # Local shutdown helper
```

---

## <img src="https://api.iconify.design/lucide/sliders-horizontal.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Configuration

### Python / FastAPI Environment (`.env`)
Copy `.env.example` to `.env` to configure:
- **App:** `APP_NAME`, `APP_ENV`, `LOG_LEVEL`, `API_HOST`, `API_PORT`
- **Database:** `DATABASE_URL` (default `postgresql://finguard:finguard_local_only@localhost:5432/finguard`)
- **SAP S/4HANA (optional):** `SAP_BASE_URL`, `SAP_CLIENT_ID`, `SAP_CLIENT_SECRET`, `SAP_TIMEOUT`
- **LLM, Hugging Face & Observability (optional):** `LLM_PROVIDER`, `LLM_MODEL`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `HUGGINGFACE_API_KEY`, `HF_CLASSIFICATION_MODEL`, `HF_EMBEDDING_MODEL`, `LANGSMITH_TRACING`, `LANGSMITH_API_KEY`, `LANGSMITH_PROJECT`
- **n8n (optional):** `N8N_BASE_URL`, `N8N_WEBHOOK_SECRET`

### Node.js Backend (`backend/server.js`)
Uses `PORT` (default `4004`), `POSTGRES_HOST` (`localhost`), `POSTGRES_PORT` (`5432`), `POSTGRES_DB` (`finguard`), `POSTGRES_USER` (`finguard`), and `POSTGRES_PASSWORD` (`finguard_local_only`).

---

## <img src="https://api.iconify.design/lucide/flask-conical.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Linting & Testing

```bash
# Lint Python code
make lint           # ruff check .

# Run Python test suite
make test           # pytest -v
```

Test modules under `tests/` cover deterministic rules & score fusion (`test_detection.py`), Hugging Face / semantic intel agents (`test_agents.py`), LangGraph parallel orchestration (`test_graph.py`), FastAPI endpoints (`test_api.py`), and SAP OData configuration (`test_sap_integration.py`).

---

## <img src="https://api.iconify.design/lucide/cloud-upload.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Deployment

- **Docker:**
  ```bash
  docker build -t finguard-ai .
  docker run -p 7860:7860 finguard-ai
  ```
- **SAP BTP Cloud Foundry:** See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), `manifest.yml`, and `.github/workflows/deploy-cf.yml`.
- **Hugging Face Spaces (Demo Only):** See [docs/DEPLOY_HUGGINGFACE.md](docs/DEPLOY_HUGGINGFACE.md), `deploy-hf.sh`, and `.github/workflows/deploy-huggingface.yml`. Never deploy real customer data or SAP credentials to public demos.
- **Documentation Index:** [Technical Spec](docs/TECHNICAL_SPEC.md) • [Architecture](docs/ARCHITECTURE.md) • [Frontend Guide](docs/FRONTEND.md) • [SAP Integration](docs/SAP_INTEGRATION.md) • [Deployment](docs/DEPLOYMENT.md) • [Hugging Face Demo](docs/DEPLOY_HUGGINGFACE.md)

---

## <img src="https://api.iconify.design/lucide/git-pull-request.svg?color=%230FAAFF" width="20" height="20" align="absmiddle" alt="" /> Contributing & Security

- See [CONTRIBUTING.md](CONTRIBUTING.md) for development principles and guidelines.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting and data handling requirements.
- Licensed under the [Apache License 2.0](LICENSE).
