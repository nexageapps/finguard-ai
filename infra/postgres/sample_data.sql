-- Sample Invoice Data for FinGuard AI Demo

-- Insert sample fraud cases
INSERT INTO fraud_cases (id, status, risk_level, created_at, updated_at) VALUES
('a1234567-89ab-cdef-0123-456789abcdef', 'investigating', 'high', NOW() - INTERVAL '2 hours', NOW()),
('b2345678-89ab-cdef-0123-456789abcdef', 'open', 'medium', NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),
('c3456789-89ab-cdef-0123-456789abcdef', 'closed', 'low', NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day'),
('d4567890-89ab-cdef-0123-456789abcdef', 'investigating', 'high', NOW() - INTERVAL '3 hours', NOW()),
('e5678901-89ab-cdef-0123-456789abcdef', 'open', 'low', NOW() - INTERVAL '5 hours', NOW())
ON CONFLICT DO NOTHING;

-- Insert fraud signals for cases
INSERT INTO fraud_signals (case_id, signal_code, severity, evidence, created_at) VALUES
-- Case 1: High risk - Bank change + Amount mismatch
('a1234567-89ab-cdef-0123-456789abcdef', 'BANK_CHANGE_REQUIRES_VERIFICATION', 'high', 
 '{"old_iban": "NZ1234567890", "new_iban": "NZ9876543210", "change_date": "2024-11-28"}', NOW() - INTERVAL '2 hours'),
('a1234567-89ab-cdef-0123-456789abcdef', 'PO_AMOUNT_MISMATCH', 'medium',
 '{"invoice_amount": 15000, "po_amount": 10000, "variance_pct": 50}', NOW() - INTERVAL '2 hours'),

-- Case 2: Medium risk - Duplicate reference
('b2345678-89ab-cdef-0123-456789abcdef', 'POSSIBLE_DUPLICATE', 'high',
 '{"invoice_ref": "INV-2024-567", "original_invoice": "INV-2024-567-PAID", "similarity": 0.95}', NOW() - INTERVAL '1 day'),

-- Case 3: Low risk - Closed, no issues
('c3456789-89ab-cdef-0123-456789abcdef', 'PO_MATCH_OK', 'low',
 '{"invoice_amount": 10000, "po_amount": 10000, "variance_pct": 0}', NOW() - INTERVAL '2 days'),

-- Case 4: High risk - Suspicious supplier
('d4567890-89ab-cdef-0123-456789abcdef', 'SUSPICIOUS_SUPPLIER_PATTERN', 'high',
 '{"supplier_id": "SUP-999999", "flags": ["new_supplier", "high_value_first_invoice", "offshore_bank"]}', NOW() - INTERVAL '3 hours'),
('d4567890-89ab-cdef-0123-456789abcdef', 'PO_AMOUNT_MISMATCH', 'medium',
 '{"invoice_amount": 25000, "po_amount": 20000, "variance_pct": 25}', NOW() - INTERVAL '3 hours')
ON CONFLICT DO NOTHING;

-- Insert intelligence sources (fraud advisories)
INSERT INTO intelligence_sources (publisher, canonical_url, jurisdiction, published_at, retrieved_at, source_type, content_hash) VALUES
('CERT NZ', 'https://www.cert.govt.nz/business/guides/invoice-fraud-warning', 'NZ', '2024-11-01', NOW(), 'advisory', 'hash_cert_nz_001'),
('Scamwatch AU', 'https://www.scamwatch.gov.au/types-of-scams/buying-or-selling/invoice-scams', 'AU', '2024-10-15', NOW(), 'advisory', 'hash_scamwatch_001'),
('FBI IC3', 'https://www.ic3.gov/Media/Y2024/PSA240328', 'US', '2024-09-20', NOW(), 'alert', 'hash_fbi_ic3_001')
ON CONFLICT (canonical_url) DO NOTHING;

-- Display summary
SELECT 
    'Fraud Cases' as entity,
    COUNT(*) as count
FROM fraud_cases
UNION ALL
SELECT 
    'Fraud Signals' as entity,
    COUNT(*) as count
FROM fraud_signals
UNION ALL
SELECT 
    'Intelligence Sources' as entity,
    COUNT(*) as count
FROM intelligence_sources;

-- Show sample case details
SELECT 
    fc.id as case_id,
    fc.status,
    fc.risk_level,
    COUNT(fs.id) as signal_count,
    fc.created_at
FROM fraud_cases fc
LEFT JOIN fraud_signals fs ON fc.id = fs.case_id
GROUP BY fc.id, fc.status, fc.risk_level, fc.created_at
ORDER BY fc.created_at DESC;
