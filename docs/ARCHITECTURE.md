# FinGuard AI Architecture

## Overview

FinGuard AI is an intelligence-driven fraud investigation platform specifically designed for SAP S/4HANA environments. It uses AI agents built with LangChain and LangGraph to analyze invoices, detect fraud patterns, and provide explainable risk assessments.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     SAP S/4HANA                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   Supplier   │  │   Invoice    │  │      PO      │     │
│  │    Master    │  │   Document   │  │   Document   │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└──────────────────────┬──────────────────────────────────────┘
                       │ OData APIs (OAuth2, Read-only)
┌──────────────────────▼──────────────────────────────────────┐
│                   MIDDLEWARE LAYER                          │
│  ┌────────────────────────────────────────────────────────┐ │
│  │   SAP OData Client (middleware/sap/)                   │ │
│  │   - Authentication & token management                  │ │
│  │   - Request/response mapping                           │ │
│  │   - Error handling & retries                           │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│                    BACKEND (FastAPI)                        │
│  ┌────────────────────────────────────────────────────────┐ │
│  │   REST API (backend/api/)                              │ │
│  │   - /api/v1/cases      - Case management               │ │
│  │   - /api/v1/assessments - Risk assessment              │ │
│  │   - /health            - Health check                  │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│                   AI AGENT LAYER                            │
│  ┌────────────────────────────────────────────────────────┐ │
│  │   LangGraph Orchestrator (ai/agents/orchestrator/)     │ │
│  │                                                        │ │
│  │   ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │ │
│  │   │  Document    │  │   Vendor     │  │   Detect   │ │ │
│  │   │    Agent     │  │    Agent     │  │    Agent   │ │ │
│  │   └──────────────┘  └──────────────┘  └────────────┘ │ │
│  │                                                        │ │
│  │   ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │ │
│  │   │    Intel     │  │     Risk     │  │   Audit    │ │ │
│  │   │    Agent     │  │     Agent    │  │   Agent    │ │ │
│  │   └──────────────┘  └──────────────┘  └────────────┘ │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │   LangChain Tools (ai/tools/)                          │ │
│  │   - SAP data retrieval                                 │ │
│  │   - Vector similarity search                           │ │
│  │   - Risk calculations                                  │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│              DATA LAYER (PostgreSQL + pgvector)             │
│  ┌─────────────────────┐  ┌─────────────────────────────┐  │
│  │   Fraud Cases       │  │   Intelligence Sources      │  │
│  │   - Case state      │  │   - Publisher info          │  │
│  │   - Risk level      │  │   - Retrieved articles      │  │
│  │   - Investigation   │  │   - Vector embeddings       │  │
│  │     timeline        │  │   - Fraud patterns          │  │
│  └─────────────────────┘  └─────────────────────────────┘  │
│  ┌─────────────────────┐  ┌─────────────────────────────┐  │
│  │   Fraud Signals     │  │   Audit Trail               │  │
│  │   - Detection code  │  │   - Agent actions           │  │
│  │   - Severity        │  │   - Evidence chain          │  │
│  │   - Evidence JSON   │  │   - Reviewer decisions      │  │
│  └─────────────────────┘  └─────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

### 1. Frontend (Future: SAP UI5)

**Location:** `frontend/webapp/`

**Technology:** SAP UI5 (OpenUI5), Fiori design principles

**Responsibilities:**
- Invoice upload and case creation interface
- Real-time display of agent investigation progress
- Evidence presentation with drill-down capabilities
- Reviewer decision workflow
- Dashboard for case statistics

**Not yet implemented** - Current focus is backend and AI agents.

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

```python
Document → ┬→ Vendor
           ├→ Detect    ┬→ Risk → Audit → END
           └→ Intel     ┘
```

**Workflow:**
1. **Document Agent** - Extracts invoice fields, compares with PO
2. **Vendor Agent** (parallel) - Verifies supplier, checks bank changes
3. **Detect Agent** (parallel) - Runs fraud rules and ML models
4. **Intel Agent** (parallel) - Searches vector DB for similar patterns
5. **Risk Agent** - Synthesizes findings into explainable risk score
6. **Audit Agent** - Records investigation timeline and evidence

#### Specialist Agents:

**Document Agent** (`ai/agents/document/`)
- OCR and PDF extraction
- Field validation
- PO-invoice reconciliation
- Duplicate detection

**Vendor Agent** (`ai/agents/vendor/`)
- Supplier identity verification
- Bank account change detection
- Domain and email verification
- Supplier master data anomalies

**Detect Agent** (`ai/agents/detect/`)
- Deterministic fraud rules
- ML anomaly detection (optional)
- Look-alike invoice detection
- Amount manipulation checks

**Intel Agent** (`ai/agents/intel/`)
- Vector similarity search in intelligence database
- Match against known scam patterns
- Advisory correlation (CERT NZ, Scamwatch, etc.)

**Risk Agent** (`ai/agents/risk/`)
- Aggregates all findings
- Computes explainable risk score
- Generates evidence-backed narrative
- Recommends next actions

**Audit Agent** (`ai/agents/audit/`)
- Records investigation timeline
- Captures evidence provenance
- Logs reviewer decisions
- Maintains audit trail for compliance

#### `ai/chains/`
LangChain processing chains for reusable operations:
- `extraction.py` - Document extraction chains
- `analysis.py` - Analysis and comparison chains
- `summarization.py` - Summary generation chains

#### `ai/tools/`
LangChain tools that agents can invoke:
- `sap_tools.py` - SAP data retrieval tools
- `vector_search.py` - Semantic search in pgvector
- `risk_tools.py` - Risk calculation utilities

#### `ai/prompts/`
Prompt templates for consistent LLM interactions:
- System prompts for each agent
- Few-shot examples
- Output format specifications

### 5. Shared Layer

**Location:** `shared/`

#### `shared/contracts/`
Pydantic models shared across layers:
- `invoice.py` - Invoice data models
- `supplier.py` - Supplier models
- `risk.py` - Risk assessment models
- `case.py` - Fraud case models
- `health.py` - Health check models

#### `shared/services/`
Reusable business logic:
- `detection/rules.py` - Deterministic fraud rules
- `vectorstore/` - Vector database operations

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

```
1. User uploads invoice → POST /api/v1/assessments
                             ↓
2. Backend retrieves SAP data → middleware/sap/odata_client
   - Supplier master
   - PO reference
   - Previous invoices
                             ↓
3. Launch LangGraph workflow → ai/agents/orchestrator/graph
                             ↓
4. Document Agent extracts fields
   ├→ Compare with PO
   └→ Detect duplicates
                             ↓
5. Parallel execution:
   ├→ Vendor Agent: Bank change check
   ├→ Detect Agent: Fraud rules + ML
   └→ Intel Agent: Vector search
                             ↓
6. Risk Agent synthesizes findings
   └→ Compute risk score + explanation
                             ↓
7. Audit Agent logs investigation
   └→ Store in PostgreSQL
                             ↓
8. Return RiskAssessment to user
   └→ Frontend displays evidence
                             ↓
9. If high risk → Human review workflow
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

- [SAP Integration Guide](SAP_INTEGRATION.md)
- [Deployment Guide](DEPLOYMENT.md)
- [LangGraph Documentation](https://langchain-ai.github.io/langgraph/)
- [SAP API Business Hub](https://api.sap.com/)
