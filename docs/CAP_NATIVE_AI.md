# SAP CAP Native AI Integration Guide

## Overview

FinGuard AI leverages **SAP Cloud Application Programming Model (CAP) Native AI** features to provide intelligent fraud detection, semantic search, and LLM-powered investigation assistance. This integration eliminates the need for separate AI service implementations while providing a unified, enterprise-grade AI platform.

## Architecture

```mermaid
graph TB
    subgraph "CAP Application Layer"
        SRV[finguard-service.cds]
        AI_SRV[ai-service.cds]
        IMPL[ai-service.js]
    end
    
    subgraph "CAP AI Framework"
        AI_CORE[@cap-js/ai-core]
        LLM_PLUGIN[cap-llm-plugin]
        EMB_SVC[Embeddings Service]
        CHAT_SVC[Chat Service]
    end
    
    subgraph "Development Mode"
        MOCK_EMB[Mocked Embeddings]
        MOCK_CHAT[Mocked Chat]
    end
    
    subgraph "Production Backends"
        SAP_AI[SAP AI Core]
        AZURE[Azure OpenAI]
        CUSTOM[Custom Models]
    end
    
    subgraph "Data Layer"
        PG[(PostgreSQL + pgvector)]
        FRAUD_DB[FraudIntelligence Table]
    end
    
    AI_SRV --> IMPL
    IMPL --> AI_CORE
    IMPL --> LLM_PLUGIN
    AI_CORE --> EMB_SVC
    AI_CORE --> CHAT_SVC
    
    EMB_SVC --> MOCK_EMB
    CHAT_SVC --> MOCK_CHAT
    EMB_SVC --> SAP_AI
    CHAT_SVC --> AZURE
    EMB_SVC --> CUSTOM
    
    IMPL --> PG
    PG --> FRAUD_DB
    
    style AI_CORE fill:#0FAAFF
    style SAP_AI fill:#0FAAFF
    style AZURE fill:#00A4EF
```

## Key Features

### 1. **Text Embeddings**
Generate high-dimensional vector representations of invoice text, supplier communications, and fraud patterns for semantic similarity matching.

**Use Cases:**
- Find similar fraud patterns in historical intelligence database
- Detect anomalous invoice language compared to legitimate transactions
- Cluster related fraud schemes for pattern analysis

**Models:**
- Development: Deterministic hash-based embeddings (1536 dimensions)
- Production: Azure OpenAI `text-embedding-ada-002` or SAP AI Core models

### 2. **Chat/LLM Services**
Conversational AI for fraud investigation assistance, risk explanation, and decision support.

**Use Cases:**
- Generate human-readable investigation summaries
- Explain risk scores and detected signals to non-technical users
- Interactive Q&A for investigators during case review
- Automated recommendation generation

**Models:**
- Development: Rule-based fraud investigation chatbot
- Production: GPT-4, Claude 3.5 Sonnet, or fine-tuned domain models

### 3. **Vector Search**
Semantic search over fraud intelligence database using cosine similarity on embeddings.

**Use Cases:**
- "Find fraud patterns similar to this invoice text"
- Cross-reference against CERT advisories, FBI IC3 reports
- Historical case matching for precedent-based decisions

**Implementation:**
- Development: In-memory vector similarity
- Production: Native PostgreSQL `pgvector` extension

### 4. **Hybrid Risk Scoring**
Combines deterministic rules (Tier 1), ML classification (Tier 2), and LLM reasoning (Tier 3).

**Workflow:**
```
Invoice Input
    ↓
[Tier 1: Rules] → Base Risk Score (0-100)
    ↓
[Tier 2: Embeddings + Classification] → ML Probability
    ↓
[Tier 3: LLM Synthesis] → Explanation + Recommendations
    ↓
Final Assessment
```

## Service Definitions

### AI Service CDS Schema

```cds
// backend/srv/ai-service.cds
service AIService @(path: '/api/v1/ai') {
  
  // Generate vector embeddings
  action generateEmbedding(text: String) returns {
    embedding: array of Double;
    model: String;
    dimensions: Integer;
  };

  // Semantic fraud pattern search
  action searchSimilarFraud(query: String, limit: Integer) returns array of {
    ID: UUID;
    fraudType: String;
    description: String;
    similarity: Double;
    severity: String;
    source: String;
  };

  // AI-powered risk assessment
  action assessRisk(
    invoiceId: String,
    invoiceText: String,
    amount: Decimal,
    supplierInfo: String
  ) returns {
    riskScore: Integer;
    riskLevel: String;
    signals: array of {...};
    reasoning: String;
    recommendations: array of String;
  };

  // Generate investigation summary
  action generateSummary(caseId: UUID) returns {
    summary: String;
    keyFindings: array of String;
    nextSteps: array of String;
    confidenceLevel: String;
  };

  // Investigation chat assistant
  action investigationChat(
    caseId: UUID,
    message: String,
    history: array of {...}
  ) returns {
    response: String;
    suggestions: array of String;
    relevantSignals: array of String;
  };
}
```

## Configuration

### package.json

```json
{
  "dependencies": {
    "@sap/cds": "^8.5.0",
    "@cap-js/ai-core": "^1.3.0",
    "@cap-js/hana": "^1.3.0",
    "cap-llm-plugin": "^1.4.0",
    "pgvector": "^0.2.0"
  },
  "cds": {
    "requires": {
      "AI": {
        "kind": "generic",
        "[development]": {
          "impl": "@cap-js/ai-core/src/mocked"
        },
        "[production]": {
          "destinationName": "AI-CORE-DESTINATION"
        }
      },
      "embeddings": {
        "kind": "AI",
        "model": "text-embedding-ada-002"
      },
      "chat": {
        "kind": "AI",
        "model": "gpt-4"
      }
    },
    "vectorSearch": {
      "enabled": true,
      "table": "FraudIntelligence",
      "dimension": 1536,
      "distanceFunction": "cosine"
    }
  }
}
```

### .cdsrc.json

```json
{
  "requires": {
    "db": {
      "kind": "sql",
      "[production]": {
        "kind": "postgres"
      }
    },
    "embeddings": {
      "[development]": {
        "impl": "./lib/mocked-embeddings"
      },
      "[production]": {
        "kind": "azure-openai",
        "endpoint": "${env:AZURE_OPENAI_ENDPOINT}",
        "apiKey": "${env:AZURE_OPENAI_KEY}",
        "model": "text-embedding-ada-002"
      }
    },
    "chat": {
      "[development]": {
        "impl": "./lib/mocked-chat"
      },
      "[production]": {
        "kind": "azure-openai",
        "endpoint": "${env:AZURE_OPENAI_ENDPOINT}",
        "apiKey": "${env:AZURE_OPENAI_KEY}",
        "model": "gpt-4"
      }
    }
  },
  "plugins": {
    "ai": {
      "enabled": true,
      "vectorSearch": {
        "enabled": true,
        "table": "FraudIntelligence",
        "dimension": 1536
      }
    }
  }
}
```

## Implementation Examples

### 1. Risk Assessment with AI

```javascript
// backend/srv/ai-service.js
this.on('assessRisk', async (req) => {
  const { invoiceText, amount } = req.data;
  
  // Tier 1: Rule-based detection
  const ruleSignals = detectRuleSignals(invoiceText);
  let riskScore = calculateRuleScore(ruleSignals);
  
  // Tier 2: Semantic analysis (if embeddings available)
  if (embeddings) {
    const embedding = await embeddings.getEmbedding(invoiceText);
    const similarFraud = await vectorSearch(embedding);
    if (similarFraud.length > 0) {
      riskScore = Math.max(riskScore, similarFraud[0].severity_score);
    }
  }
  
  // Tier 3: LLM reasoning (if chat available)
  let reasoning = `Rule-based score: ${riskScore}/100`;
  if (chat) {
    const response = await chat.chat([
      {
        role: 'system',
        content: 'You are a fraud detection expert.'
      },
      {
        role: 'user',
        content: `Analyze this invoice for fraud: ${invoiceText}`
      }
    ]);
    reasoning = response.content;
  }
  
  return {
    riskScore,
    riskLevel: riskScore >= 70 ? 'high' : 'medium',
    signals: ruleSignals,
    reasoning,
    recommendations: generateRecommendations(riskScore)
  };
});
```

### 2. Semantic Fraud Search

```javascript
this.on('searchSimilarFraud', async (req) => {
  const { query, limit = 5 } = req.data;
  
  // Generate query embedding
  const queryEmbedding = await embeddings.getEmbedding(query);
  
  // Vector similarity search
  const results = await SELECT.from(FraudIntelligence)
    .columns('ID', 'fraudType', 'description', 'severity', 'source')
    .orderBy`COSINE_SIMILARITY(embedding, ${queryEmbedding}) DESC`
    .limit(limit);
  
  return results.map(r => ({
    ...r,
    similarity: calculateCosineSimilarity(queryEmbedding, r.embedding)
  }));
});
```

### 3. Investigation Chat

```javascript
this.on('investigationChat', async (req) => {
  const { caseId, message, history } = req.data;
  
  // Load case context
  const caseData = await SELECT.one.from(Cases)
    .where({ ID: caseId });
  const signals = await SELECT.from(RiskSignals)
    .where({ caseRef_ID: caseId });
  
  // Build context-aware prompt
  const contextPrompt = `
    Case: ${caseData.caseNumber}
    Risk: ${caseData.riskLevel} (${caseData.riskScore}/100)
    Signals: ${signals.map(s => s.signalCode).join(', ')}
  `;
  
  // Chat with LLM
  const response = await chat.chat([
    { role: 'system', content: contextPrompt },
    ...history,
    { role: 'user', content: message }
  ]);
  
  return {
    response: response.content,
    suggestions: generateSuggestions(caseData),
    relevantSignals: signals.slice(0, 3).map(s => s.signalCode)
  };
});
```

## Mocked Services for Development

### Mocked Embeddings

```javascript
// backend/lib/mocked-embeddings.js
class MockedEmbeddings {
  async getEmbedding(text) {
    // Deterministic hash-based embedding
    const embedding = new Array(1536).fill(0);
    for (let i = 0; i < text.length; i++) {
      const index = (text.charCodeAt(i) * (i + 1)) % 1536;
      embedding[index] += (text.charCodeAt(i) / 1000) - 0.05;
    }
    // Normalize to unit vector
    const magnitude = Math.sqrt(
      embedding.reduce((sum, v) => sum + v * v, 0)
    );
    return {
      embedding: embedding.map(v => v / magnitude),
      model: 'mocked-local',
      dimensions: 1536
    };
  }
}
```

### Mocked Chat

```javascript
// backend/lib/mocked-chat.js
class MockedChat {
  async chat(messages) {
    const userContent = messages[messages.length - 1].content;
    
    // Rule-based responses for common fraud scenarios
    if (/bank.*change/i.test(userContent)) {
      return {
        content: `Bank account change detected - HIGH RISK...`,
        model: 'mocked-local'
      };
    }
    
    return {
      content: 'Investigation guidance based on detected signals...',
      model: 'mocked-local'
    };
  }
}
```

## Production Deployment

### Option 1: Azure OpenAI

```bash
# Environment variables
export AZURE_OPENAI_ENDPOINT=https://your-instance.openai.azure.com
export AZURE_OPENAI_KEY=your-api-key

# No code changes needed - CAP uses configuration
npm start
```

### Option 2: SAP AI Core (BTP)

```bash
# Create destination in BTP Cockpit:
# Name: AI-CORE-DESTINATION
# Type: HTTP
# URL: https://api.ai.prod.{region}.aws.ml.hana.ondemand.com
# Authentication: OAuth2ClientCredentials

# Deploy to Cloud Foundry
cf push
```

### Option 3: Custom Model Endpoints

```json
// .cdsrc.json
{
  "requires": {
    "chat": {
      "[production]": {
        "kind": "generic",
        "url": "${env:CUSTOM_LLM_ENDPOINT}",
        "headers": {
          "Authorization": "Bearer ${env:CUSTOM_API_KEY}"
        }
      }
    }
  }
}
```

## Testing

### Unit Tests

```javascript
// tests/ai-service.test.js
const cds = require('@sap/cds');

describe('AI Service', () => {
  let AIService;
  
  beforeAll(async () => {
    AIService = await cds.connect.to('AIService');
  });
  
  test('generateEmbedding returns vector', async () => {
    const result = await AIService.generateEmbedding({
      text: 'Urgent bank account change'
    });
    
    expect(result.embedding).toHaveLength(1536);
    expect(result.model).toBeDefined();
  });
  
  test('assessRisk detects bank change', async () => {
    const result = await AIService.assessRisk({
      invoiceText: 'Please update payment to new bank account',
      amount: 50000
    });
    
    expect(result.riskScore).toBeGreaterThan(50);
    expect(result.signals).toContainEqual(
      expect.objectContaining({ code: 'BANK_CHANGE_DETECTED' })
    );
  });
});
```

### Integration Tests

```bash
# Start services
npm start

# Test AI endpoints
curl -X POST http://localhost:4004/api/v1/ai/assessRisk \
  -H "Content-Type: application/json" \
  -d '{
    "invoiceText": "Urgent: update bank details",
    "amount": 100000
  }'
```

## Performance Considerations

### Embedding Caching

```javascript
// Enable caching in .cdsrc.json
{
  "plugins": {
    "ai": {
      "embeddings": {
        "cacheEnabled": true,
        "cacheTTL": 86400  // 24 hours
      }
    }
  }
}
```

### Vector Search Optimization

```sql
-- PostgreSQL pgvector index
CREATE INDEX ON finguard_FraudIntelligence 
USING ivfflat (embedding vector_cosine_ops) 
WITH (lists = 100);
```

### Batch Processing

```javascript
// Process multiple embeddings in parallel
const texts = [text1, text2, text3];
const embeddings = await Promise.all(
  texts.map(t => embeddingService.getEmbedding(t))
);
```

## Cost Management

| Service | Development | Production (Est.) |
|---------|-------------|-------------------|
| **Embeddings** | Free (mocked) | $0.0001/1K tokens (Azure) |
| **Chat/LLM** | Free (mocked) | $0.03/1K tokens (GPT-4) |
| **Vector Storage** | Minimal | $0.25/GB/month (Postgres) |
| **API Calls** | Unlimited | Rate-limited by provider |

**Optimization Tips:**
- Cache embeddings for static fraud intelligence
- Use batch embedding generation
- Implement request throttling for chat
- Monitor token usage in production

## Security Best Practices

1. **Never log sensitive data**: Redact PII from AI prompts
2. **Use secure destinations**: Configure via BTP Cockpit, not code
3. **Rotate API keys**: Regular credential rotation policy
4. **Audit AI decisions**: Log all risk assessments for compliance
5. **Data residency**: Ensure AI processing complies with regulations

## Troubleshooting

### Issue: "AI service not available"

```bash
# Check configuration
cds env get requires.AI

# Verify credentials
echo $AZURE_OPENAI_ENDPOINT

# Test with mock
NODE_ENV=development npm start
```

### Issue: "Embedding dimension mismatch"

```javascript
// Ensure consistent dimensions
const dimension = 1536;  // OpenAI ada-002
// Update database schema to match
```

### Issue: "Vector search returns no results"

```sql
-- Check if embeddings are populated
SELECT COUNT(*) FROM finguard_FraudIntelligence 
WHERE embedding IS NOT NULL;

-- Rebuild vector index
REINDEX INDEX fraud_intelligence_embedding_idx;
```

## References

- [SAP CAP AI Documentation](https://cap.cloud.sap/docs/guides/ai)
- [Azure OpenAI Service](https://azure.microsoft.com/en-us/products/ai-services/openai-service)
- [SAP AI Core](https://help.sap.com/docs/ai-core)
- [PostgreSQL pgvector](https://github.com/pgvector/pgvector)
- [CAP LLM Plugin](https://www.npmjs.com/package/cap-llm-plugin)

## Support

For CAP AI integration issues:
- File issues at: https://github.com/your-org/finguard-ai/issues
- SAP Community: https://community.sap.com
- Stack Overflow: Tag with `sap-cap` and `ai`
