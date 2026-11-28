# FinGuard AI Architecture

## Overview

FinGuard AI is an intelligence-driven fraud investigation platform specifically designed for SAP S/4HANA environments. It uses AI agents built with LangChain and LangGraph to analyze invoices, detect fraud patterns, and provide explainable risk assessments.

## High-Level Architecture

```mermaid
flowchart TB
    SAP["SAP S/4HANA (Supplier Master, Invoices, Purchase Orders)"]
    MW["Middleware Layer - SAP OData Client (middleware/sap/odata_client.py)"]
    UI["SAP UI5 Frontend (frontend/webapp - OpenUI5 MVP)"]
    CAP["Node.js / Express + SAP CAP (backend/server.js - Port 4004)"]
    API["Python FastAPI Backend (backend/main.py - Port 8000)"]
    RULES["Shared Deterministic Rules & Contracts (shared/services/detection/rules.py)"]
    ORCH["LangGraph Orchestrator (ai/agents/orchestrator/graph.py)"]
    DOC["Document Agent"]
    VEND["Vendor Agent"]
    DET["Detect Agent"]
    INT["Intel Agent"]
    RISK["Risk Agent"]
    AUD["Audit Agent"]
    DB["PostgreSQL 16 + pgvector (infra/postgres & backend/db)"]

    UI -->|"Port 4004 (UI + OData API)"| CAP
    UI -->|"Port 8000 (REST API)"| API
    SAP -->|"OData APIs (OAuth2 Read-only)"| MW
    MW --> API
    API --> RULES
    API --> ORCH
    ORCH --> DOC
    DOC --> VEND
    DOC --> DET
    DOC --> INT
    VEND --> RISK
    DET --> RISK
    INT --> RISK
    RISK --> AUD
    CAP --> DB
    API --> DB
    AUD --> DB
```

## Component Responsibilities

### 1. Frontend (SAP UI5 / OpenUI5)

**Location:** `frontend/webapp/`

**Technology:** SAP UI5 (OpenUI5), Fiori design principles

**Responsibilities:**
- Invoice lookup and case creation interface (`NewCaseDialog.fragment.xml`)
- Dashboard KPIs and case table (`Dashboard.view.xml`, `DashboardPresenter.js`)
- Case management integration with `/api/v1/Cases`, `/api/v1/createInvestigation`, and `/api/v1/runAssessment`

### 2. Backend (FastAPI)

**Location:** `backend/`

**Technology:** Python 3.12, FastAPI, Pydantic

**Key Modules:**

#### `backend/core/`
- `config.py` - Environment-based configuration management
- `database.py` - PostgreSQL connection pooling
- `security.py` - Authentication & authorization (future)

#### `backend/api/routes/`
- `health.py` - Health check endpoint
- `cases.py` - Case creation and retrieval
- `assessments.py` - Risk assessment endpoints

**Responsibilities:**
- RESTful API for frontend consumption
- Request validation using Pydantic models
- Async request handling
- CORS and middleware configuration
- Orchestrates AI agent workflows

### 3. Middleware Layer

**Location:** `middleware/`

**Technology:** httpx (HTTP client), psycopg (PostgreSQL)

#### `middleware/sap/`
- `odata_client.py` - SAP S/4HANA OData client
  - OAuth2 authentication
  - Supplier, invoice, PO retrieval
  - Error handling and retries
  - Rate limiting

#### `middleware/database/`
- `repositories/` - Data access layer for PostgreSQL
- Database operations abstraction

**Responsibilities:**
- Translate between SAP OData and internal models
- Handle SAP authentication and token refresh
- Database CRUD operations
- Connection pooling and transaction management

### 4. AI Agent Layer

**Location:** `ai/`

**Technology:** LangChain, LangGraph, Claude (Anthropic)

#### `ai/agents/orchestrator/`
LangGraph workflow that coordinates all specialist agents:

```mermaid
flowchart LR
    DOC["Document Agent"] --> VEND["Vendor Agent"]
    DOC --> DET["Detect Agent"]
    DOC --> INT["Intel Agent"]
    VEND --> RISK["Risk Agent"]
    DET --> RISK
    INT --> RISK
    RISK --> AUD["Audit Agent"]
    AUD --> DONE["END"]
```

**Workflow:**
1. **Document Agent** - Extracts invoice fields, compares with PO
2. **Vendor Agent** (parallel) - Verifies supplier, checks bank changes
3. **Detect Agent** (parallel) - Runs fraud rules and ML models
4. **Intel Agent** (parallel) - Searches vector DB for similar patterns
5. **Risk Agent** - Synthesizes findings into explainable risk score
6. **Audit Agent** - Records investigation timeline and evidence

#### Specialist Agents:

**Document Agent** (`ai/agents/document/agent.py`)
- Invoice-to-PO variance reconciliation
- Missing PO detection on high-value invoices

**Vendor Agent** (`ai/agents/vendor/agent.py`)
- Supplier master retrieval via `SAPClient` (when `SAP_BASE_URL` is configured)
- Bank-change window verification (`<= 30` days)

**Detect Agent** (`ai/agents/detect/agent.py`, `classifier.py`)
- Tier-1 deterministic fraud rules (`evaluate_rule_signals`)
- Tier-2 Hugging Face Inference API / `transformers` / offline logistic text scoring (`FraudTextClassifier`)
- Rule-floor hybrid score fusion (`blend_risk_scores`)

**Intel Agent** (`ai/agents/intel/agent.py`, `shared/services/vectorstore/advisories.py`)
- Semantic advisory search via `HFEmbeddingClient` + `AdvisoryStore`
- Correlation against CERT NZ, Scamwatch AU, and FBI IC3 fraud patterns

**Risk Agent** (`ai/agents/risk/agent.py`)
- Computes final score and risk level deterministically
- Synthesizes evidence via `ChatAnthropic` structured output (when `ANTHROPIC_API_KEY` is configured) or deterministic narrative fallback

**Audit Agent** (`ai/agents/audit/agent.py`)
- Records timestamped `AuditEvent` provenance
- Routes `medium`/`high` risk cases to `human_review`

#### `ai/chains/`, `ai/tools/`, `ai/prompts/`
Reserved scaffolds for reusable LangChain chains, standalone tools, and prompt templates as agent complexity grows.

### 5. Shared Layer

**Location:** `shared/`

#### `shared/contracts/`
Pydantic models shared across layers:
- `risk.py` - `DemoAssessmentRequest`, `InvestigationRequest`, `RiskSignal`, `MLSignalScore`, `IntelMatch`, `AuditEvent`, `RiskAssessment`
- `case.py` - Fraud case models (`FraudCase`, `FraudSignal`, `CreateCaseRequest`)
- `health.py` - Health check model (`HealthResponse`)

#### `shared/services/`
Reusable business logic:
- `detection/rules.py` - Deterministic fraud rules (`evaluate_rule_signals`, `blend_risk_scores`, `assess_demo_invoice`)
- `vectorstore/advisories.py` - Semantic advisory retrieval (`HFEmbeddingClient`, `AdvisoryStore`)

#### `shared/utils/`
Helper functions:
- `logger.py` - Structured logging
- `validators.py` - Data validation utilities

### 6. Data Layer (PostgreSQL + pgvector)

**Location:** `infra/postgres/`

**Schema:** See `init.sql`

**Tables:**
- `fraud_cases` - Investigation cases
- `fraud_signals` - Detection findings
- `intelligence_sources` - External fraud intelligence
- Vector embeddings for similarity search

**Extensions:**
- `pgvector` - Vector similarity search

## Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | SAP UI5 (future) | Fiori-compliant UI |
| Backend | FastAPI + Pydantic | Typed REST API |
| Middleware | httpx, psycopg | SAP & DB integration |
| AI Orchestration | LangGraph | Agent workflow management |
| AI Processing | LangChain | Document processing, tools |
| LLM | Claude 3.5 Sonnet | Reasoning and analysis |
| Database | PostgreSQL 16 | Relational data |
| Vector Search | pgvector | Semantic similarity |
| Deployment | Cloud Foundry / HF | SAP BTP or demo |
| CI/CD | GitHub Actions | Automated testing & deployment |

## Data Flow: Invoice Assessment

```mermaid
sequenceDiagram
    participant Client as UI / API Client
    participant FastAPI as FastAPI (/api/v1/assessments/)
    participant Doc as Document Agent
    participant Parallel as Vendor, Detect & Intel Agents
    participant Risk as Risk & Audit Agents

    Client->>FastAPI: POST InvestigationRequest
    FastAPI->>Doc: invoke investigation_graph
    Doc->>Parallel: Reconciled fields & signals
    Note over Parallel: Vendor (SAP OData), Detect (Rules + HF Text ML), Intel (Advisory Embeddings)
    Parallel->>Risk: RuleScore, MLSignalScore, Signals, IntelMatches
    Risk->>Client: RiskAssessment (score, reasoning, audit_trail, decision_boundary)
```

## Security Architecture

### Authentication & Authorization
- API key authentication for backend API
- OAuth2 for SAP S/4HANA integration
- Role-based access control (RBAC) for reviewers

### Data Protection
- TLS 1.2+ for all network communications
- Secrets stored in environment variables or SAP BTP secrets
- PII handling follows GDPR guidelines
- Audit logging for all actions

### SAP Integration Security
- Read-only technical user
- Minimum required authorizations
- Token refresh and expiry handling
- Rate limiting to prevent abuse

## Deployment Architecture

### Cloud Foundry (Production)
```
SAP BTP Cloud Foundry
├── finguard-ai (app)
│   ├── Instances: 2+
│   ├── Memory: 1GB per instance
│   └── Buildpack: python_buildpack
├── finguard-postgres (service)
│   └── Plan: PostgreSQL with pgvector
└── Destination: S4HANA_ODATA
    └── OAuth2 to SAP S/4HANA
```

### Hugging Face Spaces (Demo Only)
```
Hugging Face Space
├── SDK: Docker
├── Hardware: CPU Basic
├── Environment: Synthetic data only
└── No SAP credentials
```

## Observability

### Logging
- Structured JSON logs
- Log levels: DEBUG, INFO, WARNING, ERROR
- Request/response logging
- SAP API call logging
- Agent execution tracing

### Monitoring
- LangSmith for LLM traces (optional)
- Cloud Foundry application metrics
- PostgreSQL query performance
- API endpoint latency

### Alerts
- Failed SAP authentication
- High error rates
- Database connection failures
- Anomalous agent behavior

## Performance Considerations

### Scalability
- Horizontal scaling via Cloud Foundry instances
- Database connection pooling
- Async request handling
- Parallel agent execution where possible

### Optimization
- Cache frequently accessed SAP data
- Batch vector similarity searches
- Lazy loading of large documents
- Rate limiting on expensive operations

### Latency Targets
- API response: < 500ms (without agents)
- Full investigation: < 30s (with all agents)
- SAP OData calls: < 2s each
- Vector search: < 100ms

## Future Enhancements

1. **SAP UI5 Frontend** - Replace placeholder with Fiori app
2. **Real-time Updates** - WebSocket for live agent progress
3. **ML Models** - Train custom fraud detection models
4. **Multi-tenancy** - Support multiple SAP tenants
5. **Workflow Integration** - n8n for approval workflows
6. **Advanced Analytics** - Dashboard with fraud trends
7. **Multi-language** - Support for invoices in multiple languages
8. **Blockchain** - Immutable audit trail option

## Development Workflow

```bash
# Local development
make install      # Install dependencies
make run          # Start FastAPI server
make lint         # Run ruff linter
make test         # Run pytest

# Docker
make infra        # docker compose up --build

# Cloud Foundry
make cf-deploy    # Deploy to CF
make cf-logs      # View logs
```

## References

- [Technical Specification](TECHNICAL_SPEC.md)
- [SAP Integration Guide](SAP_INTEGRATION.md)
- [Deployment Guide](DEPLOYMENT.md)
- [Hugging Face Demo Guide](DEPLOY_HUGGINGFACE.md)
- [Frontend Guide](FRONTEND.md)
- [LangGraph Documentation](https://langchain-ai.github.io/langgraph/)
- [SAP API Business Hub](https://api.sap.com/)
