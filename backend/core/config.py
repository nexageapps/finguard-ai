"""Application configuration management."""

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")
    
    # Application
    app_name: str = "FinGuard AI"
    app_env: str = "local"
    log_level: str = "INFO"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    
    # Database
    database_url: str = Field(
        default="postgresql://finguard:finguard_local_only@localhost:5432/finguard"
    )
    
    # SAP S/4HANA Integration
    sap_base_url: str = ""
    sap_client_id: str = ""
    sap_client_secret: str = ""
    sap_timeout: int = 30
    
    # LLM Configuration
    llm_provider: str = "huggingface"
    llm_model: str = "meta-llama/Llama-3.1-8B-Instruct:fastest"
    openai_api_key: str = ""
    anthropic_api_key: str = ""

    # Hugging Face Models (classification & embeddings)
    huggingface_api_key: str = ""
    hf_classification_model: str = "ProsusAI/finbert"
    hf_embedding_model: str = "BAAI/bge-small-en-v1.5"
    
    # Observability
    langsmith_tracing: bool = False
    langsmith_api_key: str = ""
    langsmith_project: str = "finguard-ai-local"
    
    # n8n Workflow Integration
    n8n_base_url: str = ""
    n8n_webhook_secret: str = ""

    # External enrichment APIs (all optional — offline fallbacks are always active)
    iban_api_key: str = ""          # e.g. IBAN.com or open-banking endpoint
    sanctions_api_key: str = ""     # e.g. ComplyAdvantage, Dow Jones Risk & Compliance
    companies_house_api_key: str = ""  # Companies House UK REST API


settings = Settings()
