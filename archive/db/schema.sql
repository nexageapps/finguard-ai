npm notice run finguard-backend@0.1.0 npx
npm notice run 'cds' compile db/schema.cds -2 sql

CREATE TABLE finguard_Cases (
  ID NVARCHAR(36) NOT NULL,
  createdAt TIMESTAMP_TEXT,
  createdBy NVARCHAR(255),
  modifiedAt TIMESTAMP_TEXT,
  modifiedBy NVARCHAR(255),
  caseNumber NVARCHAR(20),
  invoiceId NVARCHAR(50),
  supplierId NVARCHAR(50),
  supplierName NVARCHAR(255),
  invoiceAmount DECIMAL(15, 2),
  currency NVARCHAR(3) DEFAULT 'USD',
  invoiceDate DATE_TEXT,
  status NVARCHAR(20) DEFAULT 'open',
  priority NVARCHAR(10) DEFAULT 'medium',
  assignedTo NVARCHAR(100),
  riskLevel NVARCHAR(10),
  riskScore INTEGER DEFAULT 0,
  PRIMARY KEY(ID)
);

CREATE TABLE finguard_RiskSignals (
  ID NVARCHAR(36) NOT NULL,
  createdAt TIMESTAMP_TEXT,
  createdBy NVARCHAR(255),
  modifiedAt TIMESTAMP_TEXT,
  modifiedBy NVARCHAR(255),
  caseRef_ID NVARCHAR(36),
  signalCode NVARCHAR(50),
  severity NVARCHAR(10),
  category NVARCHAR(50),
  description NVARCHAR(500),
  confidence DECIMAL(3, 2),
  source NVARCHAR(50),
  metadata NVARCHAR(5000),
  PRIMARY KEY(ID)
);

CREATE TABLE finguard_Documents (
  ID NVARCHAR(36) NOT NULL,
  createdAt TIMESTAMP_TEXT,
  createdBy NVARCHAR(255),
  modifiedAt TIMESTAMP_TEXT,
  modifiedBy NVARCHAR(255),
  caseRef_ID NVARCHAR(36),
  documentType NVARCHAR(50),
  fileName NVARCHAR(255),
  fileSize INTEGER,
  mimeType NVARCHAR(100),
  storageUrl NVARCHAR(500),
  ocrText NCLOB,
  extractedFields NVARCHAR(5000),
  analysisStatus NVARCHAR(20) DEFAULT 'pending',
  PRIMARY KEY(ID)
);

CREATE TABLE finguard_AuditEntries (
  ID NVARCHAR(36) NOT NULL,
  createdAt TIMESTAMP_TEXT,
  createdBy NVARCHAR(255),
  modifiedAt TIMESTAMP_TEXT,
  modifiedBy NVARCHAR(255),
  caseRef_ID NVARCHAR(36),
  "action" NVARCHAR(100),
  actor NVARCHAR(100),
  actorType NVARCHAR(20),
  details NVARCHAR(1000),
  resultStatus NVARCHAR(20),
  ipAddress NVARCHAR(45),
  userAgent NVARCHAR(255),
  PRIMARY KEY(ID)
);

CREATE TABLE finguard_Vendors (
  ID NVARCHAR(36) NOT NULL,
  createdAt TIMESTAMP_TEXT,
  createdBy NVARCHAR(255),
  modifiedAt TIMESTAMP_TEXT,
  modifiedBy NVARCHAR(255),
  vendorId NVARCHAR(50),
  vendorName NVARCHAR(255),
  taxId NVARCHAR(50),
  country NVARCHAR(3),
  city NVARCHAR(100),
  postalCode NVARCHAR(20),
  street NVARCHAR(255),
  bankName NVARCHAR(255),
  bankAccount NVARCHAR(50),
  bankCountry NVARCHAR(3),
  website NVARCHAR(255),
  email NVARCHAR(255),
  phone NVARCHAR(50),
  riskRating NVARCHAR(10),
  verifiedDate DATE_TEXT,
  blacklisted BOOLEAN DEFAULT FALSE,
  PRIMARY KEY(ID)
);

CREATE TABLE finguard_FraudIntelligence (
  ID NVARCHAR(36) NOT NULL,
  createdAt TIMESTAMP_TEXT,
  createdBy NVARCHAR(255),
  modifiedAt TIMESTAMP_TEXT,
  modifiedBy NVARCHAR(255),
  fraudType NVARCHAR(50),
  description NVARCHAR(1000),
  indicators NVARCHAR(5000),
  severity NVARCHAR(10),
  embedding BLOB,
  source NVARCHAR(100),
  referenceUrl NVARCHAR(500),
  tags NVARCHAR(500),
  PRIMARY KEY(ID)
);

CREATE TABLE finguard_Assessments (
  ID NVARCHAR(36) NOT NULL,
  createdAt TIMESTAMP_TEXT,
  createdBy NVARCHAR(255),
  modifiedAt TIMESTAMP_TEXT,
  modifiedBy NVARCHAR(255),
  caseRef_ID NVARCHAR(36),
  assessmentType NVARCHAR(50),
  status NVARCHAR(20) DEFAULT 'pending',
  startedAt TIMESTAMP_TEXT,
  completedAt TIMESTAMP_TEXT,
  findings NVARCHAR(5000),
  recommendation NVARCHAR(1000),
  approver NVARCHAR(100),
  approvedAt TIMESTAMP_TEXT,
  approvalNotes NVARCHAR(500),
  PRIMARY KEY(ID)
);

