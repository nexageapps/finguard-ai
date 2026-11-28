namespace finguard;

using { managed, cuid } from '@sap/cds/common';

/**
 * Fraud Investigation Cases
 */
entity Cases : cuid, managed {
  caseNumber       : String(20) @title: 'Case Number';
  invoiceId        : String(50) @title: 'Invoice ID';
  supplierId       : String(50) @title: 'Supplier ID';
  supplierName     : String(255) @title: 'Supplier Name';
  invoiceAmount    : Decimal(15,2) @title: 'Invoice Amount';
  currency         : String(3) default 'USD' @title: 'Currency';
  invoiceDate      : Date @title: 'Invoice Date';
  status           : String(20) default 'open' @title: 'Status';
  priority         : String(10) default 'medium' @title: 'Priority';
  assignedTo       : String(100) @title: 'Assigned To';
  riskLevel        : String(10) @title: 'Risk Level';
  riskScore        : Integer default 0 @title: 'Risk Score';
  
  // Relationships
  signals          : Composition of many RiskSignals on signals.caseRef = $self;
  documents        : Composition of many Documents on documents.caseRef = $self;
  auditTrail       : Composition of many AuditEntries on auditTrail.caseRef = $self;
}

/**
 * Risk Signals detected during investigation
 */
entity RiskSignals : cuid, managed {
  caseRef          : Association to Cases;
  signalCode       : String(50) @title: 'Signal Code';
  severity         : String(10) @title: 'Severity';
  category         : String(50) @title: 'Category';
  description      : String(500) @title: 'Description';
  confidence       : Decimal(3,2) @title: 'Confidence';
  source           : String(50) @title: 'Source';
  metadata         : String(5000) @title: 'Metadata (JSON)';
}

/**
 * Document attachments and analysis
 */
entity Documents : cuid, managed {
  caseRef          : Association to Cases;
  documentType     : String(50) @title: 'Document Type';
  fileName         : String(255) @title: 'File Name';
  fileSize         : Integer @title: 'File Size (bytes)';
  mimeType         : String(100) @title: 'MIME Type';
  storageUrl       : String(500) @title: 'Storage URL';
  ocrText          : LargeString @title: 'OCR Text';
  extractedFields  : String(5000) @title: 'Extracted Fields (JSON)';
  analysisStatus   : String(20) default 'pending' @title: 'Analysis Status';
}

/**
 * Audit trail for compliance and investigation tracking
 */
entity AuditEntries : cuid, managed {
  caseRef          : Association to Cases;
  action           : String(100) @title: 'Action';
  actor            : String(100) @title: 'Actor';
  actorType        : String(20) @title: 'Actor Type'; // human, agent, system
  details          : String(1000) @title: 'Details';
  resultStatus     : String(20) @title: 'Result Status';
  ipAddress        : String(45) @title: 'IP Address';
  userAgent        : String(255) @title: 'User Agent';
}

/**
 * Vendor Master Data
 */
entity Vendors : cuid, managed {
  vendorId         : String(50) @title: 'Vendor ID';
  vendorName       : String(255) @title: 'Vendor Name';
  taxId            : String(50) @title: 'Tax ID';
  country          : String(3) @title: 'Country';
  city             : String(100) @title: 'City';
  postalCode       : String(20) @title: 'Postal Code';
  street           : String(255) @title: 'Street';
  bankName         : String(255) @title: 'Bank Name';
  bankAccount      : String(50) @title: 'Bank Account';
  bankCountry      : String(3) @title: 'Bank Country';
  website          : String(255) @title: 'Website';
  email            : String(255) @title: 'Email';
  phone            : String(50) @title: 'Phone';
  riskRating       : String(10) @title: 'Risk Rating';
  verifiedDate     : Date @title: 'Last Verified Date';
  blacklisted      : Boolean default false @title: 'Blacklisted';
}

/**
 * Fraud Intelligence Database (pgvector embeddings)
 */
entity FraudIntelligence : cuid, managed {
  fraudType        : String(50) @title: 'Fraud Type';
  description      : String(1000) @title: 'Description';
  indicators       : String(5000) @title: 'Indicators (JSON)';
  severity         : String(10) @title: 'Severity';
  embedding        : LargeBinary @title: 'Vector Embedding';
  source           : String(100) @title: 'Source';
  referenceUrl     : String(500) @title: 'Reference URL';
  tags             : String(500) @title: 'Tags (comma-separated)';
}

/**
 * Investigation Assessments
 */
entity Assessments : cuid, managed {
  caseRef          : Association to Cases;
  assessmentType   : String(50) @title: 'Assessment Type';
  status           : String(20) default 'pending' @title: 'Status';
  startedAt        : DateTime @title: 'Started At';
  completedAt      : DateTime @title: 'Completed At';
  findings         : String(5000) @title: 'Findings (JSON)';
  recommendation   : String(1000) @title: 'Recommendation';
  approver         : String(100) @title: 'Approver';
  approvedAt       : DateTime @title: 'Approved At';
  approvalNotes    : String(500) @title: 'Approval Notes';
}
