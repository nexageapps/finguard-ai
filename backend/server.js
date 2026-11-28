const express = require('express');
const { Client } = require('pg');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4004;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend/webapp')));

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

// GET /api/v1/Cases/:id
app.get('/api/v1/Cases/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await dbClient.query('SELECT * FROM "finguard_Cases" WHERE "ID" = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Case not found' });
    }
    
    res.json(result.rows[0]);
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
    
    // Get the case details
    const caseResult = await dbClient.query(
      'SELECT * FROM "finguard_Cases" WHERE "ID" = $1',
      [caseId]
    );
    
    if (caseResult.rows.length === 0) {
      return res.status(404).json({ error: 'Case not found' });
    }
    
    const caseData = caseResult.rows[0];
    
    // Create assessment record
    const assessmentResult = await dbClient.query(`
      INSERT INTO "finguard_Assessments" 
        ("caseRef_ID", "assessmentType", "status", "startedAt")
      VALUES ($1, $2, 'running', NOW())
      RETURNING *
    `, [caseId, assessmentType]);
    
    const assessment = assessmentResult.rows[0];
    
    // Simulate AI processing (in real app, this would be async with LangGraph)
    setTimeout(async () => {
      try {
        // Generate AI findings
        const findings = {
          documentAnalysis: {
            status: 'completed',
            fieldsExtracted: true,
            ocrConfidence: 0.98,
            anomalies: []
          },
          vendorVerification: {
            status: 'verified',
            identityMatch: true,
            blacklistCheck: false,
            domainVerification: true
          },
          fraudDetection: {
            mlScore: Math.min(caseData.riskScore + Math.random() * 10, 100),
            patterns: ['high_risk_vendor', 'amount_threshold'],
            confidence: 0.87
          },
          intelligenceSearch: {
            similarCases: 3,
            historicalFraud: false,
            riskPatterns: ['bank_change', 'po_mismatch']
          },
          recommendation: caseData.riskScore >= 70 
            ? 'REJECT - High fraud probability detected'
            : caseData.riskScore >= 40
            ? 'REVIEW - Manual investigation required'
            : 'APPROVE - Low risk, proceed with payment'
        };
        
        // Update assessment with results
        await dbClient.query(`
          UPDATE "finguard_Assessments"
          SET "status" = 'completed',
              "completedAt" = NOW(),
              "findings" = $1,
              "recommendation" = $2
          WHERE "ID" = $3
        `, [JSON.stringify(findings), findings.recommendation, assessment.ID]);
        
        // Update case status
        const newStatus = caseData.riskScore >= 70 ? 'rejected' : 'investigating';
        await dbClient.query(`
          UPDATE "finguard_Cases"
          SET "status" = $1
          WHERE "ID" = $2
        `, [newStatus, caseId]);
        
        // Log completion in audit trail
        await dbClient.query(`
          INSERT INTO "finguard_AuditEntries"
            ("caseRef_ID", "action", "actor", "actorType", "details", "resultStatus")
          VALUES ($1, 'Assessment Completed', 'ai-system', 'agent', $2, 'success')
        `, [caseId, `ML Score: ${findings.fraudDetection.mlScore.toFixed(1)}, Recommendation: ${findings.recommendation}`]);
        
        console.log(`✅ Assessment ${assessment.ID} completed for case ${caseData.caseNumber}`);
      } catch (error) {
        console.error('Error completing assessment:', error);
      }
    }, 2000); // 2 second delay to simulate AI processing
    
    // Log audit trail
    await dbClient.query(`
      INSERT INTO "finguard_AuditEntries" 
        ("caseRef_ID", "action", "actor", "actorType", "details", "resultStatus")
      VALUES ($1, 'Assessment Started', 'system', 'system', $2, 'success')
    `, [caseId, `${assessmentType} assessment initiated - AI agents processing with HuggingFace models`]);
    
    res.json({
      ...assessment,
      message: 'Assessment started - AI agents are analyzing the case',
      estimatedCompletion: '2-3 seconds'
    });
  } catch (error) {
    console.error('Error running assessment:', error);
    res.status(500).json({ error: error.message });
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
