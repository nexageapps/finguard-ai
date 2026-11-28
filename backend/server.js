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

// Database client pool
let dbClient;

async function initDB() {
  dbClient = new Client(dbConfig);
  await dbClient.connect();
  console.log('✅ Connected to PostgreSQL');
}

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

// GET /api/v1/Cases({id})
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

// POST /api/v1/createInvestigation
app.post('/api/v1/createInvestigation', async (req, res) => {
  try {
    const { invoiceId, supplierId, supplierName, invoiceAmount, invoiceDate } = req.body;
    
    // Generate case number
    const caseNumber = `CASE-${Date.now().toString(36).toUpperCase()}`;
    
    const result = await dbClient.query(`
      INSERT INTO "finguard_Cases" 
        ("caseNumber", "invoiceId", "supplierId", "supplierName", "invoiceAmount", "invoiceDate", "status", "priority", "riskLevel", "riskScore")
      VALUES ($1, $2, $3, $4, $5, $6, 'open', 'medium', 'unknown', 0)
      RETURNING *
    `, [caseNumber, invoiceId, supplierId, supplierName, invoiceAmount, invoiceDate]);
    
    // Log audit trail
    await dbClient.query(`
      INSERT INTO "finguard_AuditEntries" 
        ("caseRef_ID", "action", "actor", "actorType", "details", "resultStatus")
      VALUES ($1, 'Case Created', 'system', 'system', $2, 'success')
    `, [result.rows[0].ID, `Investigation initiated for invoice ${invoiceId}`]);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating investigation:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/v1/runAssessment
app.post('/api/v1/runAssessment', async (req, res) => {
  try {
    const { caseId, assessmentType } = req.body;
    
    const result = await dbClient.query(`
      INSERT INTO "finguard_Assessments" 
        ("caseRef_ID", "assessmentType", "status", "startedAt")
      VALUES ($1, $2, 'running', NOW())
      RETURNING *
    `, [caseId, assessmentType]);
    
    // Log audit trail
    await dbClient.query(`
      INSERT INTO "finguard_AuditEntries" 
        ("caseRef_ID", "action", "actor", "actorType", "details", "resultStatus")
      VALUES ($1, 'Assessment Started', 'system', 'system', $2, 'success')
    `, [caseId, `${assessmentType} assessment initiated`]);
    
    // TODO: Trigger AI agent workflow asynchronously
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error running assessment:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', async (req, res) => {
  try {
    await dbClient.query('SELECT 1');
    res.json({ status: 'healthy', database: 'connected', timestamp: new Date().toISOString() });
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
