# FinGuard AI — Technical Specification

## 1. Overview & Design Principles

FinGuard AI combines **deterministic financial controls**, **Hugging Face transformer models**, and **LangGraph multi-agent orchestration** to triage accounts payable (AP) invoices for fraud risk while enforcing a strict human-in-the-loop decision boundary.

### Core Architectural Principles
1. **Arithmetic & Hard Controls Stay Deterministic:** Invoice-to-PO math, 30-day bank-change windows, and duplicate checks are executed in typed Python (`shared/services/detection/rules.py`), never delegated to an LLM.
2. **Right Model Family per Task:**
   - **Encoder Transformers (Hugging Face):** Used for bidirectional text classification (`ProsusAI/finbert` / `DeBERTa-v3`) and dense vector embeddings (`BAAI/bge-small-en-v1.5`).
   - **Agentic LLM (`langchain-anthropic`):** Used only in Tier 3 (`risk` agent) to synthesize structured evidence into an auditable explanation.
3. **Rule-Floor Safety Invariant:** ML probabilities can escalate borderline or text-anomalous invoices into review, but can never downgrade a triggered hard deterministic control.
4. **Offline-First Testability:** Every external integration (SAP OData, Hugging Face Inference API, Anthropic Claude, PostgreSQL) has a deterministic, zero-network fallback for CI and local demos.

---

## 2. Three-Tier Decision Architecture

```mermaid
flowchart TB
    REQ["InvestigationRequest (API / UI)"] --> DOC["Document Agent (ai/agents/document/agent.py)"]
    DOC -->|"Parallel fan-out"| VEND["Vendor Agent (ai/agents/vendor/agent.py)"]
    DOC -->|"Parallel fan-out"| DET["Detect Agent (ai/agents/detect/agent.py)"]
    DOC -->|"Parallel fan-out"| INT["Intel Agent (ai/agents/intel/agent.py)"]

    SAP["SAP S/4HANA OData (middleware/sap/odata_client.py)"] -.->|"Optional lookup"| VEND
    HF_CLF["HF Classification / Offline Logistic"] -.->|"Gray-zone & text cues"| DET
    HF_EMB["HF Embeddings / Cosine Search"] -.->|"Top-k advisories"| INT

    VEND -->|"Signals + AuditEvent"| RISK["Risk Agent (ai/agents/risk/agent.py)"]
    DET -->|"RuleScore + MLSignalScore + Signals"| RISK
    INT -->|"IntelMatch list"| RISK

    RISK -->|"RiskAssessment"| AUD["Audit Agent (ai/agents/audit/agent.py)"]
    AUD -->|"next_action: human_review | auto_close_eligible"| OUT["API Response / Reviewer UI"]
```

---

## 3. Data Contracts & LangGraph State

### 3.1 Pydantic Contracts (`shared/contracts/risk.py`)

| Model | Purpose | Key Fields |
|---|---|---|
| `DemoAssessmentRequest` | Deterministic demo payload | `invoice_reference`, `supplier_id`, `invoice_amount`, `purchase_order_amount`, `bank_account_changed`, `duplicate_reference` |
| `InvestigationRequest` | Full multi-agent payload (extends `DemoAssessmentRequest`) | `supplier_name`, `po_number`, `currency`, `invoice_text`, `days_since_bank_change` |
| `RiskSignal` | Individual finding | `code`, `severity` (`low` \| `medium` \| `high`), `explanation`, `source` |
| `MLSignalScore` | Tier-2 text anomaly output | `model_name`, `backend`, `fraud_probability` (`0.0–1.0`), `label`, `matched_cues` |
| `IntelMatch` | Retrieved advisory match | `source_id`, `publisher`, `title`, `similarity` (`0.0–1.0`), `summary` |
| `AuditEvent` | Step provenance | `agent`, `action`, `status`, `details`, `timestamp` (UTC ISO-8601) |
| `RiskAssessment` | Final API response | `case_id`, `risk_level`, `score` (`0–100`), `rule_score`, `ml_score`, `signals`, `intel_matches`, `recommendation`, `reasoning`, `audit_trail`, `decision_boundary` |

### 3.2 LangGraph State (`ai/agents/orchestrator/state.py`)

`InvestigationState` coordinates parallel fan-out cleanly using `Annotated[list[...], operator.add]` reducers for shared append-only collections and disjoint keys for per-agent outputs:

- `request: InvestigationRequest | DemoAssessmentRequest`
- `document_analysis: dict` (written by `document`)
- `vendor_verification: dict` (written by `vendor`)
- `rule_score: int`, `ml_score: MLSignalScore | None`, `blended_score: int` (written by `detect`)
- `intel_findings: list[IntelMatch]` (written by `intel`)
- `fraud_signals: Annotated[list[RiskSignal], add]` (appended by `document`, `vendor`, `detect`)
- `audit_trail: Annotated[list[AuditEvent], add]` (appended by all nodes)
- `assessment: RiskAssessment`, `next_action: str`, `status: str` (finalized by `risk` and `audit`)

---

## 4. Scoring & Hybrid Fusion Specification

### 4.1 Tier-1 Deterministic Rules (`shared/services/detection/rules.py`)

| Code | Trigger Condition | Points | Severity | Source |
|---|---|---|---|---|
| `PO_AMOUNT_MISMATCH` | `|invoice_amount - po_amount| > max(po * 0.02, 1.0)` | `+35` (`>10%`) / `+30` (`2–10%`) | `high` / `medium` | `rule-engine` |
| `BANK_CHANGE_REQUIRES_VERIFICATION` | `bank_account_changed == True` | `+50` | `high` | `rule-engine` |
| `POSSIBLE_DUPLICATE` | `duplicate_reference == True` | `+40` | `high` | `rule-engine` |
| `HIGH_VALUE` | `invoice_amount > 50000` | `+10` | `low` | `rule-engine` |
| `ROUND_AMOUNT` | `invoice_amount >= 1000` and `invoice_amount % 1000 == 0` | `+5` | `low` | `rule-engine` |
| `RECENT_VENDOR_BANK_CHANGE` | `days_since_bank_change <= 30` (when `bank_account_changed == False`) | `+50` | `high` | `vendor-agent` |
| `MISSING_PO_REFERENCE` | `po_number` missing and `invoice_amount >= 10000` | `+15` | `medium` | `document-agent` |

Total Tier-1 `rule_score` is clamped to `[0, 100]`.

### 4.2 Tier-2 ML & Rule-Floor Fusion (`blend_risk_scores`)

When `invoice_text` is non-empty or `0 < rule_score < 70` (gray-zone routing), `run_detect_agent` executes `FraudTextClassifier`:
- Emits `ML_TEXT_ANOMALY` (`medium` for `p >= 0.65`, `high` for `p >= 0.80`) when `fraud_probability >= 0.65`.
- Fuses deterministic and ML scores using $\alpha = 0.65$:

$$\text{FinalScore} = \max\Big(\text{RuleScore},\; \min\big(100,\; \text{round}(\alpha \cdot \text{RuleScore} + (1 - \alpha) \cdot 100 \cdot p_{\text{ML}})\big)\Big)$$

### 4.3 Risk Level & Routing Thresholds

| Score Range | `risk_level` | `audit` Routing (`next_action`) |
|---|---|---|
| `40–100` | `high` | `human_review` |
| `30–39` | `medium` | `human_review` |
| `0–29` | `low` | `auto_close_eligible` |

---

## 5. Hugging Face Integration Specification

### 5.1 Text Fraud Classifier (`ai/agents/detect/classifier.py`)
`FraudTextClassifier` selects the first available backend:
1. **Hugging Face Inference API (`huggingface-inference-api`):** Used when `HUGGINGFACE_API_KEY` is configured; posts to `https://api-inference.huggingface.co/models/{hf_classification_model}` (default `ProsusAI/finbert`).
2. **Local `transformers` pipeline (`local-transformers`):** Used when `transformers` is installed in the runtime environment.
3. **Offline Logistic Scorer (`offline-lexical-logistic`):** Deterministic sigmoid over weighted BEC/spoofing cues (`"new bank"`, `"updated iban"`, `"account changed"`, `"urgent"`, `"do not call"`, etc.) for offline CI and demos.

### 5.2 Semantic Intelligence Retrieval (`shared/services/vectorstore/advisories.py`)
- `HFEmbeddingClient` calls the Hugging Face feature-extraction pipeline (`BAAI/bge-small-en-v1.5` by default) when `HUGGINGFACE_API_KEY` is set, falling back to a 128-dim L2-normalized token/bigram hash vector offline.
- `AdvisoryStore` ranks advisories (aligned with `infra/postgres/sample_data.sql`: CERT NZ, Scamwatch AU, FBI IC3) by cosine similarity.
- **Database Note:** When persisting Hugging Face embeddings to `finguard_FraudIntelligence` in PostgreSQL (`backend/db/schema-postgres.sql`), update `embedding vector(1536)` to match the chosen HF model's output dimension (e.g., `384` for `bge-small-en-v1.5`, `768` for `bge-base-en-v1.5`).

---

## 6. API Endpoints

### FastAPI Service (`backend/main.py` — Port `8000` / Container `7860`)
- `GET /health` → `{"status": "ok", "service": "finguard-api"}`
- `POST /api/v1/assessments/demo` → Deterministic `assess_demo_invoice(DemoAssessmentRequest)`
- `POST /api/v1/assessments/` → Full LangGraph `investigation_graph.ainvoke(InvestigationRequest)` returning `RiskAssessment`
- `/api/v1/cases/*` → Case persistence CRUD (currently `501` placeholders pending repository wiring)

### Node.js / Express + CAP Service (`backend/server.js` — Port `4004`)
- Serves SAP UI5 (`frontend/webapp/`) and OData-style endpoints (`/api/v1/Cases`, `/api/v1/RiskSignals`, `/api/v1/Vendors`, `/api/v1/lookupInvoice/:invoiceId`, `/api/v1/createInvestigation`, `/api/v1/runAssessment`, `/api/v1/$metadata`).

---

## 7. Evaluation, Calibration & Security Guidelines

- **Imbalanced Metrics:** Evaluate fine-tuned classifiers with **PR-AUC** and **recall at fixed false-positive budget** rather than raw accuracy.
- **Leakage Controls:** Split datasets chronologically and group by `supplier_id` so the same vendor never leaks across training and test folds.
- **Calibration:** Apply temperature scaling or Platt calibration before feeding $p_{\text{ML}}$ into `blend_risk_scores()`.
- **Decision Boundary:** Every `RiskAssessment` includes `decision_boundary` noting that outputs are triage assistance only and require human review before payment action.
