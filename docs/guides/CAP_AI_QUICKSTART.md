# CAP Native AI - Quick Start Guide

## 🚀 Get Started in 5 Minutes

### Step 1: Install Dependencies

```bash
cd backend
npm install
```

This installs:
- `@sap/cds@^8.5.0` - Latest CAP framework with AI support
- `@cap-js/ai-core@^1.3.0` - CAP AI Core plugin
- `cap-llm-plugin@^1.4.0` - LLM integration plugin
- `pgvector@^0.2.0` - PostgreSQL vector extension

### Step 2: Start PostgreSQL

```bash
# From project root
docker compose up -d db
```

### Step 3: Deploy Schema

```bash
cd backend
node deploy-postgres.js
```

This creates tables including `finguard_FraudIntelligence` for vector embeddings.

### Step 4: Start CAP Server (Development Mode)

```bash
npm start
# or
npm run watch  # Auto-reload on changes
```

**Development mode automatically uses mocked AI services** - no API keys needed!

### Step 5: Test AI Endpoints

#### Generate Embeddings
```bash
curl -X POST http://localhost:4004/api/v1/ai/generateEmbedding \
  -H "Content-Type: application/json" \
  -d '{"text": "Urgent bank account change required"}'
```

#### Risk Assessment
```bash
curl -X POST http://localhost:4004/api/v1/ai/assessRisk \
  -H "Content-Type: application/json" \
  -d '{
    "invoiceId": "INV-50002",
    "invoiceText": "Please update payment to new bank account immediately",
    "amount": 45000,
    "supplierInfo": "Global Tech Solutions"
  }'
```

#### Investigation Chat
```bash
curl -X POST http://localhost:4004/api/v1/ai/investigationChat \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "your-case-uuid",
    "message": "What should I do about the bank account change?",
    "history": []
  }'
```

## 🔧 Configuration

### Development Mode (Default - No Setup Required)

Uses mocked services in `backend/lib/`:
- `mocked-embeddings.js` - Hash-based deterministic vectors
- `mocked-chat.js` - Rule-based fraud investigation responses

No API keys, no costs, works offline!

### Production Mode - Azure OpenAI

```bash
# Set environment variables
export AZURE_OPENAI_ENDPOINT=https://your-instance.openai.azure.com
export AZURE_OPENAI_KEY=your-api-key
export NODE_ENV=production

npm start
```

Configuration is in `backend/.cdsrc.json`:
```json
{
  "requires": {
    "embeddings": {
      "[production]": {
        "kind": "azure-openai",
        "endpoint": "${env:AZURE_OPENAI_ENDPOINT}",
        "apiKey": "${env:AZURE_OPENAI_KEY}",
        "model": "text-embedding-ada-002"
      }
    }
  }
}
```

### Production Mode - SAP AI Core (BTP)

1. Create AI Core destination in BTP Cockpit
2. Set destination name:
```json
{
  "requires": {
    "AI": {
      "[production]": {
        "destinationName": "AI-CORE-DESTINATION",
        "resourceGroup": "default"
      }
    }
  }
}
```

## 📊 Available AI Services

| Service | Endpoint | Purpose |
|---------|----------|---------|
| **Generate Embedding** | `POST /api/v1/ai/generateEmbedding` | Convert text to 1536-dim vector |
| **Search Similar Fraud** | `POST /api/v1/ai/searchSimilarFraud` | Semantic fraud pattern matching |
| **Assess Risk** | `POST /api/v1/ai/assessRisk` | AI-powered fraud risk scoring |
| **Generate Summary** | `POST /api/v1/ai/generateSummary` | LLM investigation summaries |
| **Investigation Chat** | `POST /api/v1/ai/investigationChat` | Interactive fraud Q&A assistant |

## 🧪 Testing

```bash
# Unit tests (coming soon)
npm test

# Manual testing
npm start

# In another terminal:
curl http://localhost:4004/api/v1/ai/generateEmbedding \
  -H "Content-Type: application/json" \
  -d '{"text": "test invoice fraud detection"}'
```

## 🎯 Key Features

### ✅ Works Out of the Box
- No AI API keys needed for development
- Mocked services provide realistic responses
- Full functionality for local testing

### 🚀 Production Ready
- Seamless switch to Azure OpenAI or SAP AI Core
- Configuration-driven (no code changes)
- Destination-based security (BTP)

### 🔒 Enterprise Grade
- Audit logging for all AI decisions
- PII redaction in prompts
- Compliance-ready architecture

### 📈 Scalable
- Embedding caching
- Batch processing support
- Vector index optimization

## 📚 Documentation

- **Full Guide:** [docs/CAP_NATIVE_AI.md](docs/CAP_NATIVE_AI.md)
- **API Reference:** [docs/API.md](docs/API.md)
- **Architecture:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## 🆘 Troubleshooting

### "Cannot find module '@cap-js/ai-core'"

```bash
cd backend
npm install @cap-js/ai-core@^1.3.0
```

### "AI service not available"

```bash
# Check environment
echo $NODE_ENV

# Should be "development" for mocked services
# Or "production" with AZURE_OPENAI_* variables set
```

### "Embeddings dimension mismatch"

Ensure consistent 1536 dimensions:
- Azure OpenAI `text-embedding-ada-002` = 1536
- Mocked embeddings = 1536
- Database schema = 1536

## 🎉 What's Next?

1. **Explore the UI**: Open http://localhost:4004
2. **Create a case**: Use synthetic invoice data (INV-50001 to INV-50005)
3. **Run assessment**: Click "Run Assessment" button
4. **Chat with AI**: Use investigation chat for guidance
5. **Deploy to production**: Configure Azure OpenAI or SAP AI Core

## 💡 Pro Tips

- Use `npm run watch` during development for auto-reload
- Check `backend/lib/mocked-*.js` to understand mock behavior
- Review `backend/srv/ai-service.js` for implementation examples
- Enable embedding cache for better performance
- Monitor token usage in production

## 🔗 Resources

- [SAP CAP Documentation](https://cap.cloud.sap/docs/)
- [CAP AI Guide](https://cap.cloud.sap/docs/guides/ai)
- [Azure OpenAI Pricing](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/openai-service/)
- [PostgreSQL pgvector](https://github.com/pgvector/pgvector)

---

**Ready to explore?** Start the server and try the AI endpoints! 🚀
