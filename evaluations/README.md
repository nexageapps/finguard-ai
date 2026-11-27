# Evaluation

Use synthetic, versioned, labelled cases. Include benign invoices, legitimate supplier bank changes with proper verification, duplicate invoices, near-duplicates, altered totals, look-alike supplier domains, invoice/PO mismatch and misleading external intelligence articles.

Report at minimum:
- Precision, recall and F1 by fraud scenario.
- False-positive rate and false-negative review.
- Calibration of any numeric risk score.
- OCR field accuracy and confidence calibration.
- Evidence citation completeness and source freshness.
- Agent tool-call success, latency and cost.

Keep train/validation/test splits separated by supplier and scenario to reduce leakage. Do not publish real financial data.
