"""FinGuard AI FastAPI application."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.routes import health, cases, assessments
from backend.core.config import settings
from backend.core.database import db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle: startup and shutdown."""
    # Startup
    await db.connect()
    yield
    # Shutdown
    await db.close()


app = FastAPI(
    title="FinGuard AI API",
    version="0.1.0",
    description="SAP-focused fraud investigation platform with AI agents",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(health.router, tags=["Health"])
app.include_router(cases.router, prefix="/api/v1/cases", tags=["Cases"])
app.include_router(assessments.router, prefix="/api/v1/assessments", tags=["Assessments"])


@app.get("/")
def root():
    """Root endpoint."""
    return {
        "service": "FinGuard AI",
        "version": "0.1.0",
        "environment": settings.app_env,
        "docs": "/docs",
    }
