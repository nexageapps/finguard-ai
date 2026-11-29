#!/bin/bash

##############################################################################
# FinGuard AI - Quick Hugging Face Deployment
# 
# Simplified deployment script for quick pushes
##############################################################################

set -e

# Configuration
HF_SPACE_REPO="${HF_SPACE_REPO:-your-username/finguard-ai}"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${YELLOW}🚀 Quick Deploy to Hugging Face Space${NC}"
echo ""

# Check HF_TOKEN
if [ -z "$HF_TOKEN" ]; then
    echo -e "${RED}❌ Please set HF_TOKEN environment variable${NC}"
    echo "export HF_TOKEN=your_token"
    exit 1
fi

# Check HF_SPACE_REPO
if [ "$HF_SPACE_REPO" = "your-username/finguard-ai" ]; then
    echo -e "${RED}❌ Please set HF_SPACE_REPO environment variable${NC}"
    echo "export HF_SPACE_REPO=your-username/your-space-name"
    exit 1
fi

echo "Target: $HF_SPACE_REPO"
echo ""

# Create README with metadata if not exists
if [ ! -f "README.md" ]; then
    echo -e "${YELLOW}Creating README.md with Space metadata...${NC}"
    cat > README.md << EOF
---
title: FinGuard AI
emoji: 🛡️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
---
# FinGuard AI - Demo Space
See full documentation in the repository.
EOF
fi

# Login
echo -e "${YELLOW}Logging in to Hugging Face...${NC}"
echo "$HF_TOKEN" | huggingface-cli login --token "$HF_TOKEN"

# Initialize git if needed
if [ ! -d ".git" ]; then
    git init
    git branch -M main
fi

# Add space remote
git remote remove space 2>/dev/null || true
git remote add space "https://huggingface.co/spaces/$HF_SPACE_REPO"

# Commit and push
echo -e "${YELLOW}Pushing to Space...${NC}"
git add .
git commit -m "Update: $(date '+%Y-%m-%d %H:%M:%S')" || echo "No changes"
git push space main --force

echo ""
echo -e "${GREEN}✅ Deployed to: https://huggingface.co/spaces/$HF_SPACE_REPO${NC}"
echo -e "${GREEN}✅ App URL: https://$HF_SPACE_REPO.hf.space${NC}"
