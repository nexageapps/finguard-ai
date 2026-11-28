# FinGuard AI - Clean Project Structure

## 📁 Directory Organization

```
finguard-ai/
│
├── backend/                    # FastAPI REST API Server
│   ├── api/
│   │   └── routes/            # API endpoints: /health, /cases, /assessments
│   ├── core/                  # Core: config, database, security
│   └── main.py                # FastAPI app entry point
│
├── middleware/                 # Integration Layer
│   ├── sap/                   # SAP S/4HANA OData client
│   │   └── odata_client.py    # OAuth2, supplier/invoice/PO APIs
│   └── database/              # PostgreSQL repositories
│
├── ai/                         # AI Agent Layer (LangChain + LangGraph)
│   ├── agents/                # Specialist agents
│   │   ├── orchestrator/      # LangGraph workflow coordinator
│   │   ├── document/          # Invoice extraction agent
│   │   ├── vendor/            # Supplier verification agent
│   │   ├── detect/            # Fraud detection agent
│   │   ├── risk/              # Risk assessment agent
│   │   ├── intel/             # Intelligence search agent
│   │   └── audit/             # Audit logging agent
│   ├── chains/                # LangChain processing chains
│   ├── tools/                 # LangChain tools for agents
│   └── prompts/               # Prompt templates
│
├── shared/                     # Shared Utilities
│   ├── contracts/             # Pydantic models (invoice, risk, case)
│   ├── services/              # Reusable services (detection rules)
│   └── utils/                 # Helpers (logging, validators)
│
├── frontend/                   # SAP UI5 (Future)
│   └── webapp/                # Fiori application
│
├── infra/                      # Infrastructure
│   └── postgres/              # Database schema & migrations
│
├── tests/                      # Test Suite
│   ├── unit/                  # Unit tests
│   ├── integration/           # Integration tests
│   └── e2e/                   # End-to-end tests
│
├── docs/                       # Documentation
│   ├── ARCHITECTURE.md        # System architecture
│   ├── DEPLOYMENT.md          # Deployment guide
│   └── SAP_INTEGRATION.md     # SAP setup guide
│
├── .github/workflows/          # CI/CD Pipelines
│   ├── ci.yml                 # Lint & test
│   ├── deploy-cf.yml          # Deploy to Cloud Foundry
│   └── deploy-huggingface.yml # Deploy demo to HF Spaces
│
├── docker-compose.yml          # Local development
├── Dockerfile                  # Container image
├── manifest.yml                # Cloud Foundry deployment
├── pyproject.toml              # Python dependencies
├── Makefile                    # Dev commands
└── README.md                   # Project overview
```

## 🏗️ Layer Responsibilities

### Backend (FastAPI)
- RESTful API endpoints
- Request validation
- Business logic orchestration
- WebSocket for real-time updates (future)

### Middleware
- **SAP Integration**: OData client for read-only AP data
- **Database**: PostgreSQL repositories and connection management
- Data transformation between external and internal models

### AI Layer
- **Orchestrator**: LangGraph workflow coordination
- **Agents**: Specialist agents for document, vendor, detection, risk, intel, audit
- **Chains**: Reusable LangChain processing pipelines
- **Tools**: Functions agents can invoke (SAP queries, vector search)
- **Prompts**: Structured prompts for consistent LLM interactions

### Shared
- **Contracts**: Pydantic schemas used across all layers
- **Services**: Business logic (fraud rules, vector operations)
- **Utils**: Logging, validation, helpers

## 🔄 Data Flow Example

```
Invoice Upload
     ↓
Backend API (/api/v1/assessments)
     ↓
Middleware/SAP (retrieve supplier, PO data)
     ↓
AI/Orchestrator (LangGraph workflow)
     ↓
┌────────────────────────────┐
│ Document Agent             │
│ ↓                          │
│ Vendor Agent (parallel)    │
│ Detect Agent (parallel)    │
│ Intel Agent  (parallel)    │
│ ↓                          │
│ Risk Agent (synthesize)    │
│ ↓                          │
│ Audit Agent (log)          │
└────────────────────────────┘
     ↓
PostgreSQL (save case + signals)
     ↓
Return RiskAssessment to API
     ↓
Frontend displays evidence
```

## 🛠️ Technology Stack

| Component | Technology |
|-----------|-----------|
| Frontend | SAP UI5 (OpenUI5) - Future |
| Backend | FastAPI, Python 3.12, Pydantic |
| Middleware | httpx (SAP), psycopg (PostgreSQL) |
| AI Orchestration | LangGraph |
| AI Processing | LangChain, Claude 3.5 Sonnet |
| Database | PostgreSQL 16 + pgvector |
| Deployment | SAP BTP Cloud Foundry, Hugging Face Spaces |
| CI/CD | GitHub Actions |

## 🚀 Quick Start

```bash
# 1. Setup
cp .env.example .env
# Edit .env with your configuration

# 2. Install dependencies
make install

# 3. Run locally
make run          # FastAPI at http://localhost:8000

# Or with Docker
make infra        # docker compose up --build

# 4. Test
make lint
make test

# 5. Deploy
make cf-deploy    # Deploy to Cloud Foundry
```

## 📋 Key Files

| File | Purpose |
|------|---------|
| `backend/main.py` | FastAPI application |
| `backend/core/config.py` | Configuration management |
| `middleware/sap/odata_client.py` | SAP OData client |
| `ai/agents/orchestrator/graph.py` | LangGraph workflow |
| `shared/contracts/risk.py` | Risk assessment models |
| `infra/postgres/init.sql` | Database schema |
| `docs/ARCHITECTURE.md` | Detailed architecture |

## 🔐 Security Notes

✅ SAP credentials in environment variables only
✅ Read-only SAP access with OAuth2
✅ No PII or credentials in Git
✅ Audit logging for all investigations
✅ TLS 1.2+ for all communications

## 📚 Documentation

- **Architecture**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **SAP Integration**: [docs/SAP_INTEGRATION.md](docs/SAP_INTEGRATION.md)
- **Deployment**: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

## 🧪 Testing

```bash
# Unit tests
pytest tests/unit/

# Integration tests (requires SAP sandbox)
pytest tests/integration/ --run-integration

# All tests
make test
```

## 📦 Dependencies

Install groups:
- `dev` - Development tools (pytest, ruff)
- `agents` - LangChain, LangGraph, Anthropic
- `db` - PostgreSQL, pgvector
- `ui` - Gradio (optional demo UI)
- `ml` - scikit-learn, pandas (optional)

```bash
pip install -e ".[dev,agents,db]"
```

## 🎯 Development Workflow

1. **Create feature branch**: `git checkout -b feature/my-feature`
2. **Develop**: Edit code in appropriate layer
3. **Test**: `make lint && make test`
4. **Commit**: Follow conventional commits
5. **Push**: GitHub Actions runs CI
6. **Deploy**: Merge to main triggers CD (optional)

## 🏢 Deployment Options

### Cloud Foundry (Production)
- Target: SAP BTP
- Database: PostgreSQL service with pgvector
- Integration: SAP S/4HANA via OAuth2

### Hugging Face Spaces (Demo)
- Target: HF Spaces (Docker)
- Purpose: Public demonstration only
- Data: Synthetic data only, no SAP credentials

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md)

## 📄 License

Apache-2.0. See [LICENSE](LICENSE).
