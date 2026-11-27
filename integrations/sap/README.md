# SAP integration boundary

Initial target: read-only SAP S/4HANA sandbox integration for supplier, PO, goods-receipt and invoice context.

Keep connectivity behind an adapter interface and least-privilege technical user. Production writes, vendor master changes and payment actions are out of scope for the MVP. Future write paths require explicit human approval, idempotency, audit logging and separate security review.
