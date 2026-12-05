#!/bin/bash

##############################################################################
# FinGuard AI - Hugging Face Spaces Deployment Script
# 
# This script deploys FinGuard AI to Hugging Face Spaces as a Docker Space
# 
# Prerequisites:
#   - Hugging Face account and CLI installed: pip install huggingface_hub
#   - Docker installed and running
#   - Git configured with your credentials
#   - HF_TOKEN environment variable set
#
# Usage:
#   export HF_TOKEN=your_huggingface_token
#   export HF_SPACE_REPO=your-username/finguard-ai
#   ./deploy-hf.sh
##############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
HF_SPACE_REPO="${HF_SPACE_REPO:-your-username/finguard-ai}"
HF_SPACE_SDK="docker"
HF_SPACE_PORT="7860"
APP_ENV="${APP_ENV:-demo}"

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║      FinGuard AI - Hugging Face Spaces Deployment         ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

##############################################################################
# Step 1: Pre-flight Checks
##############################################################################
echo -e "${YELLOW}[1/8] Running pre-flight checks...${NC}"

# Check HF_TOKEN
if [ -z "$HF_TOKEN" ]; then
    echo -e "${RED}❌ Error: HF_TOKEN environment variable not set${NC}"
    echo "Please set your Hugging Face token:"
    echo "  export HF_TOKEN=your_token_here"
    echo ""
    echo "Get your token at: https://huggingface.co/settings/tokens"
    exit 1
fi

# Check if huggingface-cli is installed
if ! command -v huggingface-cli &> /dev/null; then
    echo -e "${RED}❌ Error: huggingface-cli not found${NC}"
    echo "Please install: pip install huggingface_hub"
    exit 1
fi

# Check if git is installed
if ! command -v git &> /dev/null; then
    echo -e "${RED}❌ Error: git not found${NC}"
    echo "Please install git"
    exit 1
fi

# Check if Docker is running (optional for Space deployment)
if command -v docker &> /dev/null; then
    if docker info &> /dev/null; then
        echo -e "${GREEN}✓ Docker is running (local testing available)${NC}"
        DOCKER_AVAILABLE=true
    else
        echo -e "${YELLOW}⚠ Docker not running (Space will build remotely)${NC}"
        DOCKER_AVAILABLE=false
    fi
else
    echo -e "${YELLOW}⚠ Docker not installed (Space will build remotely)${NC}"
    DOCKER_AVAILABLE=false
fi

# Validate HF_SPACE_REPO format
if [[ ! "$HF_SPACE_REPO" =~ ^[a-zA-Z0-9_-]+/[a-zA-Z0-9_-]+$ ]]; then
    echo -e "${RED}❌ Error: Invalid HF_SPACE_REPO format${NC}"
    echo "Format should be: username/space-name"
    echo "Current value: $HF_SPACE_REPO"
    exit 1
fi

echo -e "${GREEN}✓ Pre-flight checks passed${NC}"
echo ""

##############################################################################
# Step 2: Security Check - Ensure No Production Credentials
##############################################################################
echo -e "${YELLOW}[2/8] Security check - scanning for production credentials...${NC}"

SECURITY_ISSUES=0

# Check .env file
if [ -f ".env" ]; then
    if grep -q "SAP_BASE_URL" .env 2>/dev/null || \
       grep -q "SAP_CLIENT_SECRET" .env 2>/dev/null || \
       grep -q "ANTHROPIC_API_KEY.*sk-ant" .env 2>/dev/null; then
        echo -e "${RED}❌ WARNING: Production credentials detected in .env${NC}"
        echo "   Remove SAP and API credentials before deploying to public Space"
        SECURITY_ISSUES=$((SECURITY_ISSUES + 1))
    fi
fi

# Check for hardcoded secrets in code
if grep -r "sk-ant-" --include="*.py" --include="*.js" . 2>/dev/null | grep -v ".git" | grep -v "node_modules" | grep -v "archive"; then
    echo -e "${RED}❌ WARNING: API keys found in source code${NC}"
    SECURITY_ISSUES=$((SECURITY_ISSUES + 1))
fi

if [ $SECURITY_ISSUES -gt 0 ]; then
    echo -e "${RED}Security issues found: $SECURITY_ISSUES${NC}"
    read -p "Continue anyway? (yes/no): " CONTINUE
    if [ "$CONTINUE" != "yes" ]; then
        echo "Deployment cancelled"
        exit 1
    fi
else
    echo -e "${GREEN}✓ No production credentials detected${NC}"
fi
echo ""

##############################################################################
# Step 3: Create/Update Space on Hugging Face
##############################################################################
echo -e "${YELLOW}[3/8] Creating or updating Hugging Face Space...${NC}"

# Login to Hugging Face
echo "$HF_TOKEN" | huggingface-cli login --token "$HF_TOKEN" --add-to-git-credential

# Check if Space exists
SPACE_URL="https://huggingface.co/spaces/$HF_SPACE_REPO"
if huggingface-cli repo info --repo-type space "$HF_SPACE_REPO" &>/dev/null; then
    echo -e "${GREEN}✓ Space exists: $SPACE_URL${NC}"
    SPACE_EXISTS=true
else
    echo -e "${BLUE}Creating new Space: $HF_SPACE_REPO${NC}"
    huggingface-cli repo create --type space --space_sdk docker "$HF_SPACE_REPO"
    SPACE_EXISTS=false
    echo -e "${GREEN}✓ Space created: $SPACE_URL${NC}"
fi
echo ""

##############################################################################
# Step 4: Prepare Deployment Files
##############################################################################
echo -e "${YELLOW}[4/8] Preparing deployment files...${NC}"

# Create temporary deployment directory
DEPLOY_DIR=$(mktemp -d)
echo "Deployment directory: $DEPLOY_DIR"

# Copy project files (excluding unnecessary files)
rsync -av --progress \
    --exclude='.git' \
    --exclude='.kiro' \
    --exclude='.cursor' \
    --exclude='node_modules' \
    --exclude='__pycache__' \
    --exclude='.venv' \
    --exclude='*.pyc' \
    --exclude='.DS_Store' \
    --exclude='archive' \
    --exclude='.env' \
    --exclude='*.log' \
    --exclude='*.db' \
    --exclude='backend/db/data/*.csv' \
    ./ "$DEPLOY_DIR/"

# Create README.md for the Space if it doesn't exist
if [ ! -f "$DEPLOY_DIR/README.md" ]; then
    cat > "$DEPLOY_DIR/README.md" << 'EOF'
---
title: FinGuard AI
emoji: 🛡️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
license: apache-2.0
---

# FinGuard AI - Fraud Investigation Platform

**Demo Deployment** - This Space uses synthetic data only. No real SAP credentials or customer data.

## Features

- 🤖 AI-powered fraud detection using CAP Native AI
- 📊 SAP UI5 Fiori dashboard
- 🔍 Semantic fraud pattern search
- 💬 Interactive investigation assistant
- 📈 Real-time risk scoring

## Usage

1. Click the app URL above to access the dashboard
2. Test with synthetic invoices: INV-50001 to INV-50005
3. Create new investigations and run AI assessments
4. Chat with the AI assistant for guidance

## Technology Stack

- **Backend**: SAP CAP (Node.js), Python FastAPI, LangGraph
- **Frontend**: SAP UI5 / OpenUI5 (Fiori)
- **Database**: PostgreSQL 16 + pgvector
- **AI**: CAP Native AI with mocked services (dev mode)

## Security

⚠️ **Demo Mode Only**: This deployment contains NO production credentials or real customer data.

## Source Code

GitHub: [FinGuard AI Repository](https://github.com/your-org/finguard-ai)

## License

Apache 2.0
EOF
fi

# Create .env.demo for Hugging Face (no secrets)
cat > "$DEPLOY_DIR/.env" << EOF
# FinGuard AI - Hugging Face Demo Configuration
# NO PRODUCTION CREDENTIALS - Synthetic data only

APP_NAME=FinGuard AI
APP_ENV=demo
LOG_LEVEL=INFO
API_HOST=0.0.0.0
API_PORT=7860

# Database (Docker internal)
DATABASE_URL=postgresql://finguard:finguard_local_only@db:5432/finguard
POSTGRES_HOST=db
POSTGRES_PORT=5432
POSTGRES_DB=finguard
POSTGRES_USER=finguard
POSTGRES_PASSWORD=finguard_local_only

# AI Configuration (set HUGGINGFACE_API_KEY as a Space Secret for remote narrative generation)
LLM_PROVIDER=huggingface
LLM_MODEL=meta-llama/Llama-3.1-8B-Instruct:fastest
HF_CLASSIFICATION_MODEL=ProsusAI/finbert
HF_EMBEDDING_MODEL=BAAI/bge-small-en-v1.5

# Node.js Backend
NODE_ENV=development
PORT=7860

# Demo Mode Flag
DEMO_SHOWCASE_MODE=true
SAP_READ_ONLY=true
EOF

# Update Dockerfile for Hugging Face (port 7860)
cat > "$DEPLOY_DIR/Dockerfile" << 'EOF'
FROM python:3.12-slim

# Install Node.js 18
RUN apt-get update && apt-get install -y \
    curl \
    gnupg \
    && curl -fsSL https://deb.nodesource.com/setup_18.x | bash - \
    && apt-get install -y nodejs \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy project files
COPY . .

# Install Python dependencies
RUN pip install --no-cache-dir -e ".[dev,agents,db]"

# Install Node.js dependencies for backend
WORKDIR /app/backend
RUN npm install --production

# Back to app root
WORKDIR /app

# Expose Hugging Face Space port
EXPOSE 7860

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:7860/health || exit 1

# Start script that runs both backends
CMD ["sh", "-c", "cd /app/backend && node server.js"]
EOF

# Create start script for the Space
cat > "$DEPLOY_DIR/start-space.sh" << 'EOF'
#!/bin/bash

echo "🚀 Starting FinGuard AI on Hugging Face Space..."
echo ""

# Start PostgreSQL in background (if docker-compose available)
if [ -f "docker-compose.yml" ]; then
    echo "Starting PostgreSQL..."
    docker-compose up -d db
    sleep 5
fi

# Deploy database schema
echo "Deploying database schema..."
cd /app/backend
node deploy-postgres.js || echo "Warning: DB deploy failed (may already exist)"

# Start Node.js backend on port 7860
echo "Starting CAP backend on port 7860..."
PORT=7860 node server.js

EOF
chmod +x "$DEPLOY_DIR/start-space.sh"

echo -e "${GREEN}✓ Deployment files prepared${NC}"
echo ""

##############################################################################
# Step 5: Optional - Test Docker Build Locally
##############################################################################
if [ "$DOCKER_AVAILABLE" = true ]; then
    echo -e "${YELLOW}[5/8] Testing Docker build locally (optional)...${NC}"
    read -p "Build and test locally? (yes/no): " TEST_LOCAL
    
    if [ "$TEST_LOCAL" = "yes" ]; then
        echo "Building Docker image..."
        cd "$DEPLOY_DIR"
        docker build -t finguard-ai-test . || {
            echo -e "${RED}❌ Docker build failed${NC}"
            exit 1
        }
        
        echo -e "${GREEN}✓ Docker build successful${NC}"
        echo ""
        echo "To test locally:"
        echo "  docker run -p 7860:7860 finguard-ai-test"
        echo ""
    fi
else
    echo -e "${YELLOW}[5/8] Skipping local Docker test (Docker not available)${NC}"
fi
echo ""

##############################################################################
# Step 6: Clone/Initialize Git Repository
##############################################################################
echo -e "${YELLOW}[6/8] Initializing Git repository for Space...${NC}"

cd "$DEPLOY_DIR"

# Initialize git if not already
if [ ! -d ".git" ]; then
    git init
    git config user.name "${GIT_USERNAME:-FinGuard AI Bot}"
    git config user.email "${GIT_EMAIL:-bot@finguard.ai}"
fi

# Add Hugging Face remote
git remote remove space 2>/dev/null || true
git remote add space "https://huggingface.co/spaces/$HF_SPACE_REPO"

echo -e "${GREEN}✓ Git repository initialized${NC}"
echo ""

##############################################################################
# Step 7: Commit and Push to Hugging Face
##############################################################################
echo -e "${YELLOW}[7/8] Committing and pushing to Hugging Face Space...${NC}"

# Stage all files
git add -A

# Commit
COMMIT_MSG="Deploy FinGuard AI - $(date '+%Y-%m-%d %H:%M:%S')"
git commit -m "$COMMIT_MSG" || {
    echo -e "${YELLOW}⚠ No changes to commit${NC}"
}

# Push to Space
echo "Pushing to Hugging Face Space..."
git push space main --force || git push space master --force || {
    echo -e "${RED}❌ Failed to push to Hugging Face${NC}"
    echo "Trying with renamed branch..."
    git branch -M main
    git push space main --force
}

echo -e "${GREEN}✓ Pushed to Hugging Face Space${NC}"
echo ""

##############################################################################
# Step 8: Deployment Complete
##############################################################################
echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║            🎉 Deployment Successful! 🎉                    ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Space URL:${NC} $SPACE_URL"
echo -e "${BLUE}App URL:${NC} https://$HF_SPACE_REPO.hf.space"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "1. Visit $SPACE_URL to monitor build progress"
echo "2. Wait 5-10 minutes for Docker build to complete"
echo "3. Access the app at: https://$HF_SPACE_REPO.hf.space"
echo "4. Test with synthetic invoices: INV-50001 to INV-50005"
echo ""
echo -e "${YELLOW}Note:${NC} The Space is running in DEMO mode with:"
echo "  • Synthetic data only (no real customer data)"
echo "  • Mocked AI services (no API keys required)"
echo "  • PostgreSQL in-memory database"
echo ""
echo -e "${BLUE}Deployment directory:${NC} $DEPLOY_DIR"
echo "(You can safely delete this after verification)"
echo ""
echo -e "${GREEN}✨ Happy fraud detecting! ✨${NC}"
