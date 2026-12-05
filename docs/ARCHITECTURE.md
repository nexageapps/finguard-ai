# FinGuard AI architecture

FinGuard AI is an open-source reference application for reviewing invoice fraud signals. The standard local and Hugging Face Space deployments run one FastAPI process that serves the SAP UI5 web app and its HTTP API. The investigation workflow combines deterministic checks with optional Hugging Face inference and optional SAP supplier lookups.

## Runtime architecture

```mermaid
flowchart LR
    REVIEWER["Finance reviewer"] --> UI["SAP UI5 web app"]
    UI -->|"HTTP / JSON"| APP["FastAPI application<br/>API + static UI"]
    APP --> ROUTES["Health · Cases · Assessments · Showcase"]
    ROUTES --> DEMO["Deterministic demo assessment"]
    ROUTES --> GRAPH["LangGraph investigation workflow"]

    GRAPH --> DOC["Document checks"]
    DOC --> VENDOR["Supplier checks"]
    DOC --> DETECT["Detection rules + optional classifier"]
    DOC --> INTEL["Fraud advisory search"]
    VENDOR --> RISK["Risk synthesis"]
    DETECT --> RISK
    INTEL --> RISK
    RISK --> AUDIT["Audit events + review routing"]
    AUDIT --> RESULT["Risk assessment"]
    DEMO --> RESULT
    RESULT --> APP
    APP --> UI

    SAP["SAP S/4HANA OData prototype"] -. "supplier lookup; auth/mapping incomplete" .-> VENDOR
    HF["Hugging Face Inference Providers"] -. "optional model calls" .-> DETECT
    HF -.-> INTEL
    HF -.-> RISK

    classDef optional stroke-dasharray: 5 5;
    class SAP,HF optional;
```

The specialist nodes after document analysis are independent workflow branches. They feed their results to risk synthesis, followed by audit and human-review routing. Risk scores are computed by deterministic rules and score-fusion logic; model-generated narrative is an optional explanation and does not set the score. The API takes structured JSON requests. PDF upload and automatic mapping from arbitrary SAP OData responses are not implemented.

## Runtime components

| Component | Source | Responsibility |
|---|---|---|
| UI5 web client | `frontend/webapp/` | Dashboard, case details, settings, and showcase workflow |
| FastAPI app | `backend/main.py` | Serves the UI and registers health, cases, assessments, and showcase routes |
| Contracts | `shared/contracts/` | Pydantic request and response models shared across services |
| Deterministic checks | `shared/services/detection/rules.py` | Rule signals, baseline scoring, and score fusion |
| Investigation graph | `ai/agents/orchestrator/graph.py` | Connects document, vendor, detection, intelligence, risk, and audit agents |
| SAP client | `middleware/sap/` | Prototype OData supplier, invoice, and PO helpers; OAuth setup is incomplete and the client is not a complete end-to-end SAP intake path |
| Advisory store | `shared/services/vectorstore/advisories.py` | In-memory advisory search using HF embeddings when configured, deterministic hash vectors otherwise |
| Case storage | `backend/api/routes/cases.py`, `backend/api/routes/showcase.py` | In-memory stores for standalone and showcase flows |

## Investigation flow

1. The UI or an API client sends structured assessment JSON to FastAPI. A SAP adapter must map OData invoice, supplier, and PO fields to the request contract; the API does not take PDF uploads or raw SAP responses unchanged.
2. The document agent checks invoice fields and purchase-order information.
3. The supplier, detection, and intelligence agents gather evidence. SAP access, classifier inference, and embedding inference depend on configuration.
4. The risk agent calculates the deterministic assessment and may request an optional Hugging Face narrative using minimized evidence.
5. The audit agent adds workflow events and routes medium- and high-risk cases for human review.
6. FastAPI returns the assessment for display. The reviewer makes the business decision.

## Optional and planned assets

- **PostgreSQL and pgvector:** database schemas, initialization files, and connection-pool lifecycle code are present. The standard case and showcase routes currently use in-memory stores; these routes are not backed by PostgreSQL or pgvector. Hugging Face Spaces does not supply an application database automatically, and persistent Space storage does not connect these routes to one.
- **SAP CAP:** CAP service definitions and a Node.js server are present as a separate integration path. They are not started by `make run`, the repository Docker Compose quick start, or the standard Hugging Face Space image.
- **Production services:** authentication, authorization, durable case storage, tenant isolation, and production observability need to be designed and enabled for a real deployment.

## Deployment entry points

| Path | Entry point | Notes |
|---|---|---|
| Local development | `make run` → `backend.main:app` | FastAPI serves the UI at `/` and API routes under `/api/v1/` |
| Docker / Hugging Face Space | Root `Dockerfile` | Same FastAPI app, exposed on the Space's expected port |
| SAP CAP assets | `backend/server.js` | Separate Node.js service; follow the CAP-specific guides |

## Security and data handling

The repository is a demo/reference implementation. The default FastAPI app currently allows wildcard CORS origins and does not provide API authentication or authorization. In-memory cases are lost when the process restarts. Do not expose it to real financial data or production traffic until deployment-specific authentication, authorization, origin restrictions, persistence, encryption, audit retention, and network controls have been implemented and reviewed.

Keep credentials in local environment files or the hosting provider's secret store. Never commit tokens, passwords, real invoices, supplier banking information, or other confidential records. The public showcase should use synthetic data only. See [SECURITY.md](../SECURITY.md) and [the deployment guide](deployment/HUGGINGFACE_DEPLOYMENT.md).
