# Deploy to Hugging Face Spaces

## 🎯 Overview

This guide will help you deploy FinGuard AI as a **public demo** on Hugging Face Spaces.

**⚠️ IMPORTANT:** 
- This is for PUBLIC demonstration only
- Use SYNTHETIC data only
- Do NOT include real SAP credentials
- Do NOT include customer data

---

## 📋 Prerequisites

1. Hugging Face account (free): https://huggingface.co/join
2. GitHub repository with this code
3. Hugging Face write token

---

## 🚀 Deployment Options

### Option A: GitHub Actions (Recommended)

#### Step 1: Create Hugging Face Space

1. Go to https://huggingface.co/new-space
2. Fill in:
   ```
   Owner: [your-username]
   Space name: finguard-ai
   License: Apache 2.0
   SDK: Docker
   Hardware: CPU Basic (free)
   Visibility: Public
   ```
3. Click **Create Space**
4. Leave the Space empty for now (we'll deploy via GitHub)

#### Step 2: Get Hugging Face Token

1. Go to https://huggingface.co/settings/tokens
2. Click **New token**
3. Settings:
   ```
   Name: finguard-deploy
   Type: Write
   ```
4. Click **Generate**
5. **Copy the token** (you won't see it again)

#### Step 3: Configure GitHub Secrets

1. Go to your GitHub repo:
   ```
   https://github.com/YOUR_USERNAME/finguard-ai/settings/secrets/actions
   ```

2. Add a **Secret**:
   - Click "New repository secret"
   - Name: `HF_TOKEN`
   - Value: [paste your Hugging Face token]
   - Click "Add secret"

3. Add a **Variable**:
   - Click "Variables" tab
   - Click "New repository variable"
   - Name: `HF_SPACE_REPO`
   - Value: `your-hf-username/finguard-ai`
   - Click "Add variable"

#### Step 4: Deploy

1. Go to GitHub Actions:
   ```
   https://github.com/YOUR_USERNAME/finguard-ai/actions
   ```

2. Select **"Deploy to Hugging Face Space (Demo Only)"**

3. Click **"Run workflow"** dropdown

4. Click green **"Run workflow"** button

5. Wait 2-3 minutes for deployment

6. Your Space will be live at:
   ```
   https://huggingface.co/spaces/your-username/finguard-ai
   ```

---

### Option B: Manual Deploy from CLI

#### Step 1: Install Hugging Face CLI

```bash
pip install --upgrade huggingface_hub
```

#### Step 2: Login

```bash
huggingface-cli login
# Paste your HF token when prompted
```

#### Step 3: Create Space (if not exists)

```bash
# Replace with your username
export HF_SPACE_REPO="your-username/finguard-ai"

huggingface-cli repo create $HF_SPACE_REPO --type space --space-sdk docker
```

#### Step 4: Deploy

```bash
# Set environment variables
export HF_TOKEN="your_token_here"
export HF_SPACE_REPO="your-username/finguard-ai"

# Run deployment script
./deploy-hf.sh
```

Or manually:

```bash
huggingface-cli upload $HF_SPACE_REPO . \
    --repo-type space \
    --exclude ".git/*" ".venv/*" "tests/*"
```

---

## 🔧 Configuration

### Space Secrets (Optional)

Add secrets in Hugging Face Space settings for API keys:

1. Go to your Space settings:
   ```
   https://huggingface.co/spaces/your-username/finguard-ai/settings
   ```

2. Add secrets:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   APP_ENV=demo
   LOG_LEVEL=INFO
   ```

3. Restart the Space

---

## 🧪 Testing Your Deployment

1. Wait for Space to build (~2-3 minutes)
2. Visit: `https://huggingface.co/spaces/your-username/finguard-ai`
3. Test health endpoint:
   ```
   https://your-username-finguard-ai.hf.space/health
   ```
4. Expected response:
   ```json
   {"status": "ok", "service": "finguard-api"}
   ```

---

## 📊 Space Configuration

Your Space uses these settings from `README.md` header:

```yaml
title: FinGuard AI
emoji: 🛡️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
```

The Docker container:
- Runs on port 7860
- Uses Python 3.12
- Includes FastAPI backend
- No persistent storage

---

## 🐛 Troubleshooting

### Space fails to build

**Check logs:**
1. Go to your Space
2. Click "Logs" tab
3. Look for errors in build logs

**Common issues:**

1. **Missing dependencies:**
   - Solution: Check `pyproject.toml` has all dependencies
   - Verify: `pip install -e ".[agents,db]"` works locally

2. **Port mismatch:**
   - Dockerfile must expose port 7860
   - App must listen on `0.0.0.0:7860`

3. **Build timeout:**
   - Solution: Upgrade to paid hardware tier
   - Or reduce dependencies

### Space runs but shows error

1. **Check Space logs** (live tail)
2. **Test locally with Docker:**
   ```bash
   docker build -t finguard-test .
   docker run -p 7860:7860 finguard-test
   ```
3. **Check environment variables** in Space settings

### Cannot access API endpoints

1. Verify app is listening on `0.0.0.0:7860`
2. Check CORS settings in `backend/main.py`
3. Ensure `/health` endpoint works first

---

## 🔄 Update Deployment

### Via GitHub Actions

1. Push changes to GitHub
2. Run workflow again from Actions tab

### Via CLI

```bash
./deploy-hf.sh
```

---

## 🗑️ Delete Space

1. Go to Space settings
2. Click "Delete this Space"
3. Confirm deletion

---

## 📈 Monitoring

### View Logs

```bash
# Real-time logs via CLI
huggingface-cli logs your-username/finguard-ai --repo-type space
```

Or in browser:
```
https://huggingface.co/spaces/your-username/finguard-ai/logs
```

### Check Status

```bash
curl https://your-username-finguard-ai.hf.space/health
```

---

## 💰 Costs

- **CPU Basic:** Free (always on)
- **CPU Upgrade:** $0.03/hour
- **GPU T4:** $0.60/hour
- **GPU A10:** $3.15/hour

For demo purposes, **CPU Basic is sufficient**.

---

## 🔒 Security Reminders

✅ **DO:**
- Use synthetic data only
- Set APP_ENV=demo
- Use demo API keys (rate-limited)
- Monitor Space logs

❌ **DON'T:**
- Include real SAP credentials
- Include customer data
- Include production API keys
- Use for actual fraud investigation

---

## 📚 Additional Resources

- Hugging Face Spaces Docs: https://huggingface.co/docs/hub/spaces
- Docker Spaces Guide: https://huggingface.co/docs/hub/spaces-sdks-docker
- FinGuard Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

---

## ✅ Deployment Checklist

Before deploying:

- [ ] Created Hugging Face account
- [ ] Created Space (Docker SDK)
- [ ] Generated HF write token
- [ ] Configured GitHub secrets (HF_TOKEN)
- [ ] Configured GitHub variable (HF_SPACE_REPO)
- [ ] Reviewed README.md header
- [ ] Tested Docker build locally
- [ ] Verified no real credentials in code

Ready to deploy!

---

**Next Steps:**
1. Complete checklist above
2. Run GitHub Actions workflow
3. Wait for build (~2-3 mins)
4. Visit your Space URL
5. Test `/health` endpoint
6. Share demo link!
