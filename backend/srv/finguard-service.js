const cds = require('@sap/cds');

module.exports = cds.service.impl(async function() {
  const { Cases, RiskSignals, Assessments, AuditEntries, Vendors } = this.entities;

  // Create Investigation Action
  this.on('createInvestigation', async (req) => {
    const { invoiceId, supplierId, supplierName, invoiceAmount, invoiceDate } = req.data;
    
    // Generate case number
    const caseNumber = `CASE-${Date.now().toString(36).toUpperCase()}`;
    
    // Create case
    const caseData = {
      caseNumber,
      invoiceId,
      supplierId,
      supplierName,
      invoiceAmount,
      invoiceDate,
      status: 'open',
      priority: 'medium',
      riskLevel: 'unknown',
      riskScore: 0
    };
    
    const result = await INSERT.into(Cases).entries(caseData);
    
    // Log audit trail
    await INSERT.into(AuditEntries).entries({
      caseRef_ID: result.ID,
      action: 'Case Created',
      actor: req.user.id || 'system',
      actorType: 'human',
      details: `Investigation initiated for invoice ${invoiceId}`,
      resultStatus: 'success'
    });
    
    return result;
  });

  // Run Assessment Action
  this.on('runAssessment', async (req) => {
    const { caseId, assessmentType } = req.data;
    
    // Create assessment record
    const assessment = {
      caseRef_ID: caseId,
      assessmentType,
      status: 'running',
      startedAt: new Date().toISOString()
    };
    
    const result = await INSERT.into(Assessments).entries(assessment);
    
    // Trigger AI agent workflow (async)
    this.emit('ai:investigate', {
      assessmentId: result.ID,
      caseId,
      assessmentType
    });
    
    // Log audit trail
    await INSERT.into(AuditEntries).entries({
      caseRef_ID: caseId,
      action: 'Assessment Started',
      actor: req.user.id || 'system',
      actorType: 'system',
      details: `${assessmentType} assessment initiated`,
      resultStatus: 'success'
    });
    
    return result;
  });

  // Approve Case Action
  this.on('approveCase', async (req) => {
    const { caseId, approverNotes } = req.data;
    
    await UPDATE(Cases, caseId).with({
      status: 'approved',
      modifiedAt: new Date().toISOString()
    });
    
    await INSERT.into(AuditEntries).entries({
      caseRef_ID: caseId,
      action: 'Case Approved',
      actor: req.user.id || 'system',
      actorType: 'human',
      details: approverNotes || 'Case approved for payment',
      resultStatus: 'success'
    });
    
    return SELECT.one.from(Cases).where({ ID: caseId });
  });

  // Reject Case Action
  this.on('rejectCase', async (req) => {
    const { caseId, reason } = req.data;
    
    await UPDATE(Cases, caseId).with({
      status: 'rejected',
      modifiedAt: new Date().toISOString()
    });
    
    await INSERT.into(AuditEntries).entries({
      caseRef_ID: caseId,
      action: 'Case Rejected',
      actor: req.user.id || 'system',
      actorType: 'human',
      details: reason || 'Case rejected - fraud detected',
      resultStatus: 'success'
    });
    
    return SELECT.one.from(Cases).where({ ID: caseId });
  });

  // Search Similar Fraud Function
  this.on('searchSimilarFraud', async (req) => {
    const { description, limit = 10 } = req.data;
    
    // TODO: Implement pgvector similarity search
    // For now, return empty array
    return [];
  });

  // Get Vendor Risk Profile Function
  this.on('getVendorRiskProfile', async (req) => {
    const { vendorId } = req.data;
    
    const vendor = await SELECT.one.from(Vendors).where({ vendorId });
    
    if (!vendor) {
      req.reject(404, `Vendor ${vendorId} not found`);
    }
    
    const recentCases = await SELECT.from(Cases)
      .where({ supplierId: vendorId })
      .orderBy('createdAt desc')
      .limit(10);
    
    const signals = await SELECT.from(RiskSignals)
      .where({ caseRef_ID: { in: recentCases.map(c => c.ID) } });
    
    const riskScore = recentCases.length > 0
      ? Math.round(recentCases.reduce((sum, c) => sum + (c.riskScore || 0), 0) / recentCases.length)
      : 0;
    
    return {
      vendor,
      riskScore,
      recentCases,
      signals
    };
  });

  // Before CREATE validation for Cases
  this.before('CREATE', Cases, async (req) => {
    if (!req.data.invoiceAmount || req.data.invoiceAmount <= 0) {
      req.reject(400, 'Invoice amount must be greater than zero');
    }
  });

  // After CREATE case - auto-trigger initial assessment
  this.after('CREATE', Cases, async (data, req) => {
    // Auto-trigger document extraction
    await this.emit('ai:investigate', {
      caseId: data.ID,
      assessmentType: 'initial'
    });
  });

  // AI Investigation Event Handler (called by LangGraph agents)
  this.on('ai:investigate', async (msg) => {
    console.log('[AI Event] Investigation triggered:', msg);
    
    // TODO: Integrate with Python LangGraph workflow
    // This should call the Python FastAPI endpoint that runs the agent graph
  });

  // AI Results Event Handler (called when agents complete)
  this.on('ai:results', async (msg) => {
    const { assessmentId, findings, riskLevel, riskScore, signals } = msg;
    
    // Update assessment
    await UPDATE(Assessments, assessmentId).with({
      status: 'completed',
      completedAt: new Date().toISOString(),
      findings: JSON.stringify(findings),
      recommendation: findings.recommendation
    });
    
    // Update case risk
    const assessment = await SELECT.one.from(Assessments).where({ ID: assessmentId });
    await UPDATE(Cases, assessment.caseRef_ID).with({
      riskLevel,
      riskScore
    });
    
    // Insert risk signals
    if (signals && signals.length > 0) {
      await INSERT.into(RiskSignals).entries(
        signals.map(s => ({
          caseRef_ID: assessment.caseRef_ID,
          signalCode: s.code,
          severity: s.severity,
          category: s.category || 'fraud',
          description: s.explanation,
          confidence: s.confidence || 0.8,
          source: 'ai-agent'
        }))
      );
    }
    
    console.log('[AI Event] Results processed for assessment:', assessmentId);
  });
});
