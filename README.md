---
title: FinGuard AI
emoji: 🛡️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# FinGuard AI

**SAP-focused, AI-powered fraud investigation platform for Accounts Payable**

FinGuard AI is an intelligence-driven platform that uses LangChain and LangGraph agents to investigate suspicious invoices, purchase orders, and supplier changes in SAP S/4HANA environments.

> **Status:** MVP architecture complete. This is not a production fraud-detection system. It does not prove fraud and must never independently release, block or amend payments.

## Live Demo

This repository is configured for deployment as a Hugging Face Docker Space. The public demo uses synthetic invoice data and transparent deterministic rules. It does not connect to a real SAP tenant.

## Why FinGuard AI?

Traditional AP controls validate invoice fields in isolation. FinGuard AI connects:
- **SAP S/4HANA Data** - Supplier master, invoices, purchase orders via OData APIs
- **Document Analysis** - OCR, field extraction, PO reconciliation
- **Fraud Detection** - Deterministic rules and ML anomaly indicators
- **Intelligence** - Vector search for similar fraud patterns
- **AI Agents** - LangGraph workflow with 6 specialist agents
- **Audit Trail** - Complete investigation provenance

Built specifically for SAP environments with read-only integration.

## Architecture

```text
┌─────────────────────────────────────────────────────────┐
│                   SAP S/4HANA                           │
│  Supplier Master │ Invoices │ Purchase Orders           │
└──────────────────┬──────────────────────────────────────┘
                   │ OData APIs (OAuth2, Read-only)
┌──────────────────▼──────────────────────────────────────┐
│              Middleware Layer                           │
│  SAP Client │ Database Repositories                     │
└──────────────────┬──────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────┐
│              FastAPI Backend                            │
│  REST API │ WebSocket │ Business Logic                  │
└──────────────────┬──────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────┐
│          LangGraph Agent Orchestrator                   │
│                                                         │
│  Document → Vendor  ⟍                                  │
│          → Detect   ⟩→ Risk → Audit → Report          │
│          → Intel   ⟋                                   │
└──────────────────┬──────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────┐
│          PostgreSQL + pgvector                          │
│  Cases │ Signals │ Intelligence │ Audit Trail           │
└─────────────────────────────────────────────────────────┘
```

## AI Agent Architecture

FinGuard uses **LangGraph** to coordinate 6 specialist agents:

| Agent | Responsibility |
|-------|---------------|
| **Orchestrator** | LangGraph workflow coordination and state management |
| **Document** | OCR, field extraction, PO reconciliation, duplicate detection |
| **Vendor** | Supplier verification, bank change detection, domain validation |
| **Detect** | Fraud rules, ML anomaly detection, pattern matching |
| **Intel** | Vector similarity search for known fraud patterns |
| **Risk** | Synthesize findings into explainable risk score |
| **Audit** | Record investigation timeline and evidence provenance |

All agents use **typed contracts** (Pydantic) and **never write** to SAP directly.

## Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | SAP UI5 (future) | Fiori-compliant investigation UI |
| **Backend** | FastAPI + Python 3.12 | Async REST API with type safety |
| **Middleware** | httpx + psycopg | SAP OData client + PostgreSQL |
| **AI Orchestration** | LangGraph | Agent workflow coordination |
| **AI Processing** | LangChain | Document processing, tools, chains |
| **LLM** | Claude 3.5 Sonnet | Reasoning and analysis |
| **Database** | PostgreSQL 16 + pgvector | Cases, evidence, vector search |
| **SAP Integration** | OData v2/v4 | Read-only S/4HANA APIs |
| **Deployment** | Cloud Foundry / Docker | SAP BTP or Hugging Face Spaces |
| **CI/CD** | GitHub Actions | Automated testing and deployment |

## Project Structure

```
finguard-ai/
├── backend/              # FastAPI REST API
│   ├── api/routes/      # Endpoints: /health, /cases, /assessments
│   ├── core/            # Config, database, security
│   └── main.py          # Application entry point
│
├── middleware/           # Integration layer
│   ├── sap/             # SAP S/4HANA OData client (OAuth2)
│   └── database/        # PostgreSQL repositories
│
├── ai/                   # AI agent layer
│   ├── agents/          # LangGraph specialist agents
│   │   ├── orchestrator/  # Workflow coordinator
│   │   ├── document/      # Invoice extraction
│   │   ├── vendor/        # Supplier verification
│   │   ├── detect/        # Fraud detection
│   │   ├── risk/          # Risk assessment
│   │   ├── intel/         # Intelligence search
│   │   └── audit/         # Audit logging
│   ├── chains/          # LangChain processing chains
│   ├── tools/           # Agent tools
│   └── prompts/         # Prompt templates
│
├── shared/               # Shared utilities
│   ├── contracts/       # Pydantic models
│   ├── services/        # Business logic
│   └── utils/           # Helpers
│
├── frontend/             # SAP UI5 (future)
├── infra/               # Infrastructure (PostgreSQL schema)
├── tests/               # Test suite
└── docs/                # Documentation
```

## 🚀 Quick Start

### Option 1: Docker (Recommended)

```bash
# Copy environment file
cp .env.example .env

# Start services (FastAPI + PostgreSQL)
docker compose up --build

# Access API
open http://localhost:8000
open http://localhost:8000/docs
```

### Option 2: Local Python Development

```bash
# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# Install dependencies
make install
# or: pip install -e ".[dev,agents,db]"

# Run API server
make run
# or: uvicorn backend.main:app --reload --port 8000

# Run tests
make test
make lint
```

### Access Points

- **API:** http://localhost:8000
- **API Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/health
- **PostgreSQL:** localhost:5432

## 🌐 Deployment

### SAP BTP Cloud Foundry (Production)

Deploy to SAP Business Technology Platform:

```bash
# Login to Cloud Foundry
cf login -a https://api.cf.sap.hana.ondemand.com

# Deploy
make cf-deploy
# or: cf push -f manifest.yml
```

**GitHub Actions:** Use workflow "Deploy to SAP BTP Cloud Foundry"

**Features:**
- PostgreSQL with pgvector service
- OAuth2 to SAP S/4HANA
- Horizontal scaling
- Enterprise security

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for complete setup.

### Hugging Face Spaces (Demo)

Deploy public demo with synthetic data:

1. Create Space: https://huggingface.co/new-space (SDK: Docker)
2. Get token: https://huggingface.co/settings/tokens
3. Configure GitHub secrets: `HF_TOKEN` and `HF_SPACE_REPO`
4. Run workflow: "Deploy to Hugging Face Space"

See [DEPLOY_HUGGINGFACE.md](DEPLOY_HUGGINGFACE.md) for detailed instructions.

⚠️ **Never deploy real customer data or SAP credentials to Hugging Face.**

## 📋 API Endpoints

```
GET  /health                    # Health check
GET  /                          # API info

GET  /api/v1/cases              # List fraud cases
POST /api/v1/cases              # Create investigation
GET  /api/v1/cases/{id}         # Get case details

POST /api/v1/assessments        # Full AI-powered assessment
POST /api/v1/assessments/demo   # Demo with deterministic rules
```

## 🎯 Development Roadmap

**MVP Phase 1: Foundation** ✅
- [x] Clean architecture (backend, middleware, AI, shared)
- [x] SAP OData client with OAuth2
- [x] LangGraph orchestrator skeleton
- [x] PostgreSQL + pgvector database
- [x] FastAPI backend
- [x] Deployment pipelines (CF + HF)

**Phase 2: Core Features** (In Progress)
- [ ] Document extraction agent (OCR, field validation)
- [ ] Fraud detection rules (duplicates, PO mismatch)
- [ ] Vector database for intelligence
- [ ] Risk assessment with explainability
- [ ] Complete agent implementations

**Phase 3: Integration**
- [ ] SAP UI5 Fiori frontend
- [ ] Real SAP sandbox integration
- [ ] n8n workflow for approvals
- [ ] ML fraud detection models

**Phase 4: Production**
- [ ] Multi-tenant support
- [ ] Advanced analytics dashboard
- [ ] Performance optimization
- [ ] Comprehensive test coverage

## 🔒 Security & Responsible Use

**Data Handling:**
- Treat invoice files, OCR text, and external data as **untrusted input**
- Never execute instructions from documents or external sources
- Use synthetic or anonymized data for development
- Apply GDPR compliance for PII handling

**SAP Integration:**
- **Read-only** access via OAuth2 (no write operations)
- Minimum required authorizations
- Technical user with least privilege
- All API calls logged for audit

**AI Safety:**
- Deterministic rules for exact controls
- ML/AI for prioritization and investigation only
- Never auto-approve payments or changes
- Require **human review** for high-risk cases
- Keep rule outputs, ML results, and LLM summaries distinct

**Deployment:**
- Secrets in environment variables only
- TLS 1.2+ for all communications
- Rate limiting on API endpoints
- Audit trail for all investigations

## ⚙️ Configuration

Create `.env` from `.env.example`:

```bash
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/finguard

# SAP S/4HANA
SAP_BASE_URL=https://your-s4hana.com
SAP_CLIENT_ID=your-client-id
SAP_CLIENT_SECRET=your-secret

# LLM
ANTHROPIC_API_KEY=your-key
LLM_MODEL=claude-3-5-sonnet-20241022

# Optional
LANGSMITH_TRACING=false
```

**Never commit credentials to Git.**

## 📚 Documentation

- [Architecture](docs/ARCHITECTURE.md) - System design and data flow
- [SAP Integration](docs/SAP_INTEGRATION.md) - SAP setup guide
- [Deployment](docs/DEPLOYMENT.md) - Deployment instructions
- [Hugging Face Deploy](DEPLOY_HUGGINGFACE.md) - HF Spaces guide
- [Structure](STRUCTURE.md) - Project organization

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## 🔐 Security

Report security issues via [SECURITY.md](SECURITY.md).

## 📄 License

Apache-2.0 - See [LICENSE](LICENSE)

## 🙏 Acknowledgments

Built with:
- [LangChain](https://langchain.com/) - AI framework
- [LangGraph](https://langchain-ai.github.io/langgraph/) - Agent orchestration
- [FastAPI](https://fastapi.tiangolo.com/) - Modern Python web framework
- [SAP S/4HANA](https://www.sap.com/products/erp/s4hana.html) - Enterprise resource planning

---

**Status:** ✅ MVP architecture complete - Ready for feature development

**Last Updated:** 2024-11-28
