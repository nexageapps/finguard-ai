using finguard from '../db/schema';

/**
 * FinGuard Fraud Investigation Service
 */
service FinguardService @(path: '/api/v1') {

  // Case Management
  entity Cases as projection on finguard.Cases;
  
  entity RiskSignals as projection on finguard.RiskSignals;
  
  entity Documents as projection on finguard.Documents;
  
  entity AuditEntries as projection on finguard.AuditEntries excluding { 
    ipAddress, 
    userAgent 
  };
  
  // Vendor Management
  entity Vendors as projection on finguard.Vendors;
  
  // Intelligence
  entity FraudIntelligence as projection on finguard.FraudIntelligence excluding { 
    embedding 
  };
  
  // Assessments
  entity Assessments as projection on finguard.Assessments;
  
  // Actions
  action createInvestigation(
    invoiceId: String,
    supplierId: String,
    supplierName: String,
    invoiceAmount: Decimal,
    invoiceDate: Date
  ) returns Cases;
  
  action runAssessment(
    caseId: UUID,
    assessmentType: String
  ) returns Assessments;
  
  action approveCase(
    caseId: UUID,
    approverNotes: String
  ) returns Cases;
  
  action rejectCase(
    caseId: UUID,
    reason: String
  ) returns Cases;
  
  // Functions
  function searchSimilarFraud(
    description: String,
    limit: Integer
  ) returns array of {
    ID: UUID;
    fraudType: String;
    description: String;
    severity: String;
  };
  
  function getVendorRiskProfile(
    vendorId: String
  ) returns {
    vendorId: String;
    vendorName: String;
    riskScore: Integer;
    totalCases: Integer;
    highRiskCases: Integer;
  };
}

/**
 * Analytics Service for Dashboards
 */
service AnalyticsService @(path: '/api/analytics') {
  
  @readonly
  entity CaseStatistics {
    key period       : String;
    totalCases       : Integer;
    openCases        : Integer;
    closedCases      : Integer;
    highRiskCases    : Integer;
    mediumRiskCases  : Integer;
    lowRiskCases     : Integer;
    avgRiskScore     : Decimal;
    avgInvestigationTime : Decimal;
  }
  
  @readonly
  entity SignalDistribution {
    key signalCode   : String;
    signalName       : String;
    count            : Integer;
    avgSeverity      : Decimal;
  }
  
  @readonly
  entity VendorRiskMetrics {
    key vendorId     : String;
    vendorName       : String;
    totalCases       : Integer;
    highRiskCases    : Integer;
    avgRiskScore     : Decimal;
    lastIncidentDate : Date;
  }
}
