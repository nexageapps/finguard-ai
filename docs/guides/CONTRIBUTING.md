# Contributing

Thanks for helping improve FinGuard AI.

## Principles

- Keep modules small, typed and independently testable.
- Prefer deterministic, inspectable checks for transactional rules.
- Preserve provenance for every intelligence claim.
- Never commit real invoices, bank details, customer records, credentials or production logs.
- Add synthetic test cases for each new detection feature.
- Document false-positive and false-negative implications.

## Local workflow

```bash
pip install -e ".[dev]"
ruff check .
pytest
```

For agent changes, include graph tests, tool-contract tests and evaluation examples. For model changes, document dataset provenance, leakage controls, metrics and limitations.
