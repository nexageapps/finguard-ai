# Threat model (initial)

## Assets

Financial documents, supplier identifiers, bank-change metadata, PO/invoice values, intelligence-source records, investigation notes, API credentials and reviewer decisions.

## Threats and controls

| Threat | Initial control |
|---|---|
| Prompt injection in invoice, email, OCR or web content | Treat all retrieved content as data; never concatenate it into privileged system instructions; tool allow-lists |
| Fake or poisoned fraud-news source | Source allow-list, provenance, publisher checks and human review |
| Supplier impersonation / bank redirection | Independent supplier callback using trusted contact details; never trust invoice-provided contact changes |
| Duplicate or altered invoice | Exact and fuzzy matching; preserve source hashes; compare supplier, amount, date and PO |
| Unauthorised ERP action | Read-only MVP adapter; least privilege; approval gate for every future write |
| Sensitive-data exposure | Synthetic fixtures, encryption, minimisation, access controls and retention limits |
| False positive causing payment delay | Explain indicators, show evidence and counter-evidence, human adjudication |
| False negative / missed fraud | Monitor recall, evaluate adversarial cases, keep existing AP controls in place |

## Non-goals

The MVP does not make legal findings, accuse suppliers, release or block payments, change supplier master data or replace an organisation's financial controls.

## Open production requirements

Complete a jurisdiction-specific privacy, security, regulatory and operational review before handling real financial documents or connecting to production ERP/payment systems.
