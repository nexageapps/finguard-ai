FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

# Install system dependencies for psycopg
RUN apt-get update && apt-get install -y \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml README.md ./
COPY backend ./backend
COPY middleware ./middleware
COPY ai ./ai
COPY shared ./shared
COPY infra ./infra
COPY frontend ./frontend

# Safe defaults for the public Hugging Face demo Space
ENV APP_ENV=demo LLM_PROVIDER=huggingface LLM_MODEL=meta-llama/Llama-3.1-8B-Instruct:fastest API_HOST=0.0.0.0 API_PORT=7860 DATABASE_URL= HF_HOME=/app/.cache/huggingface

RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu ".[agents,db,local-hf]"

EXPOSE 7860
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "7860"]
