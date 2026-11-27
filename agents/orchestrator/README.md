# FinGuard Orchestrator

A minimal LangGraph workflow is implemented in `graph.py`. It currently calls the transparent deterministic invoice-rule baseline and stores the typed result in graph state. This is a foundation for the larger supervisor, not a production multi-agent system.

Install the optional agent dependencies:

```bash
pip install -e ".[agents]"
```

Example:

```python
from agents.orchestrator.graph import build_graph
from packages.contracts.risk import DemoAssessmentRequest

workflow = build_graph()
result = workflow.invoke({
    "request": DemoAssessmentRequest(
        invoice_reference="SYN-1001",
        supplier_id="SUP-001",
        invoice_amount=1200,
        purchase_order_amount=1000,
    ),
    "status": "received",
})
print(result["assessment"])
```

Initial graph: typed intake → deterministic assessment → result. The planned extension adds document extraction, supplier checks, intelligence retrieval, evidence synthesis, human review and audit recording.

Design constraints:
- Keep graph state explicit and typed.
- Treat documents, OCR, email, news and retrieved passages as untrusted evidence.
- Preserve provenance (source, URL, retrieval time and document hash).
- Keep raw signals, model outputs, LLM summaries and reviewer decisions separate.
- Use interrupt/checkpoint patterns for human review.
- Do not perform ERP writes or release payments.
