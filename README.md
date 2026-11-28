<div align="center">

<img src="assets/finguard-logo.png" width="120" height="120" alt="FinGuard AI Logo" />

# FinGuard AI

**AI-Powered Fraud Investigation Platform for SAP Enterprises**

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![SAP CAP](https://img.shields.io/badge/SAP-CAP_8.5-0FAAFF?logo=sap)](backend/package.json)
[![OpenUI5](https://img.shields.io/badge/OpenUI5-1.120-FF9900?logo=sap)](frontend/webapp/manifest.json)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+pgvector-316192?logo=postgresql)](docker-compose.yml)

[Quick Start](#-quick-start) • [Architecture](#-architecture) • [Features](#-features) • [Documentation](#-documentation)

</div>

---

## Overview

FinGuard AI is an enterprise-grade fraud investigation platform that combines **SAP CAP Native AI**, **SAP UI5 Fiori**, and **LangGraph multi-agent orchestration** to detect invoice fraud, verify suppliers, and provide explainable risk assessments.

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph "Frontend Layer"
        UI["SAP UI5 Fiori<br/>(Dashboard, Case Detail, Settings)"]
    end
    
    subgraph "SAP CAP Backend (Port 4004)"
        CAP["Express + CAP Services"]
        FING["FinGuard Service<br/>(Cases, Assessments, Vendors)"]
        AI_SVC["🤖 AI Service<br/>(Embeddings, Chat, Risk Assessment)"]
    end
    
    subgraph "CAP Native AI"
        EMB["Vector Embeddings<br/>(1536-dim)"]
        CHAT["LLM Chat<br/>(GPT-4 / Claude)"]
        VSEARCH["Semantic Search"]
    end
    
    subgraph "Python AI Layer (Port 8000)"
        API["FastAPI + LangGraph<br/>(Multi-Agent Orchestration)"]
    end
    
    DB[("PostgreSQL 16<br/>+ pgvector")]
    SAP["SAP S/4HANA<br/>(Optional)"]
    
    UI --> CAP
    CAP --> FING
    CAP --> AI_SVC
    AI_SVC --> EMB
    AI_SVC --> CHAT
    AI_SVC --> VSEARCH
    CAP --> API
    FING --> DB
    AI_SVC --> DB
    API --> DB
    API --> SAP
    
    style AI_SVC fill:#0FAAFF,color:#fff
    style EMB fill:#00A4EF
    style CHAT fill:#00A4EF
```

### Component Responsibilities

| Layer | Technology | Responsibility |
|-------|-----------|----------------|
| **Frontend** | SAP UI5 / Fiori | Dashboard, Case Detail with explainability, Settings |
| **CAP Backend** | Node.js, SAP CAP 8.5 | OData services, AI orchestration, business logic |
| **AI Services** | CAP AI Core, Azure OpenAI | Embeddings, LLM chat, semantic search |
| **Python AI** | FastAPI, LangGraph | Multi-agent fraud detection (Document → Vendor → Detect → Intel → Risk) |
| **Database** | PostgreSQL 16 + pgvector | Cases, signals, vendors, audit trail, vector search |
| **SAP Integration** | OData Client | Read-only access to S/4HANA (Suppliers, Invoices, POs) |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+** and **Python 3.12+**
- **Docker** and **Docker Compose**
- **Git**

### Installation & Setup

```bash
# 1. Clone repository
git clone https://github.com/your-org/finguard-ai.git
cd finguard-ai

# 2. Start PostgreSQL database
docker compose up -d db

# 3. Install backend dependencies
cd backend
npm install

# 4. Deploy database schema and sample data
node deploy-postgres.js

# 5. Start CAP backend
npm start
```

### Access the Application

Open your browser and navigate to:

- **Dashboard**: http://localhost:4004
- **API Documentation**: http://localhost:4004/api/v1/$metadata
- **Health Check**: http://localhost:4004/health

### Test with Sample Data

The application includes 5 synthetic invoices for testing:

| Invoice ID | Supplier | Risk Level | Flags |
|-----------|----------|------------|-------|
| **INV-50001** | Acme Industrial | Medium | PO mismatch |
| **INV-50002** | Global Tech | High | Bank account change |
| **INV-50003** | Continental Mfg | Medium | Duplicate reference |
| **INV-50004** | Eastern Europe | **Very High** | Multiple signals |
| **INV-50005** | Pacific Office | Low | Clean invoice |

**To test:**
1. Click "New Investigation"
2. Enter invoice ID (e.g., `INV-50002`)
3. Click "Fetch Details"
4. Click "Create Investigation"
5. Click "View Details" to see the case
6. Click "Run Assessment" for AI analysis

---

## ✨ Features

### 1. **Modern SAP Fiori UI5 Dashboard**
- KPI tiles showing total cases, open cases, high-risk cases, and average risk score
- Responsive table with case list, risk badges, and action buttons
- Real-time status updates and filtering

### 2. **Detailed Case Analysis with Explainability**
- **Risk Score Breakdown**: Visual indicators showing overall risk (0-100 scale)
- **AI Analysis Summary**: Model used, confidence level, and ML score contribution
- **Detected Signals**: Table of fraud indicators with severity, confidence, and descriptions
- **Reasoning**: Natural language explanation of why the case was flagged
- **Recommendation**: Actionable guidance for investigators

### 3. **Document & Vendor Verification**
- Invoice field extraction and PO reconciliation
- Supplier verification with risk rating
- Bank account change detection (high-priority alert)
- Blacklist checking

### 4. **Fraud Intelligence Matching**
- Semantic search over fraud advisory database (CERT NZ, FBI IC3, Scamwatch AU)
- Similarity scoring to match against known fraud patterns
- Supporting evidence with links to external advisories

### 5. **Audit Trail**
- Complete investigation timeline
- Agent actions (Document, Vendor, Detect, Intel, Risk agents)
- Timestamps and details for compliance

### 6. **CAP Native AI Integration**
- **Development Mode**: Mocked AI services (works offline, no API keys)
- **Production Mode**: Azure OpenAI, SAP AI Core, or custom models
- **Vector Embeddings**: 1536-dimension semantic search
- **LLM Chat Assistant**: Interactive fraud investigation guidance

### 7. **Admin Settings**
- Configure AI models (Classification, Embedding, LLM)
- Adjust risk thresholds and scoring weights
- Monitor service health (CAP, PostgreSQL, FastAPI)
- Hugging Face deployment settings

---

## 📚 Documentation

### Core Documentation
- **[CAP AI Quick Start](CAP_AI_QUICKSTART.md)** - Get started with CAP Native AI in 5 minutes
- **[CAP Native AI Guide](docs/CAP_NATIVE_AI.md)** - Complete technical reference for AI services
- **[Hugging Face Deployment](HUGGINGFACE_DEPLOYMENT.md)** - Deploy demo to HF Spaces

### Additional Resources
- [Architecture Details](docs/ARCHITECTURE.md)
- [Frontend Guide](docs/FRONTEND.md)
- [SAP Integration](docs/SAP_INTEGRATION.md)
- [Technical Specification](docs/TECHNICAL_SPEC.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

---

## 🛠️ Development

### Run in Development Mode

```bash
# Backend with auto-reload
cd backend
npm run watch

# Python AI service (optional)
cd ..
make run  # Starts FastAPI on port 8000
```

### Run Tests

```bash
# Python tests
pytest -v

# Lint code
make lint
```

### Project Structure

```
finguard-ai/
├── frontend/webapp/           # SAP UI5 application (MVP pattern)
│   ├── view/                  # XML views (Dashboard, CaseDetail, Settings)
│   ├── controller/            # Controllers
│   ├── presenter/             # Business logic presenters
│   └── model/                 # Data models
├── backend/
│   ├── srv/                   # CAP service definitions (CDS + JS)
│   │   ├── finguard-service.* # Main business service
│   │   └── ai-service.*       # CAP AI service
│   ├── db/                    # Database schema (CDS) and sample data
│   ├── lib/                   # Mocked AI services for development
│   └── server.js              # Express server
├── ai/agents/                 # LangGraph multi-agent orchestration
├── middleware/                # SAP OData client and repositories
├── shared/                    # Common contracts and services
└── docs/                      # Complete documentation
```

---

## 🚢 Deployment

### Local Docker

```bash
docker build -t finguard-ai .
docker run -p 7860:7860 finguard-ai
```

### Hugging Face Spaces (Demo)

```bash
export HF_TOKEN=your_token
export HF_SPACE_REPO=your-username/finguard-ai
./deploy-hf.sh
```

### SAP BTP Cloud Foundry

```bash
cf push
```

See [HUGGINGFACE_DEPLOYMENT.md](HUGGINGFACE_DEPLOYMENT.md) for detailed deployment instructions.

---

## 🔒 Security

- **Demo Mode**: Synthetic data only, no production credentials
- **SAP Read-Only**: Zero write permissions to ERP systems
- **Audit Logging**: All AI decisions logged for compliance
- **PII Redaction**: Automatic in LLM prompts
- **Destination-Based**: Credentials managed via SAP BTP

See [SECURITY.md](SECURITY.md) for vulnerability reporting.

---

## 📄 License

Apache License 2.0 - see [LICENSE](LICENSE) for details.

---

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

---

<div align="center">

**Built with ❤️ using SAP CAP, OpenUI5, and CAP Native AI**

[Report Bug](https://github.com/your-org/finguard-ai/issues) • [Request Feature](https://github.com/your-org/finguard-ai/issues) • [Documentation](docs/)

</div>
