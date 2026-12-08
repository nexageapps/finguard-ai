<div align="center">

<img src="assets/finguard-logo.png" width="112" height="112" alt="FinGuard AI" />

# FinGuard AI

### Explainable invoice fraud investigation for SAP-connected finance teams

An open-source reference implementation that combines SAP Fiori-style UI, deterministic fraud checks, AI-assisted investigation workflows, and supplier intelligence to help finance teams review suspicious invoices.

<p>
  <a href="https://github.com/nexageapps/finguard-ai/stargazers"><img src="https://img.shields.io/github/stars/nexageapps/finguard-ai?style=flat" alt="GitHub stars"></a>
  <a href="https://github.com/nexageapps/finguard-ai/network/members"><img src="https://img.shields.io/github/forks/nexageapps/finguard-ai?style=flat" alt="GitHub forks"></a>
  <a href="https://github.com/nexageapps/finguard-ai/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="Apache 2.0 license"></a>
  <a href="https://heisenberglupenix-finguard-ai.hf.space"><img src="https://img.shields.io/badge/🤗-Hugging%20Face-yellow" alt="Hugging Face Space"></a>
  <a href="https://www.python.org/"><img src="https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white" alt="Python 3.12+"></a>
  <a href="https://fastapi.tiangolo.com/"><img src="https://img.shields.io/badge/API-FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI"></a>
  <a href="https://ui5.sap.com/"><img src="https://img.shields.io/badge/UI-SAP%20UI5-0FAAFF?logo=sap&logoColor=white" alt="SAP UI5"></a>
</p>

[Overview](#overview) · [Features](#features) · [Quick start](#quick-start) · [Configuration](#configuration) · [API](#api-reference) · [Deployment](#deployment)

</div>

---

## Overview

Invoice fraud can involve more than a suspicious amount. A changed supplier bank account, purchase-order mismatch, duplicate invoice reference, or a pattern reported by a fraud advisory source may each provide an important signal.

**FinGuard AI** brings these checks into an investigation workflow. It evaluates invoice information, gathers evidence from specialist analysis steps, and returns a risk assessment with signals, reasoning, and recommendations for human review.

The project is designed as an extensible reference application for exploring agentic AI in SAP finance scenarios. It is not a certified SAP product or an autonomous payment-control system.

### What it does

- Evaluates invoice and purchase-order information for potential anomalies.
- Includes a prototype SAP OData supplier lookup; bank-change and duplicate indicators are currently supplied as request fields.
- Combines deterministic fraud rules with optional machine-learning classification.
- Retrieves related fraud intelligence using semantic similarity.
- Coordinates specialist investigation steps with LangGraph.
- Presents risk findings and investigation information through a SAP UI5 interface.

### Try the demo

The application includes a showcase experience using synthetic invoice data. You can explore the interface and test the assessment flow without connecting a live SAP system.

- **Live demo:** [FinGuard AI on Hugging Face Spaces](https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai)
- **Source code:** [nexageapps/finguard-ai](https://github.com/nexageapps/finguard-ai)
- **Local demo:** Runs with deterministic fraud checks; external model and SAP integrations are optional.

> **Demo disclaimer:** Use synthetic data only in public demonstrations. Do not enter real supplier, employee, banking, invoice, or other confidential business information.

> **Model behavior:** Deterministic rules provide the baseline. Hugging Face classification and embedding models, and LLM-backed reasoning, are optional and require the relevant packages, configuration, and credentials. See [docs/HUGGINGFACE_STATUS.md](docs/HUGGINGFACE_STATUS.md) for details.

<p align="center">
  <img src="assets/dashboard-screenshot.png" alt="FinGuard AI Investigation Dashboard" width="900" />
</p>

---

## Features

### Invoice risk assessment

- Invoice-to-purchase-order amount comparison.
- Duplicate invoice reference indicators.
- Supplier bank-account change indicators.
- Rule-based fraud signals and severity levels.
- Consolidated risk score and risk classification.

### Multi-agent investigation

The LangGraph workflow separates investigation responsibilities into focused steps:

| Agent | Responsibility |
|---|---|
| Document | Reviews invoice fields and purchase-order variances |
| Vendor | Checks supplier information and bank-change indicators |
| Detect | Evaluates deterministic rules and optional ML classification |
| Intelligence | Searches relevant fraud advisories and patterns |
| Risk | Consolidates findings into an explainable assessment |
| Audit | Records investigation events and review routing |

The workflow is designed to make the investigation stages explicit and extensible. Agent execution and external integrations depend on the configured services and credentials.

### Explainability and evidence

- Overall risk score and risk level.
- Individual fraud signals and supporting details.
- Assessment reasoning and recommendations.
- Investigation event and audit information in the workflow response.

### SAP-oriented user experience

- SAP UI5 application using Fiori design principles.
- Dashboard with KPI overview tiles and an Object Page Filter bar (search, status, risk level, and priority).
- Case detail view with explainability cards, agent trace, and risk breakdown.
- Administration & Settings page with local low-MB Hugging Face model download/caching, scoring governance, and system health.
- API-backed application structure.

### Integration and extensibility

- SAP S/4HANA OData client for read-oriented supplier and procurement data access.
- PostgreSQL and pgvector schema and initialization assets for planned persistence and vector-search deployments.
- Optional Hugging Face classification and embedding models.
- Optional LLM-backed reasoning and observability integrations.

---

## Architecture

FinGuard AI is organized into a UI layer, API layer, agent orchestration layer, integration middleware, and data services.

```mermaid
flowchart LR
    PERSON["Finance reviewer"] --> UI["SAP UI5 web app"]
    UI -->|"HTTP / JSON"| API["FastAPI<br/>serves UI and API"]
    API --> ROUTES["Health · Cases · Assessments · Showcase"]
    ROUTES --> RULES["Deterministic rules"]
    ROUTES --> GRAPH["LangGraph investigation"]

    GRAPH --> DOC["Document checks"]
    DOC --> VENDOR["Supplier checks"]
    DOC --> DETECT["Rules + optional text classifier"]
    DOC --> INTEL["Advisory similarity search"]
    VENDOR --> RISK["Risk synthesis"]
    DETECT --> RISK
    INTEL --> RISK
    RISK --> AUDIT["Audit trail + review routing"]
    AUDIT --> RESPONSE["Explainable assessment"]
    RESPONSE --> UI

    SAP["SAP S/4HANA OData<br/>(prototype connector)"] -. "supplier lookup; finish auth and mapping" .-> VENDOR
    HF["Hugging Face Inference Providers<br/>(optional)"] -. "classification / embeddings / narrative" .-> DETECT
    HF -.-> INTEL
    HF -.-> RISK
    classDef optional stroke-dasharray: 5 5;
    class SAP,HF optional;
```

Dashed connections are optional or partial integrations. The default showcase uses synthetic in-memory cases and deterministic fallbacks; it does not require SAP or a Hugging Face token. PostgreSQL and pgvector assets exist in the repository, but the standard case and showcase routes are not backed by them. The SAP OData client is a prototype: authentication is not completed, and raw SAP responses are not automatically mapped into assessment requests. The deployed FastAPI entry point serves both the UI and API. CAP assets are a separate optional path and are not started by the standard Docker or Hugging Face deployment.

### Technology stack

| Area | Technology | Role |
|---|---|---|
| Web application | OpenUI5 / SAP UI5 | Fiori-style investigation interface |
| API | Python, FastAPI, Pydantic | HTTP endpoints and request validation |
| Agent orchestration | LangGraph, LangChain | Multi-step investigation workflow |
| Fraud detection | Python rules, optional scikit-learn | Rule evaluation and ML scoring |
| LLM integration | LangChain provider integrations | Optional reasoning and narrative generation |
| Database assets | PostgreSQL 16, pgvector | Prepared schemas and initialization scripts; not yet wired to the standard case routes |
| Advisory similarity | In-memory advisory index | Hugging Face embeddings when configured, deterministic hash vectors otherwise |
| SAP connectivity | OData client, OAuth2 | Read-oriented SAP data access |
| Containerization | Docker | Local and hosted deployment |

**Runtime note:** The Docker image and documented application entry point run the FastAPI service. The repository also contains SAP CAP-related backend assets; the current Docker quick-start path does not start a separate CAP server. Refer to the source and individual technical guides when evaluating CAP-specific functionality.

### Investigation flow

1. An investigator submits invoice information.
2. The document step reviews invoice fields and purchase-order variances.
3. Vendor, detection, and intelligence steps gather their respective findings.
4. The risk step combines evidence into a risk assessment.
5. The audit step records workflow events and review routing.
6. The API returns the assessment for presentation to the investigator.

---

## Quick start

### Prerequisites

- Python **3.12 or later**
- Git
- Docker and Docker Compose (for the containerized setup)
- Optional: Node.js 18+ for working with the SAP CAP backend assets

### 1. Clone the repository

```bash
git clone https://github.com/nexageapps/finguard-ai.git
cd finguard-ai
```

### 2. Create a virtual environment

```bash
python3.12 -m venv .venv
source .venv/bin/activate
```

On Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

### 3. Install dependencies

Install the API, agent, database, and development dependencies:

```bash
make install
```

To use locally downloaded Hugging Face models, install the additional `local-hf` group:

```bash
pip install -e ".[agents,db,dev,local-hf]"
```

### 4. Configure environment variables

```bash
cp .env.example .env
```

Review the values in `.env`. The supplied local database URL is for local development only. External model and SAP credentials are only needed for integrations you enable.

### 5. Start the application

```bash
make run
```

Open the following URLs:

| Resource | URL |
|---|---|
| FinGuard AI web application | http://localhost:8000 |
| API documentation | http://localhost:8000/docs |
| Alternative API documentation | http://localhost:8000/redoc |
| Health check | http://localhost:8000/health |

### Run with Docker

The repository includes a Dockerfile and Docker Compose configuration. Compose starts PostgreSQL for development, but the current case and showcase routes use in-memory storage and do not persist to that database.

```bash
docker compose up --build
```

The container exposes the application on port **8000** on your host, mapped to port **7860** inside the container. PostgreSQL is available on port **5432**. Compose reads `.env`, so create it from `.env.example` first.

To stop the services:

```bash
docker compose down
```

To stop services and remove the local database volume and its data:

```bash
docker compose down -v
```

The last command permanently deletes the local PostgreSQL volume.

---

## Configuration

FinGuard AI reads configuration from environment variables. Start with `.env.example` and only configure providers you intend to use.

| Variable | Purpose |
|---|---|
| `APP_NAME` | Application name |
| `APP_ENV` | Runtime environment |
| `LOG_LEVEL` | Logging verbosity |
| `API_HOST` | API bind address |
| `API_PORT` | API port |
| `DATABASE_URL` | PostgreSQL connection string |
| `SAP_BASE_URL` | SAP S/4HANA OData base URL |
| `SAP_CLIENT_ID` | SAP OAuth client ID |
| `SAP_CLIENT_SECRET` | SAP OAuth client secret |
| `LLM_PROVIDER` | Narrative provider: `huggingface`, `anthropic`, or `offline` |
| `LLM_MODEL` | Narrative model (default: `meta-llama/Llama-3.1-8B-Instruct:fastest`) |
| `ANTHROPIC_API_KEY` | Optional Anthropic API key |
| `OPENAI_API_KEY` | Optional OpenAI API key |
| `HUGGINGFACE_API_KEY` | Optional Hugging Face API token |
| `HF_CLASSIFICATION_MODEL` | Classification model identifier |
| `HF_EMBEDDING_MODEL` | Embedding model identifier |
| `LANGSMITH_TRACING` | Enable optional LangSmith tracing |
| `LANGSMITH_API_KEY` | Optional LangSmith API key |

Do not commit `.env` files, tokens, private keys, or production credentials. Use your hosting platform's secret-management facility for deployed environments.

When Hugging Face narrative generation is enabled, the app sends minimized assessment evidence (signals, model cues, and advisory summaries) to the configured inference provider. It excludes invoice and supplier identifiers and raw invoice text. The narrative never changes the deterministic risk score. Hugging Face Inference Providers may route requests to third-party providers; review the provider's terms and account pricing before using sensitive business data.

---

## API reference

The API is served by FastAPI. Interactive request and response schemas are available at `/docs` when the application is running.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Service health check |
| POST | `/api/v1/assessments/demo` | Run a deterministic demo assessment |
| POST | `/api/v1/assessments/` | Run the LangGraph investigation workflow |
| GET | `/api/v1/cases/` | List fraud cases with status, risk level, and pagination filters |
| POST | `/api/v1/cases/` | Create a fraud case and run the LangGraph investigation workflow |
| GET | `/api/v1/cases/{case_id}` | Retrieve a fraud case by UUID |

### Structured SAP input (no PDF upload)

The assessment endpoint accepts JSON fields rather than PDF files or arbitrary SAP response objects. A SAP adapter or caller must map the relevant fields into the FinGuard request contract. For example, supplier invoice and purchase order API responses can be mapped to `invoice_reference`, `supplier_id`, `invoice_amount`, `purchase_order_amount`, `po_number`, and `currency`; bank-change and duplicate indicators must be derived from SAP history or controls and supplied as booleans. Use matching amount basis and currency when comparing invoice and PO totals.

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

Cases are currently held in process memory, including on Hugging Face Spaces, and disappear when the process restarts. The repository's PostgreSQL/pgvector files do not create a connected database automatically. Durable storage requires an external database plus repository and route integration; enabling Space persistent storage alone does not wire these routes to a database. Keep raw SAP responses and credentials out of public issues, screenshots, and commits; share only sanitized examples when building a field mapping.
| GET / POST | `/api/v1/Cases` | List or create showcase investigation cases for the UI5 app |
| POST | `/api/v1/createInvestigation` | Create a new showcase investigation case from invoice inputs |
| GET | `/api/v1/lookupInvoice/{invoice_id}` | Look up a synthetic invoice (`INV-50001` to `INV-50005`) |
| POST | `/api/v1/runAssessment` | Run a full showcase assessment and store explainability findings |
| GET / PUT | `/api/v1/settings` | Read or update runtime model and governance settings |
| GET | `/api/v1/hf-models/status` | Inspect Hugging Face / local model cache status |
| POST | `/api/v1/hf-models/download` | Download and activate a low-MB classification or embedding model locally |
| POST | `/api/v1/hf-models/warmup` | Verify / warm up a configured model |

### Example: demo assessment

```bash
curl -X POST http://localhost:8000/api/v1/assessments/demo \
  -H "Content-Type: application/json" \
  -d '{
    "invoice_amount": 15000,
    "purchase_order_amount": 10000,
    "bank_account_changed": true,
    "duplicate_reference": false
  }'
```

Use the Swagger UI at `/docs` to inspect the exact request and response models for the full investigation endpoint.

---

## Project structure

```text
finguard-ai/
├── ai/
│   └── agents/              # Specialist agents and LangGraph workflow
├── backend/
│   ├── api/routes/          # FastAPI route handlers
│   ├── core/                # Configuration and database lifecycle
│   ├── srv/                 # SAP CAP service assets
│   └── server.js            # Optional Node.js/CAP server
├── frontend/
│   └── webapp/              # SAP UI5 application
│       ├── view/            # XML views
│       ├── controller/      # UI controllers
│       ├── model/           # UI models and formatters
│       └── css/             # Application styles
├── infra/
│   └── postgres/            # PostgreSQL initialization scripts
├── middleware/
│   ├── database/            # Database repositories
│   └── sap/                 # SAP OData integration
├── shared/
│   ├── contracts/           # Shared Pydantic models
│   └── services/            # Detection and vector-search services
├── tests/                   # Automated tests
├── docs/                    # Architecture and technical guides
├── archive/                 # Historical files; not used at runtime
├── Dockerfile
├── docker-compose.yml
├── Makefile
├── SECURITY.md              # Vulnerability reporting and data handling
└── pyproject.toml
```

---

## Development

### Run tests

```bash
make test
```

Or:

```bash
pytest -v
```

The test suite (`tests/`) covers:
- **Deterministic rules & score fusion** (`tests/test_detection.py`): bank-change, PO-variance, and rule-floor blending (`max(rule_score, blended)`).
- **Agents & advisory retrieval** (`tests/test_agents.py`): offline logistic fallback, Hugging Face Inference API parsing, and semantic advisory search.
- **LangGraph orchestration** (`tests/test_graph.py`): parallel specialist branches and typed investigation workflow execution.
- **API & showcase endpoints** (`tests/test_api.py`): health, assessments, case CRUD, showcase case creation, and model warmup/download.
- **Model downloads, settings, results & explainability** (`tests/test_models_and_explainability.py`): all catalogued classification/embedding model downloads, validation/error handling, local `transformers` classifier scoring, before/after assessment findings, and deterministic/evidence-backed explainability narratives.
- **SAP integration** (`tests/test_sap_integration.py`): OData client configuration and lifecycle.

### Run lint checks

```bash
make lint
```

### Start the API with reload

```bash
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

For contribution guidance, see [CONTRIBUTING.md](docs/guides/CONTRIBUTING.md).

---

## Deployment

### Hugging Face Spaces

The repository includes a Docker-based deployment path for Hugging Face Spaces. Configure the Space to use the Docker SDK and expose port **7860**.

See the [Hugging Face deployment guide](docs/deployment/HUGGINGFACE_DEPLOYMENT.md) for setup, environment variables, and deployment scripts.

### Docker

Build and run the image:

```bash
docker build -t finguard-ai .
docker run --rm -p 7860:7860 finguard-ai
```

Open http://localhost:7860.

### SAP BTP / Cloud Foundry

Deployment assets and guidance are available in the repository. Review [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and validate service bindings, database compatibility, secrets, routing, and buildpack configuration for your target landscape before deploying.

---

## Security and responsible use

FinGuard AI is a reference implementation. It must be reviewed and adapted before use with real financial data or in production environments.

- Use synthetic data for public demos and development.
- Apply least-privilege, read-only SAP access where read-only access is sufficient.
- Store secrets in a managed secret store; never commit credentials.
- Enforce authentication and authorization at the API and infrastructure layers.
- Restrict CORS origins for deployed environments.
- Apply appropriate retention, encryption, and access controls to invoice and supplier data.
- Treat model output as decision support, not proof of fraud.
- Require qualified human review before taking financial or supplier actions.

For vulnerability reporting, see [SECURITY.md](SECURITY.md).

---

## Current scope

The project is an actively developed reference implementation. Before using it with real financial data or operational workflows, review the security guidance and verify the integrations and controls for your environment. Areas still being developed include:

- Strengthen authentication, authorization, and tenant isolation.
- Expand automated integration and end-to-end test coverage.
- Improve observability for agent execution and external model calls.
- Harden SAP connectivity and deployment configuration.
- Add reviewer feedback and controlled assessment evaluation.

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Frontend guide](docs/FRONTEND.md)
- [SAP integration](docs/SAP_INTEGRATION.md)
- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Project structure](docs/PROJECT_STRUCTURE.md)
- [Quick reference](docs/QUICK_REFERENCE.md)
- [Hugging Face status](docs/HUGGINGFACE_STATUS.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Hugging Face deployment](docs/deployment/HUGGINGFACE_DEPLOYMENT.md)
- [CAP Native AI guide](docs/CAP_NATIVE_AI.md)
- [CAP AI quick start](docs/guides/CAP_AI_QUICKSTART.md)

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome.

1. Review the existing documentation and open issues.
2. Create a focused branch for your change.
3. Add or update tests where appropriate.
4. Run `make lint` and `make test`.
5. Submit a pull request describing the change and its validation.

See [CONTRIBUTING.md](docs/guides/CONTRIBUTING.md) for details.

## License

FinGuard AI is licensed under the [Apache License 2.0](LICENSE).

---

<div align="center">

**FinGuard AI**  
Explainable fraud investigation workflows for SAP finance scenarios.

[Repository](https://github.com/nexageapps/finguard-ai) · [Issues](https://github.com/nexageapps/finguard-ai/issues) · [Discussions](https://github.com/nexageapps/finguard-ai/discussions)

</div>
