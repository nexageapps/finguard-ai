# FinGuard AI - Quick Reference

## 🚀 Start/Stop Commands

```bash
# Start all services
./scripts/start-finguard.sh

# Stop all services  
./scripts/stop-finguard.sh
```

## 🌐 URLs

- **Dashboard**: http://localhost:4004
- **API Docs**: http://localhost:4004/api/v1
- **Health**: http://localhost:4004/health
- **AI Engine**: http://localhost:8000

## 🧪 Test Commands

```bash
# Full system test
./scripts/test/test-full-flow.sh

# Explainability test
./scripts/test/test-explainability.sh

# UI test
./scripts/test/test-ui.sh
```

## 🚢 Deployment

```bash
# Deploy to Hugging Face Spaces
export HF_TOKEN=your_token
export HF_SPACE_REPO=username/finguard-ai
./scripts/deploy/deploy-hf-quick.sh
```

## 📂 Folder Structure

```
finguard-ai/
├── backend/      # Node.js Express + SAP CAP
├── frontend/     # SAP UI5 / Fiori  
├── ai/           # Python LangGraph agents
├── docs/         # Documentation
│   ├── guides/
│   └── deployment/
├── scripts/      # All scripts
│   ├── deploy/
│   └── test/
└── archive/      # Old files
```

## 🎯 Key Features

1. **Dashboard** - Case overview, risk metrics, charts
2. **Case Detail** - 6-section explainability analysis
3. **Settings** - 3 free HF models per category
4. **AI Models**:
   - Classification: FinBERT
   - Embeddings: BGE-small
   - Explainability: Nemotron 70B

## 📊 Database

```bash
# Access PostgreSQL
docker exec -it finguard-ai-db-1 psql -U finguard -d finguard

# Tables
- finguard_Cases
- finguard_RiskSignals  
- finguard_Vendors
- finguard_Assessments
- finguard_AuditEntries
```

## 🔧 Development

```bash
# Backend (Node.js)
cd backend && npm install && node server.js

# Frontend (SAP UI5)  
cd frontend && npm install && npm start

# AI Engine (Python)
cd ai && pip install -r ../requirements.txt
uvicorn apps.api.main:app --reload --port 8000
```

## 📝 Documentation

| Document | Location |
|----------|----------|
| Main README | `README.md` |
| Project Structure | `PROJECT_STRUCTURE.md` |
| Architecture | `docs/ARCHITECTURE.md` |
| CAP AI Guide | `docs/guides/CAP_AI_QUICKSTART.md` |
| HF Deployment | `docs/deployment/DEPLOY_TO_HF_SPACE.md` |

## 🎓 Sample Test Cases

```bash
# Invoice IDs for testing
INV-50001  # Normal transaction
INV-50002  # Bank account changed (High Risk)
INV-50003  # Duplicate reference (Medium Risk)
INV-50004  # PO mismatch + Bank change (High Risk)
INV-50005  # Clean invoice (Low Risk)
```

## 🔐 Environment Variables

```bash
# Required
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=finguard
POSTGRES_USER=finguard
POSTGRES_PASSWORD=finguard_local_only

# Optional (for AI models)
HUGGINGFACE_API_KEY=your_key
ANTHROPIC_API_KEY=your_key
HF_TOKEN=your_token
```

## ✨ Status Check

```bash
# Health check
curl http://localhost:4004/health | jq

# Settings
curl http://localhost:4004/api/v1/settings | jq

# Cases  
curl http://localhost:4004/api/v1/Cases | jq
```

---

**Status**: 🟢 Production Ready
