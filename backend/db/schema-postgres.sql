-- PostgreSQL schema for FinGuard AI (from SAP CAP model)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Cases Table
CREATE TABLE IF NOT EXISTS "finguard_Cases" (
  "ID" VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "createdBy" VARCHAR(255),
  "modifiedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "modifiedBy" VARCHAR(255),
  "caseNumber" VARCHAR(20),
  "invoiceId" VARCHAR(50),
  "supplierId" VARCHAR(50),
  "supplierName" VARCHAR(255),
  "invoiceAmount" DECIMAL(15, 2),
  "currency" VARCHAR(3) DEFAULT 'USD',
  "invoiceDate" DATE,
  "status" VARCHAR(20) DEFAULT 'open',
  "priority" VARCHAR(10) DEFAULT 'medium',
  "assignedTo" VARCHAR(100),
  "riskLevel" VARCHAR(10),
  "riskScore" INTEGER DEFAULT 0
);

-- RiskSignals Table
CREATE TABLE IF NOT EXISTS "finguard_RiskSignals" (
  "ID" VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "createdBy" VARCHAR(255),
  "modifiedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "modifiedBy" VARCHAR(255),
  "caseRef_ID" VARCHAR(36) REFERENCES "finguard_Cases"("ID") ON DELETE CASCADE,
  "signalCode" VARCHAR(50),
  "severity" VARCHAR(10),
  "category" VARCHAR(50),
  "description" VARCHAR(500),
  "confidence" DECIMAL(3, 2),
  "source" VARCHAR(50),
  "metadata" TEXT
);

-- Documents Table
CREATE TABLE IF NOT EXISTS "finguard_Documents" (
  "ID" VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "createdBy" VARCHAR(255),
  "modifiedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "modifiedBy" VARCHAR(255),
  "caseRef_ID" VARCHAR(36) REFERENCES "finguard_Cases"("ID") ON DELETE CASCADE,
  "documentType" VARCHAR(50),
  "fileName" VARCHAR(255),
  "fileSize" INTEGER,
  "mimeType" VARCHAR(100),
  "storageUrl" VARCHAR(500),
  "ocrText" TEXT,
  "extractedFields" TEXT,
  "analysisStatus" VARCHAR(20) DEFAULT 'pending'
);

-- AuditEntries Table
CREATE TABLE IF NOT EXISTS "finguard_AuditEntries" (
  "ID" VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "createdBy" VARCHAR(255),
  "modifiedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "modifiedBy" VARCHAR(255),
  "caseRef_ID" VARCHAR(36) REFERENCES "finguard_Cases"("ID") ON DELETE CASCADE,
  "action" VARCHAR(100),
  "actor" VARCHAR(100),
  "actorType" VARCHAR(20),
  "details" VARCHAR(1000),
  "resultStatus" VARCHAR(20),
  "ipAddress" VARCHAR(45),
  "userAgent" VARCHAR(255)
);

-- Vendors Table
CREATE TABLE IF NOT EXISTS "finguard_Vendors" (
  "ID" VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "createdBy" VARCHAR(255),
  "modifiedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "modifiedBy" VARCHAR(255),
  "vendorId" VARCHAR(50) UNIQUE,
  "vendorName" VARCHAR(255),
  "taxId" VARCHAR(50),
  "country" VARCHAR(3),
  "city" VARCHAR(100),
  "postalCode" VARCHAR(20),
  "street" VARCHAR(255),
  "bankName" VARCHAR(255),
  "bankAccount" VARCHAR(50),
  "bankCountry" VARCHAR(3),
  "website" VARCHAR(255),
  "email" VARCHAR(255),
  "phone" VARCHAR(50),
  "riskRating" VARCHAR(10),
  "verifiedDate" DATE,
  "blacklisted" BOOLEAN DEFAULT FALSE
);

-- FraudIntelligence Table (with pgvector embedding)
CREATE TABLE IF NOT EXISTS "finguard_FraudIntelligence" (
  "ID" VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "createdBy" VARCHAR(255),
  "modifiedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "modifiedBy" VARCHAR(255),
  "fraudType" VARCHAR(50),
  "description" VARCHAR(1000),
  "indicators" TEXT,
  "severity" VARCHAR(10),
  "embedding" vector(1536),
  "source" VARCHAR(100),
  "referenceUrl" VARCHAR(500),
  "tags" VARCHAR(500)
);

-- Assessments Table
CREATE TABLE IF NOT EXISTS "finguard_Assessments" (
  "ID" VARCHAR(36) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "createdBy" VARCHAR(255),
  "modifiedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "modifiedBy" VARCHAR(255),
  "caseRef_ID" VARCHAR(36) REFERENCES "finguard_Cases"("ID") ON DELETE CASCADE,
  "assessmentType" VARCHAR(50),
  "status" VARCHAR(20) DEFAULT 'pending',
  "startedAt" TIMESTAMP,
  "completedAt" TIMESTAMP,
  "findings" TEXT,
  "recommendation" VARCHAR(1000),
  "approver" VARCHAR(100),
  "approvedAt" TIMESTAMP,
  "approvalNotes" VARCHAR(500)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_cases_status ON "finguard_Cases"("status");
CREATE INDEX IF NOT EXISTS idx_cases_risk_level ON "finguard_Cases"("riskLevel");
CREATE INDEX IF NOT EXISTS idx_cases_supplier ON "finguard_Cases"("supplierId");
CREATE INDEX IF NOT EXISTS idx_signals_case ON "finguard_RiskSignals"("caseRef_ID");
CREATE INDEX IF NOT EXISTS idx_signals_severity ON "finguard_RiskSignals"("severity");
CREATE INDEX IF NOT EXISTS idx_audit_case ON "finguard_AuditEntries"("caseRef_ID");
CREATE INDEX IF NOT EXISTS idx_vendors_id ON "finguard_Vendors"("vendorId");
CREATE INDEX IF NOT EXISTS idx_intel_embedding ON "finguard_FraudIntelligence" USING ivfflat ("embedding" vector_cosine_ops);
