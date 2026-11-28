using finguard from '../db/schema';

/**
 * CAP Native AI Service for Fraud Detection & Intelligence
 */
service AIService @(path: '/api/v1/ai') {

  // Read-only access to cases with AI analysis
  @readonly
  entity Cases as projection on finguard.Cases;

  // AI-powered semantic search on fraud intelligence
  @readonly
  entity FraudIntelligence as projection on finguard.FraudIntelligence;

  // Actions for AI-powered analysis
  
  /**
   * Generate embeddings for invoice text using CAP AI
   */
  action generateEmbedding(text: String) returns {
    embedding: array of Double;
    model: String;
    dimensions: Integer;
  };

  /**
   * Semantic search for similar fraud patterns
   */
  action searchSimilarFraud(query: String, limit: Integer) returns array of {
    ID: UUID;
    fraudType: String;
    description: String;
    similarity: Double;
    severity: String;
    source: String;
  };

  /**
   * AI-powered risk assessment using CAP AI Core
   */
  action assessRisk(
    invoiceId: String,
    invoiceText: String,
    amount: Decimal,
    supplierInfo: String
  ) returns {
    riskScore: Integer;
    riskLevel: String;
    signals: array of {
      code: String;
      severity: String;
      description: String;
      confidence: Decimal;
    };
    reasoning: String;
    recommendations: array of String;
  };

  /**
   * Generate investigation summary using LLM
   */
  action generateSummary(caseId: UUID) returns {
    summary: String;
    keyFindings: array of String;
    nextSteps: array of String;
    confidenceLevel: String;
  };

  /**
   * Chat-based fraud investigation assistant
   */
  action investigationChat(
    caseId: UUID,
    message: String,
    history: array of {
      role: String;
      content: String;
    }
  ) returns {
    response: String;
    suggestions: array of String;
    relevantSignals: array of String;
  };
}
