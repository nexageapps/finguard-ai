# FinGuard AI - Project Structure

> **Clean, organized, production-ready structure**

## 📁 Root Directory Structure

```
finguard-ai/
├── 📄 Configuration Files
│   ├── .env                    # Environment variables (DO NOT COMMIT)
│   ├── .env.example            # Template for environment setup
│   ├── .dockerignore           # Docker build exclusions
│   ├── .gitignore              # Git exclusions
│   ├── docker-compose.yml      # Multi-service orchestration
│   ├── Dockerfile              # Container build configuration
│   ├── Makefile                # Build automation
│   ├── manifest.yml            # Cloud Foundry deployment
│   └── pyproject.toml          # Python dependencies
│
├── 🔙 Backend
│   ├── backend/                # Node.js Express + SAP CAP
│   │   ├── server.js           # Main application server
│   │   ├── package.json        # Node.js dependencies
│   │   ├── api/                # REST API routes
│   │   ├── core/               # Core services (config, database)
│   │   ├── db/                 # Database schema & data
│   │   ├── lib/                # Helper libraries (HF, embeddings)
│   │   └── srv/                # CAP services (AI service)
│   │
│   └── ai/                     # Python AI/ML services
│       ├── agents/             # LangGraph AI agents
│       │   ├── orchestrator/   # Main orchestration graph
│       │   ├── document/       # Document analysis
│       │   ├── vendor/         # Vendor risk assessment
│       │   ├── detect/         # Fraud detection
│       │   ├── intel/          # Intelligence gathering
│       │   ├── risk/           # Risk scoring
│       │   └── audit/          # Audit trail generation
│       ├── chains/             # LangChain workflows
│       ├── prompts/            # AI prompts & templates
│       └── tools/              # Custom AI tools
│
├── 🎨 Frontend
│   └── frontend/               # SAP UI5 / Fiori application
│       ├── webapp/             # Main web application
│       │   ├── view/           # XML views
│       │   │   ├── Dashboard.view.xml
│       │   │   ├── CaseDetail.view.xml
│       │   │   └── Settings.view.xml
│       │   ├── controller/     # JavaScript controllers
│       │   ├── model/          # Data models
│       │   ├── css/            # Stylesheets
│       │   ├── Component.js    # UI5 component
│       │   └── manifest.json   # App descriptor
│       ├── package.json        # Frontend dependencies
│       └── ui5.yaml            # UI5 tooling config
│
├── 📚 Documentation
│   ├── README.md               # Main project documentation
│   └── docs/
│       ├── guides/             # How-to guides
│       │   ├── CAP_AI_QUICKSTART.md
│       │   ├── CONTRIBUTING.md
│       │   └── SECURITY.md
│       ├── deployment/         # Deployment guides
│       │   ├── DEPLOY_TO_HF_SPACE.md
│       │   └── HUGGINGFACE_DEPLOYMENT.md
│       ├── ARCHITECTURE.md     # System architecture
│       ├── CAP_NATIVE_AI.md    # CAP AI integration
│       ├── DEPLOYMENT.md       # Deployment options
│       ├── FRONTEND.md         # Frontend documentation
│       ├── SAP_INTEGRATION.md  # SAP system integration
│       └── TECHNICAL_SPEC.md   # Technical specifications
│
├── 🛠 Scripts
│   └── scripts/
│       ├── start-finguard.sh   # Start all services
│       ├── stop-finguard.sh    # Stop all services
│       ├── deploy/             # Deployment scripts
│       │   ├── deploy-hf.sh
│       │   └── deploy-hf-quick.sh
│       └── test/               # Test scripts
│           ├── test-full-flow.sh
│           ├── test-explainability.sh
│           └── test-ui.sh
│
├── 🏗 Infrastructure
│   ├── infra/                  # Infrastructure as Code
│   ├── middleware/             # Custom middleware
│   └── shared/                 # Shared utilities
│
├── 🗃 Archive
│   └── archive/                # Old/deprecated files
│       ├── .kiro/              # Kiro IDE settings
│       └── .cursor/            # Cursor IDE settings
│
├── 🧪 Tests
│   └── tests/                  # Test suites
│
└── 🚀 CI/CD
    └── .github/
        └── workflows/
            ├── ci.yml          # Continuous integration
            ├── deploy-cf.yml   # Cloud Foundry deployment
            └── deploy-huggingface.yml  # HF Spaces deployment
```

## 🎯 Key Features

### 1. **Backend Services** (Port 4004)
- **Express.js + SAP CAP**: OData V4 services
- **PostgreSQL + pgvector**: Vector database for embeddings
- **FastAPI + LangGraph**: AI agent orchestration (Port 8000)

### 2. **Frontend** (Port 4004)
- **SAP UI5 / Fiori**: Modern enterprise UI
- **Dashboard**: Case overview, risk metrics, charts
- **Case Detail**: Comprehensive explainability with 6 sections
- **Settings**: Model configuration, system health

### 3. **AI & Explainability**
- **Classification**: FinBERT (financial fraud detection)
- **Embeddings**: BGE-small (semantic search)
- **Explainability**: Nemotron 70B (risk analysis)
- **Fallback**: Rule-based deterministic scoring

### 4. **Deployment Options**
- **Local**: Docker Compose (3 services)
- **Hugging Face Spaces**: Public demo showcase
- **Cloud Foundry**: SAP BTP deployment
- **GitHub Actions**: Automated CI/CD

## 🚀 Quick Start

### Start the Application
```bash
# Start all services (PostgreSQL, FastAPI, Node.js)
./scripts/start-finguard.sh

# Access the application
open http://localhost:4004
```

### Stop the Application
```bash
./scripts/stop-finguard.sh
```

### Run Tests
```bash
# Full system test
./scripts/test/test-full-flow.sh

# Explainability test
./scripts/test/test-explainability.sh

# UI test
./scripts/test/test-ui.sh
```

## 📊 Service Ports

| Service | Port | Description |
|---------|------|-------------|
| **Frontend UI** | 4004 | SAP UI5 Dashboard |
| **Backend API** | 4004 | Express + CAP OData |
| **AI Engine** | 8000 | FastAPI + LangGraph |
| **PostgreSQL** | 5432 | Database + pgvector |

## 🔐 Environment Variables

See `.env.example` for complete configuration options:
- `ANTHROPIC_API_KEY`: Claude API (optional)
- `HUGGINGFACE_API_KEY`: HF models (optional)
- `POSTGRES_*`: Database connection
- `HF_TOKEN`: Hugging Face deployment token

## 📦 Technology Stack

### Backend
- **Node.js**: Express.js, SAP CAP
- **Python**: FastAPI, LangGraph, LangChain
- **Database**: PostgreSQL 16 + pgvector

### Frontend
- **SAP UI5**: Modern Fiori design
- **OpenUI5**: UI framework
- **JavaScript**: ES6+

### AI/ML
- **Models**: FinBERT, Nemotron, BGE, MiniLM
- **Framework**: LangGraph, LangChain
- **Providers**: Hugging Face (free), Anthropic (optional)

## 📝 Notes

- All sensitive files are gitignored (`.env`, `.kiro/`, `.cursor/`)
- Scripts are executable (`chmod +x`)
- Documentation is organized by topic
- Tests verify full end-to-end functionality
- Clean, production-ready structure

## 🤝 Contributing

See [docs/guides/CONTRIBUTING.md](docs/guides/CONTRIBUTING.md) for contribution guidelines.

## 📄 License

See [LICENSE](LICENSE) for license information.

---

**FinGuard AI** - SAP fraud investigation platform with explainable AI
