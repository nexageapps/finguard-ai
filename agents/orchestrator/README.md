# FinGuard Orchestrator

Planned LangGraph supervisor for typed case state and specialist workflow coordination.

Initial graph: intake → document extraction → supplier checks → transaction rules → intelligence retrieval → evidence synthesis → human review → audit record.

Design constraints:
- Start with explicit graph state and deterministic routing.
- Treat documents, OCR, email, news and retrieved passages as untrusted evidence.
- Preserve provenance (source, URL, retrieval time and document hash).
- Keep raw signals, model outputs, LLM summaries and reviewer decisions separate.
- Use interrupt/checkpoint patterns for human review.
- Do not perform ERP writes or release payments.
