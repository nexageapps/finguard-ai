# Hugging Face Spaces Deployment Guide

## Overview

Deploy FinGuard AI to Hugging Face Spaces as a public demo with synthetic data. This deployment uses Docker SDK and runs on port 7860.

## 🚀 Quick Deploy (2 Commands)

```bash
# 1. Set your credentials
export HF_TOKEN=hf_xxxxxxxxxxxxx
export HF_SPACE_REPO=your-username/finguard-ai

# 2. Run deployment script
./deploy-hf.sh
```

That's it! Your Space will be live at: `https://huggingface.co/spaces/your-username/finguard-ai`

## 📋 Prerequisites

### 1. Hugging Face Account & Token

1. Create account: https://huggingface.co/join
2. Get token: https://huggingface.co/settings/tokens
3. Create token with **write** access

### 2. Install Hugging Face CLI

```bash
pip install huggingface_hub
```

### 3. Install Git

```bash
# macOS
brew install git

# Ubuntu/Debian
apt-get install git
```

### 4. Optional: Docker (for local testing)

```bash
# macOS
brew install docker

# Ubuntu/Debian
apt-get install docker.io
```

## 🔧 Configuration

### Environment Variables

```bash
# Required
export HF_TOKEN=hf_xxxxxxxxxxxxx          # Your Hugging Face token
export HF_SPACE_REPO=username/space-name  # Your Space repository

# Optional
export GIT_USERNAME="Your Name"           # Git commit author
export GIT_EMAIL="you@example.com"        # Git commit email
export APP_ENV=demo                       # Application environment
```

### Space Settings (Automatic)

The deployment script automatically configures:

```yaml
title: FinGuard AI
emoji: 🛡️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
license: apache-2.0
```

## 🛠️ Deployment Scripts

### Full Deployment Script: `deploy-hf.sh`

**Features:**
- ✅ Pre-flight checks (token, CLI, git)
- ✅ Security scan for production credentials
- ✅ Automatic Space creation/update
- ✅ File preparation and cleanup
- ✅ Optional local Docker build test
- ✅ Git commit and push
- ✅ Detailed progress reporting

**Usage:**
```bash
export HF_TOKEN=your_token
export HF_SPACE_REPO=your-username/finguard-ai
./deploy-hf.sh
```

**What it does:**
1. Validates environment and credentials
2. Scans for accidentally committed secrets
3. Creates or updates Hugging Face Space
4. Prepares deployment files (removes .kiro, .cursor, etc.)
5. Creates demo .env with synthetic data only
6. Optionally tests Docker build locally
7. Commits and pushes to Space repository
8. Provides deployment status and URLs

### Quick Deploy Script: `deploy-hf-quick.sh`

**Features:**
- ⚡ Fast deployment for updates
- 🎯 Minimal checks
- 📦 Direct push

**Usage:**
```bash
export HF_TOKEN=your_token
export HF_SPACE_REPO=your-username/finguard-ai
./deploy-hf-quick.sh
```

## 📁 Files Excluded from Deployment

The deployment script automatically excludes:

```
.git/              # Git history
.kiro/             # Kiro AI IDE files
.cursor/           # Cursor IDE files
node_modules/      # Node.js dependencies (reinstalled)
__pycache__/       # Python cache
.venv/             # Virtual environment
*.pyc              # Compiled Python
.DS_Store          # macOS files
archive/           # Archived files
.env               # Local environment (replaced with demo .env)
*.log              # Log files
*.db               # Local databases
backend/db/data/*.csv  # Sample CSV data (regenerated)
```

## 🔒 Security Checklist

### Before Deploying:

- [ ] Remove all production SAP credentials
- [ ] Remove API keys (Anthropic, OpenAI, etc.)
- [ ] Remove customer/real invoice data
- [ ] Verify .env contains only demo values
- [ ] Check no hardcoded secrets in code
- [ ] Confirm SAP_READ_ONLY=true in config

### Demo Configuration:

The deployment uses safe demo settings:

```bash
# .env (demo)
APP_ENV=demo
DEMO_SHOWCASE_MODE=true
SAP_READ_ONLY=true
LLM_PROVIDER=huggingface
LLM_MODEL=meta-llama/Llama-3.1-8B-Instruct:fastest
# Add HUGGINGFACE_API_KEY as a Space Secret to enable remote narratives.
# Without a key, deterministic explanations remain available.
```

## 🧪 Testing Before Deployment

### 1. Test Locally with Docker

```bash
# Build image
docker build -t finguard-ai-test .

# Run container
docker run -p 7860:7860 finguard-ai-test

# Test in browser
open http://localhost:7860
```

### 2. Test with Docker Compose

```bash
docker-compose up --build
open http://localhost:7860
```

### 3. Run Deployment Script in Test Mode

```bash
# Set test repository
export HF_SPACE_REPO=your-username/finguard-ai-test
export HF_TOKEN=your_token

# Deploy to test Space
./deploy-hf.sh
```

## 📊 Monitoring Deployment

### 1. Check Build Progress

Visit your Space: `https://huggingface.co/spaces/your-username/finguard-ai`

**Build Logs:**
- Click "Build" tab to see Docker build progress
- Initial build takes 5-10 minutes
- Watch for errors in red

### 2. Check Application Status

```bash
# Health endpoint
curl https://your-username-finguard-ai.hf.space/health

# Cases API
curl https://your-username-finguard-ai.hf.space/api/v1/Cases
```

### 3. Common Build Issues

| Issue | Solution |
|-------|----------|
| "Port 7860 not responding" | Check Dockerfile EXPOSE 7860 and CMD |
| "npm install fails" | Verify package.json and Node.js version |
| "Database connection error" | Ensure PostgreSQL starts in docker-compose |
| "Module not found" | Check Python dependencies in pyproject.toml |

## 🎯 Post-Deployment

### 1. Test Core Features

- ✅ Homepage loads at `https://username-finguard-ai.hf.space`
- ✅ Dashboard shows KPI tiles
- ✅ Create new investigation with INV-50001
- ✅ Run assessment and see results
- ✅ View case details
- ✅ Test AI chat assistant

### 2. Update Space Settings

Go to Space Settings and configure:

```
- Description: "AI-powered fraud investigation platform"
- Tags: ai, fraud-detection, sap, demo
- Visibility: Public (or Private for internal demos)
- Readme: Link to GitHub repository
```

### 3. Add Community Features

**README.md additions:**
```markdown
## Try it Out

1. Open the app above
2. Click "New Investigation"
3. Enter invoice ID: INV-50001
4. Click "Fetch Details"
5. Click "Create Investigation"
6. Click "Run Assessment"
7. Chat with AI assistant

## Demo Data

Test invoices: INV-50001 to INV-50005
- INV-50002: High risk (bank change)
- INV-50004: Very high risk (multiple signals)
- INV-50005: Low risk (clean)
```

## 🔄 Updating Your Space

### Quick Update

```bash
# Make changes to your code
git add .
git commit -m "Update: description of changes"

# Push to Space
export HF_TOKEN=your_token
export HF_SPACE_REPO=your-username/finguard-ai
./deploy-hf-quick.sh
```

### Full Redeployment

```bash
./deploy-hf.sh
```

## 💰 Costs & Limits

### Hugging Face Spaces - Free Tier

- **CPU**: 2 vCPUs, 16GB RAM (free)
- **GPU**: Not needed for this demo
- **Storage**: 50GB (sufficient)
- **Bandwidth**: Generous free allowance

### Database and persistence status

The current app does **not** persist case or showcase records to a database. Those routes use in-memory stores, so data is cleared when the Space process restarts. PostgreSQL/pgvector schemas and a connection-pool lifecycle are included in the repository, but no case repository connects these routes to PostgreSQL. A Hugging Face Space does not automatically provide a database. For durable data, provision a managed PostgreSQL service, store its URL as a Space Secret, and implement and validate the repository integration. Space persistent storage only preserves files; it does not turn the current in-memory case store into a database.

## 🆘 Troubleshooting

### "HF_TOKEN not set"

```bash
# Get token from: https://huggingface.co/settings/tokens
export HF_TOKEN=hf_xxxxxxxxxxxxx
```

### "Space already exists"

```bash
# The script will update existing Space
# Or use a different name:
export HF_SPACE_REPO=your-username/finguard-ai-v2
```

### "Security warnings about credentials"

```bash
# Remove .env and check for hardcoded secrets
rm .env
git grep -i "sk-ant-" # Check for API keys
git grep -i "SAP_CLIENT_SECRET"
```

### "Docker build fails on Space"

Check Dockerfile:
- Node.js version 18 installed
- Python 3.12 available
- All dependencies in package.json and pyproject.toml
- Correct EXPOSE port (7860)
- Valid CMD or ENTRYPOINT

### "App not starting"

Check logs in Space "Logs" tab:
- PostgreSQL connection errors
- Port binding issues
- Missing environment variables
- Module import errors

## 📚 Resources

- **Hugging Face Spaces Docs**: https://huggingface.co/docs/hub/spaces
- **Docker Spaces Guide**: https://huggingface.co/docs/hub/spaces-sdks-docker
- **Spaces GPU Guide**: https://huggingface.co/docs/hub/spaces-gpus
- **Community Forum**: https://discuss.huggingface.co/

## 🎉 Success Checklist

After deployment, verify:

- [ ] Space builds successfully (no red errors)
- [ ] App accessible at Space URL
- [ ] Homepage loads with Fiori UI
- [ ] Can create new investigation
- [ ] Can run AI assessment
- [ ] AI chat responds to questions
- [ ] No production credentials visible
- [ ] Demo disclaimer shown
- [ ] GitHub link in README

## 💡 Pro Tips

1. **Use Test Space First**: Deploy to username/finguard-ai-test before production
2. **Monitor Build Time**: Initial build ~5-10min, rebuilds ~2-3min
3. **Cache Dependencies**: Space caches Docker layers for faster rebuilds
4. **Community Tab**: Enable discussions for user feedback
5. **Analytics**: Check Space analytics for usage metrics
6. **Duplicate Space**: Users can click "Duplicate Space" to run their own

## 🔗 Example Spaces

Inspiration from similar projects:
- https://huggingface.co/spaces/gradio/fraud-detection-demo
- https://huggingface.co/spaces/sap-samples/cap-llm-demo

## 📝 License & Attribution

Remember to:
- Keep Apache 2.0 license in Space
- Credit dependencies (SAP CAP, OpenUI5, etc.)
- Add link to GitHub repository
- Include demo data disclaimer

---

**Ready to deploy?** Run `./deploy-hf.sh` and your Space will be live in minutes! 🚀
