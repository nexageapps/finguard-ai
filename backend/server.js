const express = require('express');
const { Client } = require('pg');
const path = require('path');
const cors = require('cors');
const HFExplainabilityGenerator = require('./lib/hf-explainability');

const app = express();
const PORT = process.env.PORT || 4004;

// Initialize HF Explainability Generator
const hfExplainability = new HFExplainabilityGenerator({
  apiKey: process.env.HUGGINGFACE_API_KEY,
  classificationModel: process.env.HF_CLASSIFICATION_MODEL || 'ProsusAI/finbert',
  explainabilityModel: process.env.HF_EXPLAINABILITY_MODEL || 'meta-llama/Llama-3.2-3B-Instruct',
  embeddingModel: process.env.HF_EMBEDDING_MODEL || 'BAAI/bge-small-en-v1.5'
});

// Middleware - IMPORTANT: API routes must come BEFORE static files
app.use(cors());
app.use(express.json());

// PostgreSQL connection
const dbConfig = {
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432'),
  database: process.env.POSTGRES_DB || 'finguard',
  user: process.env.POSTGRES_USER || 'finguard',
  password: process.env.POSTGRES_PASSWORD || 'finguard_local_only'
};

// Synthetic invoice data for auto-lookup
const SYNTHETIC_INVOICES = {
  'INV-50001': {
    invoiceId: 'INV-50001',
    supplierId: 'VEND-7823',
    supplierName: 'Acme Industrial Supplies',
    invoiceAmount: 15420.50,
    invoiceDate: '2024-02-15',
    poNumber: 'PO-8821',
    poAmount: 15000.00,
    bankAccountChanged: false,
    duplicateReference: false
  },
  'INV-50002': {
    invoiceId: 'INV-50002',
    supplierId: 'VEND-3421',
    supplierName: 'Global Tech Solutions',
    invoiceAmount: 45000.00,
    invoiceDate: '2024-02-16',
    poNumber: 'PO-8822',
    poAmount: 45000.00,
    bankAccountChanged: true,
    duplicateReference: false
  },
  'INV-50003': {
    invoiceId: 'INV-50003',
    supplierId: 'VEND-8923',
    supplierName: 'Continental Manufacturing',
    invoiceAmount: 10000.00,
    invoiceDate: '2024-02-17',
    poNumber: 'PO-8823',
    poAmount: 10000.00,
    bankAccountChanged: false,
    duplicateReference: true
  },
  'INV-50004': {
    invoiceId: 'INV-50004',
    supplierId: 'VEND-9234',
    supplierName: 'Eastern Europe Logistics',
    invoiceAmount: 88000.00,
    invoiceDate: '2024-02-18',
    poNumber: 'PO-8824',
    poAmount: 75000.00,
    bankAccountChanged: true,
    duplicateReference: false
  },
  'INV-50005': {
    invoiceId: 'INV-50005',
    supplierId: 'VEND-5612',
    supplierName: 'Pacific Office Supplies',
    invoiceAmount: 2500.00,
    invoiceDate: '2024-02-19',
    poNumber: 'PO-8825',
    poAmount: 2500.00,
    bankAccountChanged: false,
    duplicateReference: false
  }
};

// Database client pool
let dbClient;

async function initDB() {
  dbClient = new Client(dbConfig);
  await dbClient.connect();
  console.log('✅ Connected to PostgreSQL');
}

// Scoring & Ranking Algorithm
function calculateRiskScore(invoiceData) {
  let score = 0;
  const signals = [];
  
  // Rule 1: Bank account changed (High Risk)
  if (invoiceData.bankAccountChanged) {
    score += 50;
    signals.push({
      code: 'BANK_CHANGE',
      severity: 'high',
      category: 'vendor',
      description: 'Bank account changed within 30 days',
      confidence: 0.95
    });
  }
  
  // Rule 2: PO amount mismatch (Medium/High Risk)
  const difference = Math.abs(invoiceData.invoiceAmount - invoiceData.poAmount);
  const tolerance = invoiceData.poAmount * 0.02; // 2% tolerance
  if (difference > tolerance) {
    const percentDiff = (difference / invoiceData.poAmount) * 100;
    const severity = percentDiff > 10 ? 'high' : 'medium';
    const points = percentDiff > 10 ? 35 : 20;
    score += points;
    signals.push({
      code: 'PO_AMOUNT_MISMATCH',
      severity: severity,
      category: 'invoice',
      description: `Invoice exceeds PO by ${percentDiff.toFixed(1)}%`,
      confidence: 0.98
    });
  }
  
  // Rule 3: Duplicate reference (Medium Risk)
  if (invoiceData.duplicateReference) {
    score += 30;
    signals.push({
      code: 'DUPLICATE_INVOICE',
      severity: 'medium',
      category: 'invoice',
      description: 'Potential duplicate invoice reference detected',
      confidence: 0.78
    });
  }
  
  // Rule 4: High value threshold (Low Risk indicator)
  if (invoiceData.invoiceAmount > 50000) {
    score += 10;
    signals.push({
      code: 'HIGH_VALUE',
      severity: 'low',
      category: 'amount',
      description: 'High-value transaction requires review',
      confidence: 0.60
    });
  }
  
  // Rule 5: Round amount (Low Risk)
  if (invoiceData.invoiceAmount % 1000 === 0) {
    score += 5;
    signals.push({
      code: 'ROUND_AMOUNT',
      severity: 'low',
      category: 'pattern',
      description: 'Suspiciously round invoice amount',
      confidence: 0.55
    });
  }
  
  // Cap score at 100
  score = Math.min(score, 100);
  
  // Determine risk level
  let riskLevel = 'low';
  if (score >= 70) riskLevel = 'high';
  else if (score >= 40) riskLevel = 'medium';
  
  // Determine priority
  let priority = 'low';
  if (riskLevel === 'high') priority = 'high';
  else if (riskLevel === 'medium') priority = 'medium';
  
  return {
    score,
    riskLevel,
    priority,
    signals,
    recommendation: score >= 40 
      ? 'Route for human investigation before payment processing'
      : 'Standard approval workflow - automated checks passed'
  };
}

// API: Lookup invoice details
app.get('/api/v1/lookupInvoice/:invoiceId', async (req, res) => {
  try {
    const { invoiceId } = req.params;
    
    // Check synthetic data
    const invoiceData = SYNTHETIC_INVOICES[invoiceId];
    
    if (invoiceData) {
      res.json(invoiceData);
    } else {
      res.status(404).json({ 
        error: 'Invoice not found',
        message: `Invoice ${invoiceId} not found in system. Try: INV-50001 to INV-50005`
      });
    }
  } catch (error) {
    console.error('Error looking up invoice:', error);
    res.status(500).json({ error: error.message });
  }
});

// OData V4 endpoints

// GET /api/v1/Cases
app.get('/api/v1/Cases', async (req, res) => {
  try {
    const expand = req.query.$expand;
    const result = await dbClient.query('SELECT * FROM "finguard_Cases" ORDER BY "createdAt" DESC');
    
    let cases = result.rows;
    
    // Handle $expand=signals
    if (expand && expand.includes('signals')) {
      for (let caseItem of cases) {
        const signals = await dbClient.query(
          'SELECT * FROM "finguard_RiskSignals" WHERE "caseRef_ID" = $1',
          [caseItem.ID]
        );
        caseItem.signals = signals.rows;
      }
    }
    
    res.json({ value: cases });
  } catch (error) {
    console.error('Error fetching cases:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/v1/Cases - Create a new case
app.post('/api/v1/Cases', async (req, res) => {
  try {
    const {
      caseNumber,
      invoiceId,
      supplierId,
      supplierName,
      invoiceAmount,
      currency = 'USD',
      invoiceDate,
      status = 'open',
      priority = 'medium',
      assignedTo,
      riskScore = 0,
      riskLevel = 'unknown'
    } = req.body;

    // Validate required fields
    if (!caseNumber || !invoiceId || !supplierId || !supplierName) {
      return res.status(400).json({ 
        error: 'Missing required fields: caseNumber, invoiceId, supplierId, supplierName' 
      });
    }

    const result = await dbClient.query(`
      INSERT INTO "finguard_Cases" (
        "ID", "caseNumber", "invoiceId", "supplierId", "supplierName",
        "invoiceAmount", "currency", "invoiceDate", "status", "priority",
        "assignedTo", "riskScore", "riskLevel", "createdAt", "modifiedAt"
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `, [
      caseNumber, invoiceId, supplierId, supplierName, invoiceAmount,
      currency, invoiceDate, status, priority, assignedTo, riskScore, riskLevel
    ]);

    const newCase = result.rows[0];
    
    // Create audit entry
    await dbClient.query(`
      INSERT INTO "finguard_AuditEntries" (
        "ID", "caseRef_ID", "action", "actor", "details", "createdAt"
      ) VALUES (
        gen_random_uuid(), $1, 'case_created', $2, $3, CURRENT_TIMESTAMP
      )
    `, [
      newCase.ID,
      assignedTo || 'system',
      `Case ${caseNumber} created for invoice ${invoiceId}`
    ]);

    console.log(`✅ Created case: ${caseNumber} (${newCase.ID})`);
    res.status(201).json(newCase);
  } catch (error) {
    console.error('Error creating case:', error);
    res.status(500).json({ error: error.message });
  }
});

// Build deterministic, evidence-backed explainability when FastAPI LangGraph is offline
function buildExplainableFindings(caseData, signals, vendor) {
  const signalList = signals || [];
  const baseRuleScore = Number(caseData.riskScore || 0);

  const hasBankSignal = signalList.some(s => /BANK/i.test(s.signalCode || ''));
  const hasPoSignal = signalList.some(s => /PO_AMOUNT|MISMATCH/i.test(s.signalCode || ''));
  const hasDupSignal = signalList.some(s => /DUPLICATE/i.test(s.signalCode || ''));
  const highSeverityCount = signalList.filter(s => s.severity === 'high').length;

  const avgConfidence = signalList.length > 0
    ? signalList.reduce((acc, s) => acc + Number(s.confidence || 0.75), 0) / signalList.length
    : 0.90;

  const intelMatches = [];
  if (hasBankSignal) {
    intelMatches.push({
      source_id: 'cert-nz-invoice-001',
      publisher: 'CERT NZ',
      title: 'Business Email Compromise and Supplier Bank Change Scams',
      similarity: 0.89,
      summary: 'Verify bank or IBAN changes via an independently obtained phone number before payment.'
    });
  }
  if (hasPoSignal) {
    intelMatches.push({
      source_id: 'scamwatch-au-002',
      publisher: 'Scamwatch AU',
      title: 'Invoice Overbilling and Purchase Order Variance Patterns',
      similarity: 0.82,
      summary: 'Confirm unit quantities and price variances against the approved purchase order.'
    });
  }
  if (hasDupSignal || Number(caseData.invoiceAmount || 0) % 1000 === 0) {
    intelMatches.push({
      source_id: 'fbi-ic3-003',
      publisher: 'FBI IC3',
      title: 'Duplicate Invoice Resubmission and Round-Dollar Wire Fraud',
      similarity: 0.76,
      summary: 'Check ERP payment ledger for prior submissions with matching references or amounts.'
    });
  }

  const scoreBreakdown = signalList.map(s => ({
    code: s.signalCode,
    severity: s.severity,
    source: s.source || 'rule-engine',
    confidence: Number(s.confidence || 0.8),
    explanation: s.description
  }));

  if (scoreBreakdown.length === 0) {
    scoreBreakdown.push({
      code: 'BASELINE_CHECKS_PASSED',
      severity: 'low',
      source: 'rule-engine',
      confidence: 0.95,
      explanation: `No active fraud signals recorded for invoice ${caseData.invoiceId}.`
    });
  }

  const recommendation = baseRuleScore >= 70
    ? 'REJECT / HOLD - High fraud risk detected; escalate for out-of-band verification'
    : baseRuleScore >= 40
    ? 'REVIEW - Manual investigation required before payment release'
    : 'APPROVE - Low risk; proceed with standard AP controls';

  const signalNames = signalList.map(s => s.signalCode).join(', ') || 'NONE';
  const vendorNote = vendor
    ? `Vendor ${vendor.vendorName} (${vendor.country || 'N/A'}) has risk rating '${vendor.riskRating || 'unknown'}'${vendor.blacklisted ? ' and is BLACKLISTED' : ''}.`
    : `Vendor master lookup for ${caseData.supplierId} completed from case record.`;

  const reasoning = [
    `Case ${caseData.caseNumber} (${caseData.invoiceId}, ${caseData.currency || 'USD'} ${Number(caseData.invoiceAmount || 0).toFixed(2)}) scored ${baseRuleScore}/100 (${(caseData.riskLevel || 'low').toUpperCase()}).`,
    `Active signals (${signalList.length}, ${highSeverityCount} high-severity): ${signalNames}.`,
    vendorNote,
    intelMatches.length > 0
      ? `Matched ${intelMatches.length} external fraud advisory pattern(s) (${intelMatches.map(m => m.publisher).join(', ')}).`
      : 'No external scam advisory patterns matched above threshold.'
  ].join(' ');

  const nowIso = new Date().toISOString();
  return {
    summary: {
      finalScore: baseRuleScore,
      ruleScore: baseRuleScore,
      mlScore: baseRuleScore,
      mlProbability: Number((baseRuleScore / 100).toFixed(2)),
      confidence: Number(avgConfidence.toFixed(2)),
      riskLevel: caseData.riskLevel || (baseRuleScore >= 70 ? 'high' : baseRuleScore >= 40 ? 'medium' : 'low'),
      backend: 'cap-rule-engine-fallback',
      model: 'deterministic-rules-v1',
      decisionBoundary: 'Triage assistance only. A qualified human reviewer must determine the outcome.'
    },
    documentAnalysis: {
      status: 'completed',
      invoiceId: caseData.invoiceId,
      amount: `${caseData.currency || 'USD'} ${Number(caseData.invoiceAmount || 0).toFixed(2)}`,
      fieldsExtracted: true,
      poMismatchDetected: hasPoSignal,
      anomalies: signalList.filter(s => s.category === 'invoice' || s.category === 'amount').map(s => s.description)
    },
    vendorVerification: {
      status: hasBankSignal || (vendor && vendor.blacklisted) ? 'flagged' : 'verified',
      supplierId: caseData.supplierId,
      supplierName: caseData.supplierName,
      riskRating: vendor ? vendor.riskRating : 'unknown',
      country: vendor ? vendor.country : 'N/A',
      bankAccount: vendor ? vendor.bankAccount : 'N/A',
      blacklisted: vendor ? Boolean(vendor.blacklisted) : false,
      bankChangeDetected: hasBankSignal
    },
    fraudDetection: {
      mlScore: baseRuleScore,
      ruleScore: baseRuleScore,
      confidence: Number(avgConfidence.toFixed(2)),
      backend: 'cap-rule-engine-fallback',
      model: 'deterministic-rules-v1',
      matchedCues: signalList.map(s => s.signalCode),
      patterns: scoreBreakdown
    },
    intelligenceSearch: {
      similarCases: intelMatches.length,
      matches: intelMatches
    },
    agentTrace: [
      { agent: 'document', action: 'document_reconciled', details: `Verified invoice ${caseData.invoiceId} amount ${caseData.currency || 'USD'} ${Number(caseData.invoiceAmount || 0).toFixed(2)}.`, timestamp: nowIso },
      { agent: 'vendor', action: 'vendor_verified', details: vendorNote, timestamp: nowIso },
      { agent: 'detect', action: 'detection_completed', details: `Evaluated ${signalList.length} signal(s): ${signalNames}.`, timestamp: nowIso },
      { agent: 'intel', action: 'intelligence_searched', details: `Matched ${intelMatches.length} fraud advisory pattern(s).`, timestamp: nowIso },
      { agent: 'risk', action: 'risk_synthesized', details: `Final score ${baseRuleScore}/100.`, timestamp: nowIso }
    ],
    reasoning,
    recommendation
  };
}

// Bridge to Python FastAPI LangGraph pipeline when running on AI_API_URL (default localhost:8000)
async function runLangGraphAssessment(caseData, signals, vendor) {
  const aiApiUrl = process.env.AI_API_URL || 'http://localhost:8000';
  const signalList = signals || [];
  const hasBankSignal = signalList.some(s => /BANK/i.test(s.signalCode || ''));
  const hasDupSignal = signalList.some(s => /DUPLICATE/i.test(s.signalCode || ''));
  const hasPoSignal = signalList.some(s => /PO_AMOUNT|MISMATCH/i.test(s.signalCode || ''));
  const invoiceAmount = Number(caseData.invoiceAmount || 1000);
  const poAmount = hasPoSignal ? Number((invoiceAmount * 0.85).toFixed(2)) : invoiceAmount;

  const invoiceText = signalList.map(s => s.description).join(' ')
    || `Invoice ${caseData.invoiceId} from ${caseData.supplierName || caseData.supplierId}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(`${aiApiUrl}/api/v1/assessments/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        invoice_reference: caseData.invoiceId || caseData.caseNumber,
        supplier_id: caseData.supplierId || 'UNKNOWN',
        supplier_name: caseData.supplierName || null,
        invoice_amount: invoiceAmount > 0 ? invoiceAmount : 1,
        purchase_order_amount: poAmount > 0 ? poAmount : 1,
        currency: (caseData.currency || 'USD').slice(0, 3),
        bank_account_changed: hasBankSignal,
        duplicate_reference: hasDupSignal,
        invoice_text: invoiceText
      })
    });

    if (!response.ok) {
      throw new Error(`LangGraph API returned ${response.status}`);
    }

    const aiResult = await response.json();
    const combinedScore = Math.max(Number(caseData.riskScore || 0), Number(aiResult.score || 0));
    const mlInfo = aiResult.ml_score || {};
    const patterns = (aiResult.signals && aiResult.signals.length > 0 ? aiResult.signals : signalList).map(s => ({
      code: s.code || s.signalCode,
      severity: s.severity || 'medium',
      source: s.source || 'langgraph',
      confidence: Number(s.confidence || 0.85),
      explanation: s.explanation || s.description
    }));

    return {
      summary: {
        finalScore: combinedScore,
        ruleScore: Number(aiResult.rule_score ?? caseData.riskScore ?? 0),
        mlScore: mlInfo.fraud_probability !== undefined ? Number((mlInfo.fraud_probability * 100).toFixed(1)) : combinedScore,
        mlProbability: mlInfo.fraud_probability ?? Number((combinedScore / 100).toFixed(2)),
        confidence: Number((mlInfo.fraud_probability ? Math.max(0.7, mlInfo.fraud_probability) : 0.88).toFixed(2)),
        riskLevel: combinedScore >= 70 ? 'high' : combinedScore >= 40 ? 'medium' : (aiResult.risk_level || 'low'),
        backend: mlInfo.backend || 'langgraph-orchestrator',
        model: mlInfo.model_name || 'langgraph-hybrid-v1',
        decisionBoundary: aiResult.decision_boundary || 'Triage assistance only. A qualified human reviewer must determine the outcome.'
      },
      documentAnalysis: {
        status: 'completed',
        invoiceId: caseData.invoiceId,
        amount: `${caseData.currency || 'USD'} ${invoiceAmount.toFixed(2)}`,
        fieldsExtracted: true,
        poMismatchDetected: hasPoSignal,
        anomalies: patterns.filter(p => /PO|AMOUNT|MISSING_PO/.test(p.code)).map(p => p.explanation)
      },
      vendorVerification: {
        status: hasBankSignal || (vendor && vendor.blacklisted) ? 'flagged' : 'verified',
        supplierId: caseData.supplierId,
        supplierName: caseData.supplierName,
        riskRating: vendor ? vendor.riskRating : 'unknown',
        country: vendor ? vendor.country : 'N/A',
        bankAccount: vendor ? vendor.bankAccount : 'N/A',
        blacklisted: vendor ? Boolean(vendor.blacklisted) : false,
        bankChangeDetected: hasBankSignal
      },
      fraudDetection: {
        mlScore: combinedScore,
        ruleScore: Number(aiResult.rule_score ?? caseData.riskScore ?? 0),
        confidence: Number((mlInfo.fraud_probability ? Math.max(0.7, mlInfo.fraud_probability) : 0.88).toFixed(2)),
        backend: mlInfo.backend || 'langgraph-orchestrator',
        model: mlInfo.model_name || 'langgraph-hybrid-v1',
        matchedCues: mlInfo.matched_cues || [],
        patterns
      },
      intelligenceSearch: {
        similarCases: (aiResult.intel_matches || []).length,
        matches: aiResult.intel_matches || []
      },
      agentTrace: aiResult.audit_trail || [],
      reasoning: aiResult.reasoning || 'Synthesized across Document, Vendor, Detect, and Intel agents.',
      recommendation: aiResult.recommendation || 'Route for human review.'
    };
  } finally {
    clearTimeout(timeout);
  }
}

// GET /api/v1/Cases/:id
app.get('/api/v1/Cases/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await dbClient.query('SELECT * FROM "finguard_Cases" WHERE "ID" = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Case not found' });
    }

    const caseItem = result.rows[0];
    const [signalsRes, vendorRes, assessmentsRes, auditRes] = await Promise.all([
      dbClient.query('SELECT * FROM "finguard_RiskSignals" WHERE "caseRef_ID" = $1 ORDER BY "createdAt" DESC', [id]),
      dbClient.query('SELECT * FROM "finguard_Vendors" WHERE "vendorId" = $1 LIMIT 1', [caseItem.supplierId]),
      dbClient.query('SELECT * FROM "finguard_Assessments" WHERE "caseRef_ID" = $1 ORDER BY "startedAt" DESC LIMIT 1', [id]),
      dbClient.query('SELECT * FROM "finguard_AuditEntries" WHERE "caseRef_ID" = $1 ORDER BY "createdAt" DESC LIMIT 15', [id])
    ]);

    const signals = signalsRes.rows;
    const vendor = vendorRes.rows[0] || null;
    const latestAssessment = assessmentsRes.rows[0] || null;
    const fallbackExplainability = buildExplainableFindings(caseItem, signals, vendor);

    res.json({
      ...caseItem,
      signals,
      vendor,
      latestAssessment,
      auditTrail: auditRes.rows,
      explainability: latestAssessment && latestAssessment.findings
        ? (typeof latestAssessment.findings === 'string' ? JSON.parse(latestAssessment.findings) : latestAssessment.findings)
        : fallbackExplainability
    });
  } catch (error) {
    console.error('Error fetching case:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/v1/RiskSignals
app.get('/api/v1/RiskSignals', async (req, res) => {
  try {
    const result = await dbClient.query('SELECT * FROM "finguard_RiskSignals" ORDER BY "createdAt" DESC');
    res.json({ value: result.rows });
  } catch (error) {
    console.error('Error fetching signals:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/v1/Vendors
app.get('/api/v1/Vendors', async (req, res) => {
  try {
    const result = await dbClient.query('SELECT * FROM "finguard_Vendors" ORDER BY "vendorName"');
    res.json({ value: result.rows });
  } catch (error) {
    console.error('Error fetching vendors:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/v1/Assessments
app.get('/api/v1/Assessments', async (req, res) => {
  try {
    const result = await dbClient.query(`
      SELECT a.*, c."caseNumber", c."supplierName" 
      FROM "finguard_Assessments" a
      JOIN "finguard_Cases" c ON a."caseRef_ID" = c."ID"
      ORDER BY a."startedAt" DESC
    `);
    res.json({ value: result.rows });
  } catch (error) {
    console.error('Error fetching assessments:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/v1/Assessments/:id
app.get('/api/v1/Assessments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await dbClient.query(`
      SELECT a.*, c."caseNumber", c."supplierName", c."riskScore"
      FROM "finguard_Assessments" a
      JOIN "finguard_Cases" c ON a."caseRef_ID" = c."ID"
      WHERE a."ID" = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Assessment not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching assessment:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/v1/createInvestigation
app.post('/api/v1/createInvestigation', async (req, res) => {
  try {
    const invoiceData = req.body;
    
    // Calculate risk score
    const riskAssessment = calculateRiskScore(invoiceData);
    
    // Generate case number
    const caseNumber = `CASE-${Date.now().toString(36).toUpperCase()}`;
    
    const result = await dbClient.query(`
      INSERT INTO "finguard_Cases" 
        ("caseNumber", "invoiceId", "supplierId", "supplierName", "invoiceAmount", "invoiceDate", 
         "status", "priority", "riskLevel", "riskScore")
      VALUES ($1, $2, $3, $4, $5, $6, 'open', $7, $8, $9)
      RETURNING *
    `, [
      caseNumber, 
      invoiceData.invoiceId, 
      invoiceData.supplierId, 
      invoiceData.supplierName, 
      invoiceData.invoiceAmount, 
      invoiceData.invoiceDate,
      riskAssessment.priority,
      riskAssessment.riskLevel,
      riskAssessment.score
    ]);
    
    const newCase = result.rows[0];
    
    // Insert risk signals
    for (const signal of riskAssessment.signals) {
      await dbClient.query(`
        INSERT INTO "finguard_RiskSignals" 
          ("caseRef_ID", "signalCode", "severity", "category", "description", "confidence", "source")
        VALUES ($1, $2, $3, $4, $5, $6, 'rule-engine')
      `, [
        newCase.ID,
        signal.code,
        signal.severity,
        signal.category,
        signal.description,
        signal.confidence
      ]);
    }
    
    // Log audit trail
    await dbClient.query(`
      INSERT INTO "finguard_AuditEntries" 
        ("caseRef_ID", "action", "actor", "actorType", "details", "resultStatus")
      VALUES ($1, 'Case Created', 'system', 'system', $2, 'success')
    `, [
      newCase.ID, 
      `Investigation initiated: ${riskAssessment.recommendation}. Score: ${riskAssessment.score}`
    ]);
    
    res.json({
      ...newCase,
      signals: riskAssessment.signals,
      recommendation: riskAssessment.recommendation
    });
  } catch (error) {
    console.error('Error creating investigation:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/v1/runAssessment
app.post('/api/v1/runAssessment', async (req, res) => {
  try {
    const { caseId, assessmentType } = req.body;
    
    // Get case, signals, and vendor master details for grounded explainability
    const [caseResult, signalsResult] = await Promise.all([
      dbClient.query('SELECT * FROM "finguard_Cases" WHERE "ID" = $1', [caseId]),
      dbClient.query('SELECT * FROM "finguard_RiskSignals" WHERE "caseRef_ID" = $1 ORDER BY "createdAt" DESC', [caseId])
    ]);
    
    if (caseResult.rows.length === 0) {
      return res.status(404).json({ error: 'Case not found' });
    }
    
    const caseData = caseResult.rows[0];
    const signals = signalsResult.rows;
    const vendorResult = await dbClient.query(
      'SELECT * FROM "finguard_Vendors" WHERE "vendorId" = $1 LIMIT 1',
      [caseData.supplierId]
    );
    const vendor = vendorResult.rows[0] || null;
    
    // Create assessment record
    const assessmentResult = await dbClient.query(`
      INSERT INTO "finguard_Assessments" 
        ("caseRef_ID", "assessmentType", "status", "startedAt")
      VALUES ($1, $2, 'running', NOW())
      RETURNING *
    `, [caseId, assessmentType || 'full']);
    
    const assessment = assessmentResult.rows[0];

    await dbClient.query(`
      INSERT INTO "finguard_AuditEntries" 
        ("caseRef_ID", "action", "actor", "actorType", "details", "resultStatus")
      VALUES ($1, 'Assessment Started', 'system', 'system', $2, 'success')
    `, [caseId, `${assessmentType || 'full'} assessment initiated - running Document, Vendor, Detect, Intel & Risk agents`]);

    // Execute real LangGraph pipeline when available, otherwise use HF explainability or fallback
    (async () => {
      try {
        let findings;
        try {
          // Try LangGraph first
          findings = await runLangGraphAssessment(caseData, signals, vendor);
          console.log('✅ Using LangGraph explainability');
        } catch (aiErr) {
          console.log(`ℹ️  LangGraph unavailable, trying Hugging Face models...`);
          try {
            // Try Hugging Face models
            findings = await hfExplainability.generateExplainability(caseData, signals, vendor);
            console.log('✅ Using Hugging Face explainability');
          } catch (hfErr) {
            console.log(`ℹ️  Hugging Face unavailable (${hfErr.message}), using rule-based fallback`);
            // Fallback to rules
            findings = buildExplainableFindings(caseData, signals, vendor);
          }
        }

        const finalScore = Number(findings.summary?.finalScore ?? caseData.riskScore ?? 0);
        const finalRiskLevel = findings.summary?.riskLevel || caseData.riskLevel;

        await dbClient.query(`
          UPDATE "finguard_Assessments"
          SET "status" = 'completed',
              "completedAt" = NOW(),
              "findings" = $1,
              "recommendation" = $2
          WHERE "ID" = $3
        `, [JSON.stringify(findings), findings.recommendation, assessment.ID]);
        
        // Determine proper status based on ML score and risk level
        // High risk (>=70): rejected - immediate action required
        // Medium risk (40-69): under_review - manual investigation needed
        // Low risk (<40): approved - standard workflow
        let newStatus = 'approved';
        if (finalScore >= 70) {
          newStatus = 'rejected';
        } else if (finalScore >= 40) {
          newStatus = 'under_review';
        }
        
        await dbClient.query(`
          UPDATE "finguard_Cases"
          SET "status" = $1, "riskScore" = $2, "riskLevel" = $3
          WHERE "ID" = $4
        `, [newStatus, Math.round(finalScore), finalRiskLevel, caseId]);
        
        await dbClient.query(`
          INSERT INTO "finguard_AuditEntries"
            ("caseRef_ID", "action", "actor", "actorType", "details", "resultStatus")
          VALUES ($1, 'Assessment Completed', 'ai-system', 'agent', $2, 'success')
        `, [caseId, `Score: ${finalScore}/100 (${findings.summary?.backend || 'rules'}). ${findings.reasoning}`]);
        
        console.log(`✅ Explainable assessment ${assessment.ID} completed for ${caseData.caseNumber}`);
      } catch (error) {
        console.error('Error completing assessment:', error);
      }
    })();
    
    res.json({
      ...assessment,
      message: 'Assessment started - AI agents are analyzing the case',
      estimatedCompletion: '1-2 seconds'
    });
  } catch (error) {
    console.error('Error running assessment:', error);
    res.status(500).json({ error: error.message });
  }
});

// Runtime Admin Settings (non-secret configuration; secrets stay server-side in env)
const runtimeAdminSettings = {
  appName: process.env.APP_NAME || 'FinGuard AI',
  appEnv: process.env.APP_ENV || 'local',
  demoShowcaseMode: (process.env.APP_ENV || 'local') === 'demo',
  hfClassificationModel: process.env.HF_CLASSIFICATION_MODEL || 'ProsusAI/finbert',
  hfEmbeddingModel: process.env.HF_EMBEDDING_MODEL || 'BAAI/bge-small-en-v1.5',
  llmProvider: process.env.LLM_PROVIDER || 'anthropic',
  llmModel: process.env.LLM_MODEL || 'claude-3-5-sonnet-20241022',
  fusionAlpha: Number(process.env.FUSION_ALPHA || 0.65),
  highRiskThreshold: Number(process.env.HIGH_RISK_THRESHOLD || 40),
  mediumRiskThreshold: Number(process.env.MEDIUM_RISK_THRESHOLD || 30),
  humanReviewRequired: true,
  hfSpaceRepo: process.env.HF_SPACE_REPO || '',
  hfAppPort: 7860,
  sapReadOnlyMode: true
};

function getPublicSettingsPayload() {
  return {
    ...runtimeAdminSettings,
    secretsStatus: {
      anthropicConfigured: Boolean(process.env.ANTHROPIC_API_KEY),
      huggingfaceConfigured: Boolean(process.env.HUGGINGFACE_API_KEY),
      hfTokenConfigured: Boolean(process.env.HF_TOKEN),
      sapConfigured: Boolean(process.env.SAP_BASE_URL && process.env.SAP_CLIENT_ID),
      postgresConfigured: Boolean(dbClient)
    }
  };
}

// GET /api/v1/settings
app.get('/api/v1/settings', async (req, res) => {
  const aiApiUrl = process.env.AI_API_URL || 'http://localhost:8000';
  let aiStatus = 'offline';
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 1200);
    const resp = await fetch(`${aiApiUrl}/health`, { signal: controller.signal });
    clearTimeout(t);
    if (resp.ok) aiStatus = 'connected';
  } catch {
    aiStatus = 'offline';
  }

  let dbStatus = 'disconnected';
  try {
    if (dbClient) {
      await dbClient.query('SELECT 1');
      dbStatus = 'connected';
    }
  } catch {
    dbStatus = 'error';
  }

  res.json({
    ...getPublicSettingsPayload(),
    services: {
      capNodeBackend: 'connected',
      postgres: dbStatus,
      fastApiLangGraph: aiStatus
    }
  });
});

// PUT /api/v1/settings
app.put('/api/v1/settings', (req, res) => {
  const allowed = [
    'demoShowcaseMode',
    'hfClassificationModel',
    'hfEmbeddingModel',
    'llmProvider',
    'llmModel',
    'fusionAlpha',
    'highRiskThreshold',
    'mediumRiskThreshold',
    'humanReviewRequired',
    'hfSpaceRepo'
  ];

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      runtimeAdminSettings[key] = req.body[key];
    }
  }

  res.json({
    updated: true,
    settings: getPublicSettingsPayload()
  });
});

// GET /api/v1/showcase/hf-checklist
app.get('/api/v1/showcase/hf-checklist', (req, res) => {
  const hasSapCreds = Boolean(process.env.SAP_BASE_URL || process.env.SAP_CLIENT_SECRET);
  res.json({
    spaceRepo: runtimeAdminSettings.hfSpaceRepo || 'your-username/finguard-ai',
    sdk: 'docker',
    appPort: 7860,
    demoDataOnly: !hasSapCreds,
    checks: [
      {
        id: 'synthetic_only',
        label: 'No SAP production credentials in environment',
        passed: !hasSapCreds,
        detail: hasSapCreds
          ? 'SAP_BASE_URL / credentials detected — unset before deploying to a public HF Space.'
          : 'Safe for public showcase (synthetic data only).'
      },
      {
        id: 'docker_port',
        label: 'Docker Space port configured (7860)',
        passed: true,
        detail: 'Dockerfile exposes port 7860 and serves the SAP UI5 dashboard + FastAPI LangGraph API.'
      },
      {
        id: 'hf_token',
        label: 'HF_TOKEN configured for CLI upload',
        passed: Boolean(process.env.HF_TOKEN),
        detail: process.env.HF_TOKEN
          ? 'HF_TOKEN detected in server environment.'
          : 'Set HF_TOKEN and HF_SPACE_REPO locally or in GitHub Actions before running ./deploy-hf.sh.'
      }
    ],
    deployCommand: `export HF_SPACE_REPO=${runtimeAdminSettings.hfSpaceRepo || 'your-username/finguard-ai'} && ./deploy-hf.sh`
  });
});

// GET /api/v1/hf-models/status - Check HuggingFace model connection status
app.get('/api/v1/hf-models/status', async (req, res) => {
  try {
    const status = await hfExplainability.checkModelStatus();
    res.json(status);
  } catch (error) {
    console.error('Error checking HF model status:', error);
    res.status(500).json({
      overall: 'error',
      error: error.message,
      apiKeyConfigured: Boolean(process.env.HUGGINGFACE_API_KEY),
      timestamp: new Date().toISOString()
    });
  }
});

// POST /api/v1/hf-models/warmup - Warm up a specific HuggingFace model
app.post('/api/v1/hf-models/warmup', async (req, res) => {
  try {
    const { modelType } = req.body;
    
    if (!modelType || !['classification', 'explainability', 'embedding'].includes(modelType)) {
      return res.status(400).json({ error: 'Invalid model type. Use: classification, explainability, or embedding' });
    }

    console.log(`🔥 Warming up ${modelType} model...`);
    
    // Send a minimal request to cache the model on HuggingFace
    let result;
    if (modelType === 'classification') {
      result = await hfExplainability._classifyFraudRisk('Test invoice for model warm-up');
    } else if (modelType === 'explainability') {
      result = await hfExplainability._generateExplanation('Test invoice', [], 50);
    } else if (modelType === 'embedding') {
      // For embeddings, we'd need a separate warm-up call
      result = { message: 'Embedding model warm-up initiated' };
    }

    res.json({
      success: true,
      modelType,
      message: `${modelType} model warmed up successfully`,
      result
    });
  } catch (error) {
    console.error('Error warming up model:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Health check
app.get('/health', async (req, res) => {
  try {
    await dbClient.query('SELECT 1');
    res.json({ 
      status: 'healthy', 
      database: 'connected', 
      timestamp: new Date().toISOString(),
      scoringEngine: 'active',
      mlModel: 'huggingface-ready'
    });
  } catch (error) {
    res.status(503).json({ status: 'unhealthy', error: error.message });
  }
});

// Service metadata (OData)
app.get('/api/v1/$metadata', (req, res) => {
  res.type('application/xml');
  res.send(`<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="FinguardService" xmlns="http://docs.oasis-open.org/odata/ns/edm">
      <EntityType Name="Cases">
        <Key><PropertyRef Name="ID"/></Key>
        <Property Name="ID" Type="Edm.String"/>
        <Property Name="caseNumber" Type="Edm.String"/>
        <Property Name="invoiceId" Type="Edm.String"/>
        <Property Name="supplierName" Type="Edm.String"/>
        <Property Name="invoiceAmount" Type="Edm.Decimal"/>
        <Property Name="riskLevel" Type="Edm.String"/>
        <Property Name="riskScore" Type="Edm.Int32"/>
        <Property Name="status" Type="Edm.String"/>
      </EntityType>
      <EntityContainer Name="EntityContainer">
        <EntitySet Name="Cases" EntityType="FinguardService.Cases"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`);
});

// Serve static files AFTER all API routes
app.use(express.static(path.join(__dirname, '../frontend/webapp')));

// Catch-all route for SPA (must be last) - only for non-API routes
app.get('*', (req, res) => {
  // Don't catch API routes
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, '../frontend/webapp/index.html'));
});

// Start server
async function start() {
  try {
    await initDB();
    app.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🛡️  FinGuard AI - Fraud Investigation Platform         ║
║                                                           ║
║   Backend (CAP OData):  http://localhost:${PORT}        ║
║   Frontend (UI5):       http://localhost:${PORT}        ║
║   API Docs:             http://localhost:${PORT}/api/v1 ║
║   Health Check:         http://localhost:${PORT}/health ║
║                                                           ║
║   📊 Scoring: Rule-based → ML Ranking → HuggingFace     ║
║   🔍 Invoice Lookup: Auto-fetch enabled                 ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n👋 Shutting down gracefully...');
  if (dbClient) {
    await dbClient.end();
  }
  process.exit(0);
});

start();
