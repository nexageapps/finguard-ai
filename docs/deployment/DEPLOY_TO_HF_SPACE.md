# Deploy to Hugging Face Space: HeisenbergLupenix/finguard-ai

## Current Space
🌐 **Live URL**: https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai

## Quick Deploy

### Option 1: Using GitHub Actions (Recommended)

1. **Configure GitHub Secrets**
   ```
   Go to: https://github.com/your-org/finguard-ai/settings/secrets/actions
   
   Add secrets:
   - Name: HF_TOKEN
     Value: hf_xxxxxxxxxxxxx (your Hugging Face write token)
   
   Add variables:
   - Name: HF_SPACE_REPO
     Value: HeisenbergLupenix/finguard-ai
   ```

2. **Trigger Deployment**
   ```
   Go to: Actions → Deploy to Hugging Face Space (Demo Only) → Run workflow
   ```

3. **Monitor Build**
   ```
   https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/settings
   Click "Build" tab to see progress
   ```

### Option 2: Using Shell Script

```bash
# Set credentials
export HF_TOKEN=hf_xxxxxxxxxxxxx
export HF_SPACE_REPO=HeisenbergLupenix/finguard-ai

# Deploy
./deploy-hf.sh
```

### Option 3: Quick Update

```bash
export HF_TOKEN=hf_xxxxxxxxxxxxx
export HF_SPACE_REPO=HeisenbergLupenix/finguard-ai
./deploy-hf-quick.sh
```

## What Gets Deployed

### Included Files
- ✅ All source code (frontend, backend, ai)
- ✅ Dockerfile (configured for port 7860)
- ✅ Docker Compose (PostgreSQL setup)
- ✅ Demo .env (synthetic data only)
- ✅ README with Space metadata
- ✅ Database schema and sample data

### Excluded Files
- ❌ .git, .github (version control)
- ❌ .kiro, .cursor (IDE files)
- ❌ node_modules, __pycache__ (dependencies)
- ❌ .venv (Python virtual env)
- ❌ tests, archive (development files)
- ❌ Production .env files

## Space Configuration

### README Header (Auto-generated)
```yaml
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
```

### Environment Variables (Demo Mode)
```bash
APP_ENV=demo
DEMO_SHOWCASE_MODE=true
SAP_READ_ONLY=true
NODE_ENV=development
PORT=7860

# Add HUGGINGFACE_API_KEY as a Space Secret with Inference Providers access
LLM_PROVIDER=huggingface
LLM_MODEL=meta-llama/Llama-3.1-8B-Instruct:fastest
# If no inference key is set, narratives use the deterministic fallback
```

## Testing After Deployment

### 1. Wait for Build (5-10 minutes)
Check build logs at:
https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/settings

### 2. Access Application
Live URL: https://heisenberglupenix-finguard-ai.hf.space

### 3. Test Features
```
1. Dashboard loads with KPI tiles
2. Click "New Investigation"
3. Enter invoice: INV-50002
4. Click "Fetch Details"
5. Click "Create Investigation"
6. Find case in table
7. Click "View Details"
8. Verify explainability sections:
   ✓ Risk Score Breakdown
   ✓ Detected Fraud Signals
   ✓ Document Analysis
   ✓ Vendor Verification
   ✓ Fraud Intelligence Matches
   ✓ Audit Trail
9. Click "Settings" icon
10. Verify model options load
11. Test model selection and save
```

### 4. Test Sample Invoices

| Invoice | Expected Risk | Signals |
|---------|--------------|---------|
| INV-50001 | Medium (28) | PO mismatch |
| INV-50002 | **High (70)** | Bank change + high value + round amount |
| INV-50003 | Medium (40) | Duplicate + round amount |
| INV-50004 | **Very High (100)** | Bank change + PO mismatch + high value + round amount |
| INV-50005 | Low (0) | Clean |

## Troubleshooting

### Build Fails

**Check Docker logs:**
```
https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/settings
→ Build tab → View full logs
```

**Common Issues:**
1. **Port mismatch**: Ensure Dockerfile EXPOSE 7860
2. **npm install fails**: Check package.json syntax
3. **Python errors**: Verify pyproject.toml dependencies
4. **Database connection**: Ensure PostgreSQL starts in docker-compose

### App Not Loading

**Check Runtime logs:**
```
https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/logs
```

**Common Issues:**
1. **Port 7860 not responding**: Check server.js PORT configuration
2. **Database not starting**: Verify docker-compose.yml
3. **Static files not served**: Check express.static middleware order
4. **API 404 errors**: Ensure API routes before static middleware

### Settings API Returns HTML

**Problem**: Settings page shows "Failed to load admin settings: Unexpected token '<'"

**Solution**: API routes must be defined BEFORE static file middleware

Fixed in `backend/server.js`:
```javascript
// ✅ Correct order:
app.use(cors());
app.use(express.json());

// All API routes here
app.get('/api/v1/settings', ...)
app.put('/api/v1/settings', ...)

// Static files LAST
app.use(express.static(...));
app.get('*', (req, res) => res.sendFile(...)); // Catch-all
```

### Explainability Missing

**Problem**: Assessment runs but Case Detail shows no explainability

**Solution**: Ensure assessment completion updates findings

Check `backend/server.js`:
```javascript
// In POST /api/v1/runAssessment:
await dbClient.query(`
  UPDATE "finguard_Assessments"
  SET "status" = 'completed',
      "completedAt" = NOW(),
      "findings" = $1,  // ← Must save explainability
      "recommendation" = $2
  WHERE "ID" = $3
`, [JSON.stringify(findings), findings.recommendation, assessment.ID]);
```

Verify with test:
```bash
./test-explainability.sh
```

## Model Configuration

### Hugging Face Models Available

**Classification (Fraud Detection):**
- ✅ ProsusAI/finbert (Recommended - Financial BERT)
- ✅ microsoft/deberta-v3-small (Fast & Efficient)
- ✅ microsoft/deberta-v3-base (Balanced)
- ✅ distilbert-base-uncased (Lightweight)
- ✅ roberta-base (Robust)

**Embeddings (Semantic Search):**
- ✅ BAAI/bge-small-en-v1.5 (384-dim, Recommended)
- ✅ BAAI/bge-base-en-v1.5 (768-dim, High Quality)
- ✅ BAAI/bge-large-en-v1.5 (1024-dim, Best)
- ✅ sentence-transformers/all-MiniLM-L6-v2 (Popular)
- ✅ sentence-transformers/all-mpnet-base-v2 (All-round)

**LLM (Risk Analysis):**
- ✅ claude-3-5-sonnet (Recommended - requires API key)
- ✅ gpt-4-turbo (requires API key)
- ✅ meta-llama/Llama-2-70b-chat-hf (HF Inference)
- ✅ mistralai/Mixtral-8x7B-Instruct-v0.1 (HF Inference)
- ✅ Offline mode (Deterministic fallback, no API key)

### Configure in Settings Page

1. Open Settings (top right icon)
2. Go to "AI & HF Models" tab
3. Select models from dropdowns
4. Click "Save Settings"
5. Settings persist in server memory (not database)

## Security Checklist

Before deploying to public Space:

- [ ] No production SAP credentials in .env or code
- [ ] No API keys (Anthropic, OpenAI) in source
- [ ] No real customer invoices or PII
- [ ] APP_ENV=demo in .env
- [ ] DEMO_SHOWCASE_MODE=true
- [ ] SAP_READ_ONLY=true
- [ ] LLM_PROVIDER=huggingface and HUGGINGFACE_API_KEY is set as a Space Secret (or use offline fallback)
- [ ] README includes demo disclaimer

## Updating the Space

### Quick Update (Code Changes Only)
```bash
# Make changes
git add .
git commit -m "Update: description"

# Deploy
export HF_TOKEN=hf_xxxxxxxxxxxxx
export HF_SPACE_REPO=HeisenbergLupenix/finguard-ai
./deploy-hf-quick.sh
```

### Full Redeployment
```bash
./deploy-hf.sh
```

### Via GitHub Actions
```
Push to main → Actions → Manually trigger workflow
```

## Monitoring

### Space Analytics
https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/analytics

### Runtime Logs
https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/logs

### Build Logs
https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/settings → Build tab

## Support

### Space Issues
Report at: https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai/discussions

### Application Issues
GitHub: https://github.com/your-org/finguard-ai/issues

### Hugging Face Docs
- Spaces: https://huggingface.co/docs/hub/spaces
- Docker Spaces: https://huggingface.co/docs/hub/spaces-sdks-docker

---

**Current Space Status**: https://huggingface.co/spaces/HeisenbergLupenix/finguard-ai

✨ Happy fraud detecting on Hugging Face! 🛡️
