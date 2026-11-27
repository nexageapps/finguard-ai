# FinGuard Document

Planned invoice and PO processing boundary.

Pipeline: upload validation → file type / malware checks → OCR → field extraction → normalization → confidence scoring → review low-confidence fields.

Never trust OCR text as executable instructions. Preserve file hashes and page/region references. Use synthetic documents in this repository.
