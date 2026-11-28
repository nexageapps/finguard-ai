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

### Complete Application (Frontend + Backend + Database)

**Prerequisites:** Docker, Python 3.12+

```bash
# 1. Clone and setup
git clone <your-repo>
cd finguard-ai
cp .env.example .env

# 2. Start PostgreSQL database
docker compose up -d db

# Wait for database to be ready (15 seconds)
sleep 15

# 3. Load sample invoice data
cat infra/postgres/sample_data.sql | docker compose exec -T db psql -U finguard -d finguard

# 4. Start FastAPI backend
source .venv/bin/activate  # or create: python -m venv .venv
pip install -e ".[dev,agents,db]"
uvicorn backend.main:app --host 0.0.0.0 --port 8000 &

# 5. Start SAP UI5 frontend
cd frontend/webapp
python3 -m http.server 3000 &
cd ../..

# 6. Open application
open http://localhost:3000  # UI
open http://localhost:8000/docs  # API Docs
```

### Quick Start (All-in-One Script)

```bash
#!/bin/bash
# start-finguard.sh

echo "Starting FinGuard AI..."

# Start database
docker compose up -d db
sleep 15

# Load sample data
cat infra/postgres/sample_data.sql | docker compose exec -T db psql -U finguard -d finguard

# Start backend
source .venv/bin/activate 2>/dev/null || python -m venv .venv && source .venv/bin/activate
pip install -q -e ".[dev,agents,db]"
nohup uvicorn backend.main:app --host 0.0.0.0 --port 8000 > backend.log 2>&1 &
echo "Backend PID: $!"

# Start frontend
cd frontend/webapp
nohup python3 -m http.server 3000 > ../../frontend.log 2>&1 &
echo "Frontend PID: $!"
cd ../..

echo ""
echo "✅ FinGuard AI is running!"
echo "🎨 UI:       http://localhost:3000"
echo "🔧 API:      http://localhost:8000"
echo "📚 API Docs: http://localhost:8000/docs"
echo ""
echo "Stop with: docker compose down && pkill -f 'uvicorn backend.main' && pkill -f 'python3 -m http.server'"
```

Make executable and run:
```bash
chmod +x start-finguard.sh
./start-finguard.sh
```

### Stop Application

```bash
# Stop all services
docker compose down

# Kill backend
pkill -f 'uvicorn backend.main'

# Kill frontend
pkill -f 'python3 -m http.server'
```

### Individual Components

#### Backend Only

```bash
source .venv/bin/activate
uvicorn backend.main:app --reload --port 8000
```

#### Frontend Only

```bash
cd frontend/webapp
python3 -m http.server 3000
```

#### Database Only

```bash
docker compose up -d db
```

### Access Points

| Service | URL | Description |
|---------|-----|-------------|
| **SAP UI5 Frontend** | http://localhost:3000 | Fiori application |
| **Backend API** | http://localhost:8000 | REST API |
| **API Documentation** | http://localhost:8000/docs | Interactive Swagger UI |
| **Health Check** | http://localhost:8000/health | API status |
| **PostgreSQL** | localhost:5432 | Database (user: finguard, db: finguard) |

### Verify Installation

```bash
# Check backend
curl http://localhost:8000/health
# Expected: {"status":"ok","service":"finguard-api"}

# Check database
docker compose exec db psql -U finguard -d finguard -c "SELECT COUNT(*) FROM fraud_cases;"
# Expected: count = 5

# Check frontend (in browser)
open http://localhost:3000
# Should see FinGuard AI dashboard
```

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

## 🧪 Demo Workflow

Once the application is running, try this workflow:

1. **Open Dashboard** → http://localhost:3000
   - View KPI tiles showing case statistics
   - See list of sample fraud cases
   - Notice risk levels (High/Medium/Low) with color coding

2. **Create New Assessment**
   - Click "New Assessment" button
   - Fill in invoice details:
     ```
     Invoice ID: INV-TEST-12345
     Supplier ID: SUP-1000456
     Invoice Amount: 15000
     PO Amount: 10000
     Bank Account Changed: ✓ (checked)
     Duplicate Reference: ☐ (unchecked)
     ```
   - Click "Run Assessment"

3. **Review Results**
   - Risk Score: 80% (High Risk)
   - Fraud Signals:
     * BANK_CHANGE_REQUIRES_VERIFICATION (High severity)
     * PO_AMOUNT_MISMATCH (Medium severity)
   - Recommendation: "Route for human investigation before payment processing"

4. **Test Other Scenarios**
   - Low Risk: Invoice = PO, no flags → 0% risk
   - Medium Risk: Small variance + duplicate → 40% risk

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
- [SAP Integration](docs/SAP_INTEGRATION.md) - SAP S/4HANA setup guide
- [Deployment](docs/DEPLOYMENT.md) - Cloud Foundry deployment
- [Hugging Face Deploy](DEPLOY_HUGGINGFACE.md) - Demo deployment to HF Spaces
- [Frontend](frontend/README.md) - SAP UI5 frontend documentation
- [Structure](STRUCTURE.md) - Project organization

## 🛠️ Development Commands

```bash
# Start all services
./start-finguard.sh

# Stop all services
./stop-finguard.sh

# Backend only
make run          # or: uvicorn backend.main:app --port 8000

# Database only
docker compose up -d db

# Frontend only
cd frontend/webapp && python3 -m http.server 3000

# Run tests
make test
make lint

# View logs
tail -f backend.log      # Backend logs
tail -f frontend.log     # Frontend logs
docker compose logs -f   # Database logs

# Database queries
docker compose exec db psql -U finguard -d finguard
```

## 🐛 Troubleshooting

### Backend not responding

```bash
# Check if running
curl http://localhost:8000/health

# View logs
tail -f backend.log

# Restart
pkill -f uvicorn
uvicorn backend.main:app --port 8000
```

### Frontend not loading

```bash
# Check if server is running
curl http://localhost:3000

# Check process
ps aux | grep "http.server 3000"

# Restart
cd frontend/webapp && python3 -m http.server 3000
```

### Database connection failed

```bash
# Check database status
docker compose ps

# Restart database
docker compose down
docker compose up -d db

# Check logs
docker compose logs db
```

### CORS errors in browser

Ensure backend CORS is configured for `http://localhost:3000` in `backend/main.py`.

### Port already in use

```bash
# Find process using port
lsof -i :8000  # Backend
lsof -i :3000  # Frontend
lsof -i :5432  # Database

# Kill process
kill -9 <PID>
```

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
