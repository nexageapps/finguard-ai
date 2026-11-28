const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const config = {
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432'),
  database: process.env.POSTGRES_DB || 'finguard',
  user: process.env.POSTGRES_USER || 'finguard',
  password: process.env.POSTGRES_PASSWORD || 'finguard_local_only'
};

async function deploySchema() {
  const client = new Client(config);
  
  try {
    console.log('Connecting to PostgreSQL...');
    await client.connect();
    console.log('Connected successfully');
    
    // Read and execute schema
    console.log('Reading schema.sql...');
    const schemaSQL = fs.readFileSync(path.join(__dirname, 'db/schema-postgres.sql'), 'utf8');
    
    console.log('Deploying schema...');
    await client.query(schemaSQL);
    console.log('Schema deployed successfully');
    
    // Load CSV data
    console.log('Loading sample data...');
    
    // Cases
    const casesCSV = fs.readFileSync(path.join(__dirname, 'db/data/finguard-Cases.csv'), 'utf8');
    const caseRows = casesCSV.split('\n').slice(1).filter(r => r.trim());
    for (const row of caseRows) {
      const [ID, caseNumber, invoiceId, supplierId, supplierName, invoiceAmount, currency, invoiceDate, status, priority, riskLevel, riskScore] = row.split(',');
      await client.query(`
        INSERT INTO "finguard_Cases" ("ID", "caseNumber", "invoiceId", "supplierId", "supplierName", "invoiceAmount", "currency", "invoiceDate", "status", "priority", "riskLevel", "riskScore")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT ("ID") DO NOTHING
      `, [ID, caseNumber, invoiceId, supplierId, supplierName, parseFloat(invoiceAmount), currency, invoiceDate, status, priority, riskLevel, parseInt(riskScore)]);
    }
    console.log(`Loaded ${caseRows.length} cases`);
    
    // Vendors
    const vendorsCSV = fs.readFileSync(path.join(__dirname, 'db/data/finguard-Vendors.csv'), 'utf8');
    const vendorRows = vendorsCSV.split('\n').slice(1).filter(r => r.trim());
    for (const row of vendorRows) {
      const [ID, vendorId, vendorName, taxId, country, city, bankName, bankAccount, riskRating, blacklisted] = row.split(',');
      await client.query(`
        INSERT INTO "finguard_Vendors" ("ID", "vendorId", "vendorName", "taxId", "country", "city", "bankName", "bankAccount", "riskRating", "blacklisted")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT ("ID") DO NOTHING
      `, [ID, vendorId, vendorName, taxId, country, city, bankName, bankAccount, riskRating, blacklisted === 'true']);
    }
    console.log(`Loaded ${vendorRows.length} vendors`);
    
    // Risk Signals
    const signalsCSV = fs.readFileSync(path.join(__dirname, 'db/data/finguard-RiskSignals.csv'), 'utf8');
    const signalRows = signalsCSV.split('\n').slice(1).filter(r => r.trim());
    for (const row of signalRows) {
      const [ID, caseRef_ID, signalCode, severity, category, description, confidence, source] = row.split(',');
      await client.query(`
        INSERT INTO "finguard_RiskSignals" ("ID", "caseRef_ID", "signalCode", "severity", "category", "description", "confidence", "source")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT ("ID") DO NOTHING
      `, [ID, caseRef_ID, signalCode, severity, category, description, parseFloat(confidence), source]);
    }
    console.log(`Loaded ${signalRows.length} risk signals`);
    
    console.log('\n✅ Database deployment complete!');
    
  } catch (error) {
    console.error('❌ Deployment failed:', error);
    throw error;
  } finally {
    await client.end();
  }
}

deploySchema().catch(err => {
  console.error(err);
  process.exit(1);
});
