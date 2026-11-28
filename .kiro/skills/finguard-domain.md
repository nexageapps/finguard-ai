# FinGuard AI - Domain Knowledge Skill

## Overview
Expert knowledge in fraud investigation, SAP S/4HANA AP processes, and financial crime detection.

## Domain Concepts

### Fraud Investigation Workflow
1. **Detection** - Automated signals trigger investigation
2. **Analysis** - AI agents gather evidence
3. **Assessment** - Risk score calculated with explainability
4. **Review** - Human investigator makes decision
5. **Action** - Approve, reject, or escalate

### Risk Levels
- **High (60-100%)**: Requires immediate investigation, block payment
- **Medium (30-59%)**: Route to reviewer, allow with approval
- **Low (0-29%)**: Normal processing, audit trail only

### Fraud Signals

#### High Severity
- `BANK_CHANGE_REQUIRES_VERIFICATION` - Supplier changed bank details
- `SUSPICIOUS_SUPPLIER_PATTERN` - New supplier with high-value invoice
- `DUPLICATE_INVOICE` - Exact or near-duplicate detected
- `INVOICE_MANIPULATION` - PDF metadata indicates tampering

#### Medium Severity
- `PO_AMOUNT_MISMATCH` - Invoice exceeds PO by >2%
- `MISSING_PO_REFERENCE` - High-value invoice without PO
- `UNUSUAL_PAYMENT_TERMS` - Deviation from supplier norm

#### Low Severity
- `FIRST_TRANSACTION` - New supplier, establish baseline
- `WEEKEND_SUBMISSION` - Invoice submitted outside business hours

## SAP S/4HANA Context

### Accounts Payable Master Data
- **Supplier Master**: Vendor account, payment terms, bank details
- **Purchase Orders**: Approved commitments, budget checks
- **Goods Receipt**: Delivery confirmation, 3-way match
- **Invoices**: AP documents, posting, payment runs

### OData APIs Used
- `API_BUSINESS_PARTNER` - Supplier master data
- `API_SUPPLIERINVOICE_PROCESS_SRV` - Invoice documents
- `API_PURCHASEORDER_PROCESS_SRV` - PO headers/items

### Authorization Objects
- `F_LFA1_BUK` - Supplier master display
- `F_BKPF_BUK` - Accounting document display
- `M_BEST_EKO` - Purchase order display

## AI Agent Architecture

### Agent Roles
1. **Document Agent** - OCR, field extraction, PO matching
2. **Vendor Agent** - Supplier verification, bank validation
3. **Detect Agent** - Rule-based + ML fraud detection
4. **Intel Agent** - Vector search for similar patterns
5. **Risk Agent** - Synthesis, scoring, recommendation
6. **Audit Agent** - Timeline, provenance, compliance

### LangGraph State
```python
class InvestigationState(TypedDict):
    invoice_id: str
    supplier_id: str
    document_analysis: dict
    vendor_verification: dict
    fraud_signals: list
    risk_assessment: dict
    intel_findings: list
    audit_trail: list
    next_action: str
```

## UI/UX Patterns

### Investigation Dashboard
- **KPI Tiles**: Open cases, high-risk count, closure rate
- **Case List**: Table with filters, sorting, quick actions
- **Status Colors**: Red (high), orange (medium), green (low)

### Assessment Form
- **Invoice Details**: ID, supplier, amounts, flags
- **Run Assessment**: API call → show spinner
- **Results Display**: Score gauge, signal list, recommendation

### Case Detail (Future)
- **Header**: Case ID, risk badge, status
- **Timeline**: Agent activities with timestamps
- **Evidence**: Documents, API responses, intel matches
- **Actions**: Approve, reject, escalate, comment

## Business Rules

### PO Matching
- Tolerance: 2% variance allowed
- Required fields: PO number, invoice amount, supplier
- 3-way match: PO + GR + Invoice

### Bank Change Detection
- Compare current IBAN vs. supplier master
- Require external verification (phone, portal)
- Never auto-approve bank changes

### Duplicate Detection
- Compare invoice reference, amount, supplier
- Use fuzzy matching (Levenshtein distance)
- Check date range (90 days)

## Compliance & Audit

### Data Retention
- Investigation records: 7 years
- Audit logs: 10 years
- PII: Anonymize after closure

### Audit Trail Requirements
- Who: User ID, role
- What: Action taken, decision
- When: Timestamp (UTC)
- Why: Justification text
- Where: System, IP address

### Regulatory Frameworks
- SOX (Sarbanes-Oxley) - Internal controls
- GDPR - Data protection, PII handling
- ISO 27001 - Information security

## Performance Targets

### Response Times
- Dashboard load: < 1s
- Assessment run: < 10s (without agents), < 30s (with full agent workflow)
- Case search: < 500ms

### Accuracy Metrics
- False positive rate: < 10%
- False negative rate: < 1%
- Recall (catch frauds): > 95%
- Precision: > 90%

## Security Considerations

### Data Classification
- **Public**: Fraud pattern descriptions
- **Internal**: Aggregated statistics
- **Confidential**: Supplier names, amounts
- **Restricted**: Bank details, PII

### Access Control
- **Investigator**: Read cases, run assessments
- **Reviewer**: Approve/reject decisions
- **Admin**: User management, config
- **Auditor**: Read-only access to all

### Sensitive Operations
- Never show full bank account numbers in UI
- Mask PII in logs
- Encrypt at rest and in transit
- Rate limit API calls

## Common Scenarios

### Scenario 1: Routine Invoice (Low Risk)
- Invoice matches PO exactly
- Supplier is established
- No flags raised
- **Action**: Auto-approve (with audit trail)

### Scenario 2: Amount Variance (Medium Risk)
- Invoice 5% over PO
- Supplier verified
- Possible scope change
- **Action**: Route to reviewer with context

### Scenario 3: Bank Change + High Amount (High Risk)
- Supplier changed bank this week
- Invoice for $50,000
- First invoice since change
- **Action**: Block payment, require manual verification

### Scenario 4: Duplicate Suspected (High Risk)
- Invoice ref similar to paid invoice
- Same amount, same supplier
- 30 days apart
- **Action**: Flag as possible duplicate, investigate

## Integration Points

### Upstream (Data Sources)
- SAP S/4HANA via OData (read-only)
- Email parsing (future)
- OCR service (PaddleOCR, Tesseract)
- External fraud feeds (CERT NZ, Scamwatch)

### Downstream (Actions)
- n8n workflow for approvals (future)
- Email notifications
- ERP comments/notes (read-only for now)
- Audit log to PostgreSQL

## KPIs & Reporting

### Operational KPIs
- Cases opened per day
- Average investigation time
- Reviewer workload
- System uptime

### Effectiveness KPIs
- Fraud detected (count, value saved)
- False positive rate
- User satisfaction score
- Time to detection

### Compliance KPIs
- Audit trail completeness
- Policy exceptions
- Training completion
- Access review status
