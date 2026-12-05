# Project structure

This repository contains the Python API and investigation workflow, a SAP UI5 web client, optional SAP CAP assets, and deployment and database resources.

```text
finguard-ai/
├── ai/                    # Investigation agents and LangGraph orchestration
├── backend/
│   ├── api/               # FastAPI route handlers
│   ├── core/              # Runtime configuration and database lifecycle
│   ├── srv/               # SAP CAP service definitions and handlers
│   └── server.js          # Optional Node.js/CAP server
├── frontend/webapp/       # SAP UI5 application
├── middleware/            # SAP integration clients and data access
├── shared/                # API contracts and shared services
├── infra/postgres/        # PostgreSQL initialization and sample data
├── tests/                  # Python test suite
├── scripts/                # Local, deployment, and smoke-test scripts
├── docs/                   # Architecture, integration, and user guides
├── archive/                # Historical files; not used by the runtime
├── .env.example            # Safe configuration template
├── Dockerfile              # Container build for the FastAPI app
├── docker-compose.yml      # Local API and PostgreSQL services
├── Makefile                # Common development commands
└── pyproject.toml          # Python project and dependency configuration
```

## Runtime entry points

- **FastAPI and UI5:** `backend/main.py`; `make run` starts it on port 8000 and serves the web application.
- **Docker Compose:** starts the FastAPI application and PostgreSQL with pgvector.
- **Node.js/CAP:** assets are under `backend/`; this is a separate optional server and is not started by the Docker Compose quick start.
- **Investigation workflow:** `ai/agents/`; shared fraud rules and contracts are under `shared/`.

## Repository hygiene

- Copy `.env.example` to `.env` for local configuration. `.env` and other environment-specific files are ignored by Git and excluded from Docker build context.
- Keep credentials, real invoices, personal information, local database files, and logs out of commits and issues.
- `archive/` contains historical material and is excluded from Docker build context. Runtime code does not depend on it.
- `backend/db/data/` and `infra/postgres/sample_data.sql` are committed sample data. Verify they contain only synthetic records before adding or updating data.

See [the security policy](../SECURITY.md), [the architecture guide](ARCHITECTURE.md), and [the contribution guide](guides/CONTRIBUTING.md).
