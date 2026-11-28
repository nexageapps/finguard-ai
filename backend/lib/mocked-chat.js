/**
 * Mocked Chat/LLM Service for Local Development
 * Provides rule-based responses for fraud investigation scenarios
 */
module.exports = class MockedChat {
  constructor() {
    this.model = 'mocked-chat-local';
    this.maxTokens = 2000;
  }

  /**
   * Process chat messages and generate response
   */
  async chat(messages, options = {}) {
    if (!Array.isArray(messages) || messages.length === 0) {
      throw new Error('Invalid messages format');
    }

    const lastMessage = messages[messages.length - 1];
    const userContent = lastMessage.content.toLowerCase();
    
    // Rule-based responses for common fraud investigation scenarios
    let response = this._generateResponse(userContent, messages);
    
    return {
      content: response,
      model: this.model,
      finishReason: 'stop',
      usage: {
        promptTokens: this._estimateTokens(messages),
        completionTokens: this._estimateTokens([{ content: response }]),
        totalTokens: this._estimateTokens(messages) + this._estimateTokens([{ content: response }])
      }
    };
  }

  /**
   * Generate contextual response based on user query
   */
  _generateResponse(userContent, messages) {
    // Extract context from system message
    const systemMsg = messages.find(m => m.role === 'system');
    const context = systemMsg ? systemMsg.content : '';

    // Bank account change scenarios
    if (/bank.*change|account.*change|new.*bank|iban/i.test(userContent)) {
      return `Based on the detected bank account change signal, this is a high-risk scenario commonly associated with Business Email Compromise (BEC) fraud.

Key Risk Factors:
1. Unauthorized bank account changes are a primary vector for payment fraud
2. Urgency language often accompanies fraudulent requests
3. Attackers may impersonate supplier contacts via compromised email

Recommended Actions:
1. Contact the supplier immediately via an independently verified phone number (not from the email)
2. Confirm the bank account change through a trusted channel (phone, in-person)
3. Hold all payments until verification is complete
4. Review email headers for signs of spoofing or compromise

This case requires immediate human review before any payment processing.`;
    }

    // PO mismatch scenarios
    if (/po.*mismatch|purchase.*order|variance|amount.*difference/i.test(userContent)) {
      return `The purchase order amount variance requires investigation. Common causes include:

Legitimate Reasons:
- Shipping costs added after PO creation
- Quantity adjustments due to availability
- Currency conversion variations
- Authorized change orders

Fraud Indicators:
- Overbilling by small percentages to avoid detection
- Inflated quantities or unit prices
- Duplicate line items
- Unauthorized scope expansion

Recommended Actions:
1. Compare invoice line items against the original PO in detail
2. Verify any change orders or amendments are properly authorized
3. Check for duplicate submissions of similar amounts
4. Contact procurement to confirm variance approval

Document all findings for audit trail compliance.`;
    }

    // Duplicate invoice scenarios
    if (/duplicate|already.*paid|resubmit/i.test(userContent)) {
      return `Duplicate invoice submission detected - this could be accidental or intentional fraud.

Investigation Steps:
1. Search payment ledger for matching invoice numbers, amounts, or references
2. Check for slight variations in invoice numbering (e.g., INV-001 vs INV-0001)
3. Verify payment status with accounts payable
4. Review submission dates and channels (email, portal, fax)

Fraud Patterns:
- Intentional resubmission hoping for double payment
- Invoice number manipulation to bypass duplicate detection
- Submission through multiple channels simultaneously

If duplicate payment occurred:
1. Immediately notify supplier for refund
2. Document incident in audit trail
3. Update duplicate detection rules
4. Review controls for improvement opportunities`;
    }

    // Risk assessment queries
    if (/risk.*score|risk.*level|assess/i.test(userContent)) {
      const riskMatch = context.match(/risk.*(\d+)\/100/i);
      const riskScore = riskMatch ? parseInt(riskMatch[1]) : 50;
      
      if (riskScore >= 70) {
        return `This case presents HIGH RISK (${riskScore}/100) requiring immediate escalation.

The combination of detected fraud signals indicates a probable fraud attempt. Multiple high-severity indicators align with known attack patterns documented in fraud intelligence databases.

Immediate Actions Required:
1. HOLD all payments to this supplier
2. Escalate to fraud investigation team
3. Verify supplier identity through out-of-band communication
4. Review all recent transactions with this supplier
5. Document all findings for potential law enforcement reporting

Do not process any payments until security clearance is obtained. The financial and reputational risk of proceeding is unacceptable.`;
      } else if (riskScore >= 40) {
        return `This case shows MEDIUM RISK (${riskScore}/100) requiring manual review.

While not immediately flagged as fraud, several concerning indicators warrant human investigation before payment approval.

Review Actions:
1. Verify invoice details against supporting documentation
2. Contact supplier to confirm invoice authenticity
3. Review recent supplier communication for anomalies
4. Check for similar patterns in historical cases
5. Obtain manager approval before payment release

Standard payment controls apply. Document review findings and approval chain before proceeding.`;
      } else {
        return `This case presents LOW RISK (${riskScore}/100) for fraud.

The automated checks found minimal concerning indicators. However, all invoices require basic verification per policy.

Standard Processing:
1. Confirm invoice matches purchase order and goods receipt
2. Verify payment terms and amounts
3. Obtain standard approval signatures
4. Process through normal payment workflow

No additional fraud investigation steps required at this time. Continue with standard accounts payable procedures.`;
      }
    }

    // Investigation summary requests
    if (/summary|overview|summarize/i.test(userContent)) {
      return `Investigation Summary:

The fraud detection system has analyzed multiple data points including invoice details, supplier information, transaction patterns, and known fraud indicators. 

Key Findings:
- Automated rule engine identified specific risk signals
- Each signal has been assigned a confidence level and severity
- Historical fraud intelligence has been cross-referenced
- Risk score calculated using industry-standard methodology

The analysis combines deterministic rules with pattern matching against known fraud schemes documented by CERT organizations, FBI IC3, and financial industry bodies.

Next Steps:
Based on the risk level, follow the prescribed investigation and approval workflow. All cases require human review and approval per regulatory compliance requirements.

This AI-assisted triage is advisory only - qualified fraud investigators must make final determinations.`;
    }

    // Generic investigation assistance
    if (/what|how|why|should|recommend/i.test(userContent)) {
      return `I'm here to assist with your fraud investigation. Based on the case details:

The detected signals suggest potential fraud patterns that warrant investigation. Each signal has been evaluated for severity and confidence level.

Investigation Guidance:
1. Review all detected signals and their descriptions
2. Verify facts through independent channels (phone, in-person, trusted contacts)
3. Check historical records for similar patterns
4. Document all findings and verification steps
5. Follow your organization's escalation procedures

Best Practices:
- Never trust email alone for financial changes
- Always verify through multiple independent channels
- Document every step for audit compliance
- When in doubt, escalate to supervisors
- Trust your instincts if something feels wrong

Would you like specific guidance on any particular aspect of this investigation?`;
    }

    // Default response
    return `Thank you for your question about this fraud investigation case.

I'm an AI assistant designed to help with fraud detection and investigation workflow. I can provide:
- Risk assessment interpretation
- Investigation recommendations
- Fraud pattern explanations
- Best practice guidance
- Workflow assistance

Please ask specific questions about the case signals, risk factors, or investigation steps, and I'll provide detailed guidance based on fraud detection best practices and industry standards.

Remember: This is an advisory tool to assist human investigators. All final decisions must be made by qualified personnel following your organization's policies and regulatory requirements.`;
  }

  /**
   * Estimate token count (rough approximation)
   */
  _estimateTokens(messages) {
    const text = messages.map(m => m.content).join(' ');
    // Rough estimate: ~4 characters per token
    return Math.ceil(text.length / 4);
  }
};
