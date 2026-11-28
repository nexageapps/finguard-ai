<div align="center">

# 🛡️ FinGuard AI

### AI-Powered Fraud Investigation & Invoice Verification Platform

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![SAP CAP](https://img.shields.io/badge/SAP-CAP-0FAAFF)](https://cap.cloud.sap/)
[![UI5](https://img.shields.io/badge/UI5-Fiori-FF9900)](https://ui5.sap.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-316192)](https://www.postgresql.org/)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB)](https://www.python.org/)

<p align="center">
  <img src="https://img.shields.io/badge/🔍-Invoice_Verification-brightgreen" alt="Invoice Verification"/>
  <img src="https://img.shields.io/badge/🤖-AI_Agents-orange" alt="AI Agents"/>
  <img src="https://img.shields.io/badge/📊-Risk_Scoring-red" alt="Risk Scoring"/>
  <img src="https://img.shields.io/badge/🧠-HuggingFace_ML-yellow" alt="HuggingFace"/>
</p>

---

**FinGuard AI** combines rule-based fraud detection, ML-powered risk ranking, and Hugging Face transformer models to investigate suspicious invoices in real-time. Built for SAP ecosystems with enterprise-grade architecture.

[Features](#-features) • [Architecture](#-architecture) • [Quick Start](#-quick-start) • [Scoring System](#-scoring--ranking-system) • [Deployment](#-deployment)

</div>

---

## 🎯 Features

### Core Capabilities

- **🔍 Auto-Lookup**: Enter invoice ID → automatically fetch all details from ERP/synthetic data
- **📊 Multi-Stage Scoring**:
  1. **Rule-Based Engine**: Deterministic fraud patterns (bank changes, PO mismatches, duplicates)
  2. **Risk Ranking**: Statistical anomaly detection and behavioral analysis  
  3. **ML Enhancement**: Hugging Face models for advanced pattern recognition
- **🤖 AI Agents**: LangGraph-powered investigation workflow (Document → Vendor → Detect → Intel → Risk → Audit)
- **📈 Real-Time Dashboard**: Fiori-compliant UI with KPIs, case management, and drill-down
- **🔐 Audit Trail**: Complete investigation provenance for compliance
- **🌐 SAP Integration**: OData V4 API, CAP service layer, S/4HANA connectivity

### Technical Highlights

- **Frontend**: SAP UI5 with MVP architecture (Model-View-Presenter)
- **Backend**: SAP CAP (Cloud Application Programming Model) + PostgreSQL
- **AI/ML**: LangChain, LangGraph, Anthropic Claude, Hugging Face transformers
- **Database**: PostgreSQL 16 + pgvector for embeddings
- **Deployment**: Cloud Foundry, Hugging Face Spaces

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     SAP UI5 Frontend                       │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐           │
│  │   Model    │  │    View    │  │  Presenter │  (MVP)    │
│  └─────┬──────┘  └──────┬─────┘  └─────┬──────┘           │
└────────┼─────────────────┼──────────────┼──────────────────┘
         │                 │              │
         └─────────────────┴──────────────┘
                           │
                 ┌─────────▼────────┐
                 │   OData V4 API   │
                 │  (Express.js)    │
                 └─────────┬────────┘
                           │
         ┌─────────────────┴──────────────────┐
         │                                     │
    ┌────▼─────┐                        ┌─────▼─────┐
    │   SAP    │                        │  Scoring  │
    │   CAP    │◄───────────────────────│  Engine   │
    │ Services │                        └─────┬─────┘
    └────┬─────┘                              │
         │                              ┌─────▼─────────┐
         │                              │  1. Rules     │
    ┌────▼──────────┐                  │  2. Ranking   │
    │  PostgreSQL   │                  │  3. HF Model  │
    │  + pgvector   │                  └───────────────┘
    └───────────────┘
         │
    ┌────▼──────────────────────────────────────────┐
    │          LangGraph AI Agents                  │
    │  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐     │
    │  │ Doc  │→ │Vendor│→ │Detect│→ │ Risk │     │
    │  └──────┘  └──────┘  └──────┘  └──────┘     │
    │      ↓          ↓         ↓          ↓       │
    │  ┌──────────────────────────────────────┐   │
    │  │        Intelligence & Audit          │   │
    │  └──────────────────────────────────────┘   │
    └───────────────────────────────────────────────┘
```

---

## 📊 Scoring & Ranking System

### Three-Stage Fraud Detection

#### 🎯 Stage 1: Rule-Based Scoring (Deterministic)

| Rule | Weight | Severity | Description |
|------|--------|----------|-------------|
| Bank Account Changed | 50 pts | High | Bank details modified within 30 days |
| PO Amount Mismatch >10% | 35 pts | High | Invoice significantly exceeds PO |
| PO Amount Mismatch 2-10% | 20 pts | Medium | Invoice moderately exceeds PO |
| Duplicate Reference | 30 pts | Medium | Similar invoice already processed |
| High Value (>$50k) | 10 pts | Low | Requires additional review |
| Round Amount | 5 pts | Low | Suspiciously round number |

**Risk Levels:**
- 🔴 **High Risk** (70-100): Immediate human review required
- 🟡 **Medium Risk** (40-69): Enhanced verification workflow
- 🟢 **Low Risk** (0-39): Standard approval process

#### 📈 Stage 2: Statistical Ranking

- Anomaly detection using historical patterns
- Vendor behavior analysis
- Time-series comparison
- Peer group benchmarking

#### 🧠 Stage 3: ML Enhancement (Hugging Face)

When rule-based score is inconclusive (40-70 range), trigger ML model:

```python
# Hugging Face model integration
from transformers import AutoModelForSequenceClassification, AutoTokenizer

model_name = "ProsusAI/finbert"  # Financial BERT
# or "microsoft/deberta-v3-base" for general fraud detection

# Features: invoice text, vendor history, transaction patterns
# Output: fraud probability, explainable features
```

**ML Model Selection:**
- **FinBERT**: Financial sentiment & anomaly detection
- **DeBERTa-v3**: General fraud pattern recognition  
- **Custom Fine-tuned**: Domain-specific invoice fraud (optional)

---

## 🚀 Quick Start

### Prerequisites

```bash
# Required
- Node.js 18+ (for SAP CAP)
- Python 3.12+ (for AI agents)
- Docker Desktop (for PostgreSQL)
- SAP CDS CLI: npm install -g @sap/cds-dk
```

### 1. Clone & Install

```bash
git clone https://github.com/your-org/finguard-ai.git
cd finguard-ai

# Backend (CAP + Node.js)
cd backend && npm install

# AI Layer (Python + LangChain)
cd ../ai && pip install -r requirements.txt
```

### 2. Start Database

```bash
docker compose up -d db

# Deploy schema & sample data
cd backend && node deploy-postgres.js
```

### 3. Run Application

```bash
# Start backend (port 4004)
cd backend && node server.js

# Or use the startup script
./start-finguard.sh
```

### 4. Access Application

🌐 **Frontend**: http://localhost:4004  
📊 **API**: http://localhost:4004/api/v1/Cases  
❤️ **Health**: http://localhost:4004/health

---

## 💡 Usage

### Create Investigation

1. Click **"New Investigation"** button
2. Enter **Invoice ID** (e.g., `INV-50001`)
3. Click **🔍 Search** → details auto-populate
4. Click **"Create & Analyze"**
5. System automatically:
   - Runs rule-based scoring
   - Calculates risk level
   - Flags fraud signals
   - Generates recommendation

### Available Test Invoices

| Invoice ID | Supplier | Amount | Risk | Signals |
|-----------|----------|--------|------|---------|
| INV-50001 | Acme Industrial | $15,420 | Medium | PO mismatch |
| INV-50002 | Global Tech | $45,000 | High | Bank change |
| INV-50003 | Continental Mfg | $10,000 | Medium | Duplicate |
| INV-50004 | Eastern Europe | $88,000 | High | Bank change + PO mismatch |
| INV-50005 | Pacific Office | $2,500 | Low | Clean |

---

## 🗂️ Project Structure

```
finguard-ai/
├── backend/              # SAP CAP backend
│   ├── db/
│   │   ├── schema.cds            # CDS data model
│   │   ├── schema-postgres.sql   # PostgreSQL DDL
│   │   └── data/                 # Sample CSV data
│   ├── srv/
│   │   ├── finguard-service.cds  # OData service definition
│   │   └── finguard-service.js   # Service handlers
│   ├── server.js                 # Express + scoring engine
│   └── package.json
│
├── frontend/webapp/      # SAP UI5 frontend (MVP pattern)
│   ├── view/
│   │   ├── Dashboard.view.xml    # Main dashboard
│   │   └── NewCaseDialog.fragment.xml
│   ├── controller/
│   │   └── Dashboard.controller.js
│   ├── model/
│   │   └── CaseModel.js          # Data layer
│   ├── presenter/
│   │   └── DashboardPresenter.js # Business logic
│   ├── manifest.json             # App descriptor
│   └── index.html
│
├── ai/                   # AI agents & ML models
│   ├── agents/
│   │   ├── document/     # Document extraction
│   │   ├── vendor/       # Vendor verification
│   │   ├── detect/       # Fraud detection
│   │   ├── intel/        # Intelligence search
│   │   ├── risk/         # Risk assessment
│   │   └── orchestrator/ # LangGraph workflow
│   └── models/           # HuggingFace models
│
├── middleware/           # SAP integration
│   └── sap/
│       └── odata_client.py
│
├── shared/               # Common utilities
│   ├── contracts/        # Pydantic models
│   └── services/         # Shared services
│
├── infra/               # Infrastructure
│   └── postgres/        # DB scripts
│
├── .github/workflows/   # CI/CD
│   ├── deploy-cf.yml    # Cloud Foundry
│   └── deploy-huggingface.yml
│
├── docker-compose.yml
├── manifest.yml         # CF deployment
└── README.md
```

---

## 🔧 Configuration

### Environment Variables

```bash
# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=finguard
POSTGRES_USER=finguard
POSTGRES_PASSWORD=finguard_local_only

# AI Models
ANTHROPIC_API_KEY=your-key
HUGGINGFACE_API_KEY=your-key

# SAP S/4HANA (optional)
SAP_API_URL=https://your-sap-system
SAP_CLIENT_ID=your-client-id
SAP_CLIENT_SECRET=your-secret
```

### CAP Configuration

Edit `backend/package.json`:

```json
{
  "cds": {
    "requires": {
      "db": {
        "kind": "postgres",
        "credentials": { ... }
      }
    }
  }
}
```

---

## 🚢 Deployment

### Cloud Foundry (SAP BTP)

```bash
# Build
npm run build

# Deploy
cf push -f manifest.yml

# Bind services
cf bind-service finguard-ai postgresql-service
```

### Hugging Face Spaces

```bash
# Push to HF Space
git remote add hf https://huggingface.co/spaces/your-org/finguard-ai
git push hf main

# Configure secrets in Space settings
```

### Docker

```bash
docker build -t finguard-ai .
docker run -p 4004:4004 finguard-ai
```

---

## 🧪 Testing

```bash
# Backend tests
cd backend && npm test

# Python tests
cd ai && pytest

# End-to-end
npm run test:e2e
```

### Manual Testing

```bash
# Health check
curl http://localhost:4004/health

# Lookup invoice
curl http://localhost:4004/api/v1/lookupInvoice/INV-50001

# Create investigation
curl -X POST http://localhost:4004/api/v1/createInvestigation \
  -H "Content-Type: application/json" \
  -d @test-invoice.json
```

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed guidelines.

---

## 📄 License

This project is licensed under the Apache License 2.0 - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **SAP Community** - CAP framework and UI5 libraries
- **Anthropic** - Claude AI for intelligent agents
- **Hugging Face** - Pre-trained transformer models
- **LangChain** - Agent orchestration framework
- **PostgreSQL** - Robust database with vector support

---

## 📞 Support

- 📧 Email: support@finguard.ai
- 💬 Slack: [Join our workspace](https://finguard-community.slack.com)
- 🐛 Issues: [GitHub Issues](https://github.com/your-org/finguard-ai/issues)
- 📖 Docs: [Documentation](https://docs.finguard.ai)

---

<div align="center">

**Made with ❤️ by the FinGuard AI Team**

[⬆ Back to Top](#️-finguard-ai)

</div>
