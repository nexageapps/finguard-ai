# Architecture overview

## Boundaries

- **n8n** handles schedules, ingestion triggers, external connectors and human notification.
- **FastAPI services** expose typed, testable capabilities.
- **LangGraph** coordinates multi-step investigations with durable state and explicit review points.
- **PostgreSQL / pgvector** stores operational case metadata and approved retrieval content.
- **Python rules and ML** calculate transparent transaction indicators.
- **LLM calls** summarise evidence and propose investigation steps; they do not establish facts without cited evidence.

## Investigation lifecycle

1. Receive invoice metadata and a safe document reference.
2. Extract fields with OCR and retain confidence plus page/region provenance.
3. Validate supplier and purchase-order context using approved internal sources.
4. Run deterministic checks and optional ML anomaly scoring.
5. Retrieve relevant public advisories with source provenance.
6. Correlate only supported indicators; record uncertainty and counter-evidence.
7. Produce a structured case for human review.
8. Append reviewer outcome and rationale to the audit trail.

## Service design

Each agent/service should have a narrow responsibility, typed request/response schema, idempotent operations where relevant, explicit timeout/retry policy and tests. Avoid an unbounded agent swarm. A small supervisor graph with specialist tools is the preferred starting point.
