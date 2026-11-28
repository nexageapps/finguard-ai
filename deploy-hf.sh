#!/bin/bash
# Manual Hugging Face Space deployment script

set -e

# Check if huggingface_hub is installed
if ! python -c "import huggingface_hub" 2>/dev/null; then
    echo "Installing huggingface_hub..."
    pip install --upgrade huggingface_hub
fi

# Check environment variables
if [ -z "$HF_TOKEN" ]; then
    echo "ERROR: HF_TOKEN environment variable not set"
    echo "Run: export HF_TOKEN=your_token_here"
    exit 1
fi

if [ -z "$HF_SPACE_REPO" ]; then
    echo "ERROR: HF_SPACE_REPO environment variable not set"
    echo "Example: export HF_SPACE_REPO=username/finguard-ai"
    exit 1
fi

echo "Deploying to: $HF_SPACE_REPO"

# Upload to Hugging Face Space
huggingface-cli upload "$HF_SPACE_REPO" . \
    --repo-type space \
    --exclude ".git/*" ".github/*" ".venv/*" "__pycache__/*" ".env" ".env.*" "tests/*" "docs/*" "*.md" "!README.md" \
    --commit-message "Deploy from local"

echo ""
echo "✅ Deployment complete!"
echo "🌐 Your Space: https://huggingface.co/spaces/$HF_SPACE_REPO"
echo "⚠️  This is a PUBLIC demo - do not include real data or SAP credentials"
