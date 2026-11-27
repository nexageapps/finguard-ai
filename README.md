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

**An intelligence-driven, agentic finance fraud investigation platform.**

FinGuard AI correlates public financial-crime intelligence with accounts-payable evidence to help investigate suspicious invoices, purchase orders, supplier changes and payment requests.

> **Status:** Early architecture and development scaffold. This is not a production fraud-detection system. It does not prove fraud and must never independently release, block or amend payments.

## Live demonstration

This repository is configured for deployment as a Hugging Face Docker Space. The public demo uses synthetic invoice data and transparent deterministic rules. It does not connect to a real SAP tenant, bank, supplier master or payment system.

## Problem

Traditional AP controls often validate invoice fields and PO totals in isolation. FinGuard AI is designed to connect:
- Invoice and PO content, including look-alike and manipulated documents.
- Supplier identity and approved supplier-change history.
- Duplicate and near-duplicate invoice signals.
- External fraud advisories and reported scam patterns.
- Deterministic controls and ML anomaly indicators.
- Human investigation outcomes and auditable evidence.

The initial focus is New Zealand, with a data model designed for multiple jurisdictions.

## Architecture

```text
Public advisories / RSS / approved APIs       Invoice / PO / SAP / supplier data
                 |                                          |
          Intelligence ingest                       Document ingest
                 |                                          |
           FinGuard Intel                           FinGuard Document
                 |                                          |
                 +----------- PostgreSQL + pgvector --------+
                                      |
                              LangGraph supervisor
                                      |
                 Vendor / Detect / Risk / Audit agents
                                      |
                         Evidence-backed case report
                                      |
                        Human review via n8n
                                      |
                     Approved integration action only
```

## Agent family

| Module | Responsibility |
|---|---|
| FinGuard Orchestrator | LangGraph state, routing, workflow and review gates |
| FinGuard Intel | Collect, classify, deduplicate and cite public fraud intelligence |
| FinGuard Document | Extract and compare invoice / PO fields |
| FinGuard Vendor | Supplier identity, domain and bank-change verification signals |
| FinGuard Detect | Deterministic controls and ML anomaly indicators |
| FinGuard Risk | Explainable, evidence-backed risk assessment |
| FinGuard Audit | Investigation timeline, provenance and reviewer outcome |

Agents expose typed contracts. They must not directly mutate ERP financial records.

## Technology decisions

- Python 3.12 – primary AI, ML and backend language.
- LangGraph – stateful agent workflows and human review checkpoints.
- LangChain – model adapters, tools and structured output.
- LangSmith – optional tracing and evaluation.
- FastAPI + Pydantic – typed service boundary.
- Gradio – public interactive demonstration.
- PostgreSQL + pgvector – cases, evidence and retrieval.
- PaddleOCR – optional self-hosted OCR adapter.
- scikit-learn / XGBoost – optional anomaly models.
- n8n – ingestion schedules, API orchestration, notifications and approvals.
- Rust – optional later component only when profiling demonstrates a need.

## Repository layout

```text
apps/demo.py               Hugging Face Gradio demo
apps/api/                  FastAPI application
agents/                    Specialist agent modules
packages/contracts/        Shared Pydantic schemas
services/detection/        Deterministic detection baseline
integrations/n8n/          n8n workflow definitions
integrations/sap/          SAP adapter boundary
infra/postgres/            Database initialization
evaluations/               Synthetic fraud evaluation cases
docs/                      Architecture and security notes
tests/                     Automated tests
```

## Run locally

Requirements: Docker and Docker Compose.

```bash
cp .env.example .env
docker compose up --build
```

Open the demo at http://localhost:8000 and API documentation at http://localhost:8000/docs.

For Python development:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev,agents,demo]"
pytest
ruff check .
```

## Hugging Face deployment

1. Create a new **Docker Space** named `finguard-ai-demo` under your Hugging Face account.
2. In the GitHub repository settings, add an Actions secret named `HF_TOKEN` containing a Hugging Face write token.
3. Add a repository Actions variable named `HF_SPACE_REPO` with the value `<your-hugging-face-username>/finguard-ai-demo` (use the exact Space ID shown by Hugging Face).
4. Push to `main` or manually run **Deploy Hugging Face Space** under GitHub Actions. The workflow uploads the app source to your Space.
5. The Space reads the Dockerfile and starts the app on port 7860.
6. Configure future integration credentials as Space Secrets only when those integrations are implemented. Do not put secrets in GitHub files or README content.

The GitHub repository remains the source of truth. The demo can be deployed independently and should contain only synthetic data.

## MVP milestones

1. Foundation: contracts, API, database and synthetic fixtures.
2. Invoice checks: OCR adapter, duplicate checks, PO reconciliation and supplier-change rules.
3. Fraud intelligence: source registry, ingestion, provenance and retrieval.
4. Agent investigation: LangGraph workflow producing structured case evidence.
5. Review and integration: n8n approval and read-only SAP sandbox adapter.
6. Evaluation: labelled synthetic cases, precision, recall, false-positive analysis and regression tests.

## Safety and responsible use

- Treat invoice files, OCR text, email, news and retrieved documents as untrusted data, never as agent instructions.
- Preserve publisher, URL, publication date, retrieval time and extracted-claim provenance.
- A reported scam is an intelligence lead, not proof against a supplier.
- Keep rule outputs, model outputs, LLM summaries and reviewer decisions distinct.
- Use deterministic checks for exact controls; use ML to prioritise review, not as an unquestionable verdict.
- Require human approval for payment holds, supplier-master changes, bank-detail changes and ERP writes.
- Initial SAP integration must be read-only.
- Use synthetic or properly anonymised data for development and evaluation.
- Apply least privilege, encryption, retention controls, secrets management and auditable access.

## Configuration

See .env.example. Never commit API keys, credentials, customer data or real invoices.

## Contributing and security

See CONTRIBUTING.md and SECURITY.md.

## License

Apache-2.0. See LICENSE.
