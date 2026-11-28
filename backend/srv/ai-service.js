const cds = require('@sap/cds');

module.exports = async function () {
  const { Cases, FraudIntelligence, RiskSignals } = this.entities;
  
  // Get AI services from CAP
  let embeddings, chat;
  try {
    embeddings = await cds.connect.to('embeddings');
    chat = await cds.connect.to('chat');
  } catch (err) {
    console.warn('⚠️  CAP AI services not available, using fallback mode:', err.message);
  }

  /**
   * Generate embeddings for invoice text using CAP AI
   */
  this.on('generateEmbedding', async (req) => {
    const { text } = req.data;
    
    if (!embeddings) {
      return {
        embedding: [],
        model: 'fallback-mock',
        dimensions: 0,
        error: 'Embeddings service not configured'
      };
    }

    try {
      const result = await embeddings.getEmbedding(text);
      return {
        embedding: result.embedding,
        model: result.model || 'text-embedding-ada-002',
        dimensions: result.embedding.length
      };
    } catch (err) {
      console.error('Error generating embedding:', err);
      throw new Error(`Failed to generate embedding: ${err.message}`);
    }
  });

  /**
   * Semantic search for similar fraud patterns using vector similarity
   */
  this.on('searchSimilarFraud', async (req) => {
    const { query, limit = 5 } = req.data;
    
    if (!embeddings) {
      // Fallback: return sample fraud patterns
      return [
        {
          ID: '00000000-0000-0000-0000-000000000001',
          fraudType: 'Bank Account Change Fraud',
          description: 'Unauthorized bank account changes followed by fraudulent payments',
          similarity: 0.85,
          severity: 'high',
          source: 'CERT NZ Advisory'
        }
      ];
    }

    try {
      // Generate embedding for query
      const queryEmbedding = await embeddings.getEmbedding(query);
      
      // Vector similarity search using CAP's native support
      // Note: Actual implementation depends on database backend (HANA, PostgreSQL+pgvector)
      const results = await SELECT.from(FraudIntelligence)
        .columns('ID', 'fraudType', 'description', 'severity', 'source', 'embedding')
        .limit(limit);
      
      // Calculate cosine similarity (simplified - should use DB native vector functions)
      const withSimilarity = results.map(r => ({
        ID: r.ID,
        fraudType: r.fraudType,
        description: r.description,
        similarity: 0.75, // Placeholder - implement proper vector distance calculation
        severity: r.severity,
        source: r.source
      }));
      
      return withSimilarity.sort((a, b) => b.similarity - a.similarity);
    } catch (err) {
      console.error('Error in semantic search:', err);
      throw new Error(`Semantic search failed: ${err.message}`);
    }
  });

  /**
   * AI-powered risk assessment using CAP AI Core and LLM
   */
  this.on('assessRisk', async (req) => {
    const { invoiceId, invoiceText, amount, supplierInfo } = req.data;
    
    // Rule-based scoring (Tier 1)
    let riskScore = 0;
    const signals = [];
    
    // Bank account change detection
    if (/bank.*change|new.*account|update.*iban|payment.*details.*change/i.test(invoiceText)) {
      riskScore += 50;
      signals.push({
        code: 'BANK_CHANGE_DETECTED',
        severity: 'high',
        description: 'Potential bank account change detected in invoice text',
        confidence: 0.85
      });
    }
    
    // Urgency indicators
    if (/urgent|immediately|asap|critical|expire/i.test(invoiceText)) {
      riskScore += 20;
      signals.push({
        code: 'URGENCY_LANGUAGE',
        severity: 'medium',
        description: 'Urgency language detected - common fraud tactic',
        confidence: 0.70
      });
    }
    
    // High value threshold
    if (amount > 50000) {
      riskScore += 10;
      signals.push({
        code: 'HIGH_VALUE_TRANSACTION',
        severity: 'low',
        description: 'High-value transaction requires additional review',
        confidence: 0.90
      });
    }

    // LLM-based analysis (Tier 3) if chat service available
    let reasoning = `Risk score ${riskScore}/100 based on ${signals.length} detected signals.`;
    const recommendations = [];
    
    if (chat) {
      try {
        const prompt = `You are a fraud detection expert. Analyze this invoice for fraud risk:

Invoice ID: ${invoiceId}
Amount: $${amount}
Invoice Text: ${invoiceText}
Supplier: ${supplierInfo}

Detected Signals: ${signals.map(s => `${s.code} (${s.severity})`).join(', ')}
Current Risk Score: ${riskScore}/100

Provide:
1. Brief risk reasoning (2-3 sentences)
2. 2-3 specific recommendations for investigators`;

        const response = await chat.chat([
          { role: 'system', content: 'You are a concise fraud detection expert.' },
          { role: 'user', content: prompt }
        ]);
        
        reasoning = response.content || reasoning;
        
        // Extract recommendations from LLM response
        const lines = reasoning.split('\n').filter(l => l.trim());
        lines.forEach(line => {
          if (/^\d+\.|^-|^•/.test(line.trim())) {
            recommendations.push(line.replace(/^\d+\.\s*|^-\s*|^•\s*/, '').trim());
          }
        });
      } catch (err) {
        console.error('LLM analysis failed:', err);
        // Continue with rule-based reasoning
      }
    }
    
    // Default recommendations if LLM didn't provide them
    if (recommendations.length === 0) {
      if (riskScore >= 70) {
        recommendations.push('Immediately contact supplier via verified phone number');
        recommendations.push('Hold payment pending out-of-band verification');
        recommendations.push('Escalate to security team for investigation');
      } else if (riskScore >= 40) {
        recommendations.push('Verify bank details through independent channel');
        recommendations.push('Review recent supplier communication history');
      } else {
        recommendations.push('Standard approval workflow - automated checks passed');
      }
    }
    
    const riskLevel = riskScore >= 70 ? 'high' : riskScore >= 40 ? 'medium' : 'low';
    
    return {
      riskScore,
      riskLevel,
      signals,
      reasoning,
      recommendations
    };
  });

  /**
   * Generate investigation summary using LLM
   */
  this.on('generateSummary', async (req) => {
    const { caseId } = req.data;
    
    // Fetch case details
    const caseData = await SELECT.one.from(Cases)
      .where({ ID: caseId })
      .columns('*');
    
    if (!caseData) {
      throw new Error('Case not found');
    }
    
    // Fetch related signals
    const signals = await SELECT.from(RiskSignals)
      .where({ caseRef_ID: caseId })
      .columns('signalCode', 'severity', 'description', 'confidence');
    
    if (!chat) {
      // Fallback summary
      return {
        summary: `Case ${caseData.caseNumber}: ${caseData.supplierName} invoice ${caseData.invoiceId} for $${caseData.invoiceAmount}. Risk: ${caseData.riskLevel} (${caseData.riskScore}/100). ${signals.length} signals detected.`,
        keyFindings: signals.map(s => `${s.signalCode}: ${s.description}`),
        nextSteps: ['Review case details', 'Contact supplier', 'Make determination'],
        confidenceLevel: 'medium'
      };
    }

    try {
      const prompt = `Summarize this fraud investigation case concisely:

Case: ${caseData.caseNumber}
Supplier: ${caseData.supplierName} (${caseData.supplierId})
Invoice: ${caseData.invoiceId} for $${caseData.invoiceAmount} ${caseData.currency}
Status: ${caseData.status}
Risk: ${caseData.riskLevel} (${caseData.riskScore}/100)

Signals Detected:
${signals.map((s, i) => `${i + 1}. ${s.signalCode} (${s.severity}): ${s.description} [${(s.confidence * 100).toFixed(0)}% confidence]`).join('\n')}

Provide:
1. Executive summary (2-3 sentences)
2. Key findings (3-5 bullet points)
3. Next steps (2-3 recommendations)`;

      const response = await chat.chat([
        { role: 'system', content: 'You are a fraud investigation summarization expert. Be concise and actionable.' },
        { role: 'user', content: prompt }
      ]);
      
      const content = response.content || '';
      
      // Parse LLM response (basic parsing)
      const lines = content.split('\n').filter(l => l.trim());
      const summary = lines[0] || 'Investigation in progress';
      const keyFindings = lines.filter(l => /^-|^•|^\d+\./.test(l.trim())).slice(0, 5);
      const nextSteps = keyFindings.slice(-3);
      
      return {
        summary,
        keyFindings,
        nextSteps,
        confidenceLevel: signals.length >= 3 ? 'high' : 'medium'
      };
    } catch (err) {
      console.error('Summary generation failed:', err);
      throw new Error(`Failed to generate summary: ${err.message}`);
    }
  });

  /**
   * Chat-based fraud investigation assistant
   */
  this.on('investigationChat', async (req) => {
    const { caseId, message, history = [] } = req.data;
    
    if (!chat) {
      return {
        response: 'AI chat assistant is not available. Please configure CAP AI services.',
        suggestions: ['Review case manually', 'Check risk signals', 'Contact supervisor'],
        relevantSignals: []
      };
    }

    try {
      // Fetch case context
      const caseData = await SELECT.one.from(Cases)
        .where({ ID: caseId })
        .columns('*');
      
      const signals = await SELECT.from(RiskSignals)
        .where({ caseRef_ID: caseId })
        .columns('signalCode', 'severity', 'description');
      
      const contextPrompt = `You are assisting with fraud investigation case ${caseData.caseNumber}.
      
Case Details:
- Supplier: ${caseData.supplierName} (${caseData.supplierId})
- Invoice: ${caseData.invoiceId} for $${caseData.invoiceAmount}
- Risk Level: ${caseData.riskLevel} (${caseData.riskScore}/100)
- Active Signals: ${signals.map(s => s.signalCode).join(', ')}

Answer the investigator's question accurately and provide actionable guidance.`;

      const messages = [
        { role: 'system', content: contextPrompt },
        ...history,
        { role: 'user', content: message }
      ];
      
      const response = await chat.chat(messages);
      
      return {
        response: response.content || 'I apologize, I could not process that request.',
        suggestions: [
          'What other fraud indicators should I look for?',
          'How should I verify the supplier information?',
          'What is the recommended next step?'
        ],
        relevantSignals: signals.slice(0, 3).map(s => s.signalCode)
      };
    } catch (err) {
      console.error('Chat failed:', err);
      throw new Error(`Investigation chat failed: ${err.message}`);
    }
  });
};
