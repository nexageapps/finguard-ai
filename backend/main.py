"""FinGuard AI FastAPI application."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.api.routes import assessments, cases, health, showcase
from backend.core.config import settings
from backend.core.database import db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle: startup and shutdown."""
    if settings.database_url and settings.app_env != "demo":
        try:
            await db.connect()
        except Exception as exc:  # noqa: BLE001 - keep the demo UI available if optional DB startup fails
            print(f"Database connection failed: {exc}")
            print("Running in showcase/demo mode")
    yield
    if db._pool:
        await db.close()


app = FastAPI(
    title="FinGuard AI API",
    version="0.1.0",
    description="SAP-focused fraud investigation platform with AI agents",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routes first so static mount does not shadow API endpoints
app.include_router(health.router, tags=["Health"])
app.include_router(cases.router, prefix="/api/v1/cases", tags=["Cases"])
app.include_router(assessments.router, prefix="/api/v1/assessments", tags=["Assessments"])
app.include_router(showcase.router, prefix="/api/v1", tags=["Showcase & Admin"])

_WEBAPP_DIR = Path(__file__).resolve().parent.parent / "frontend" / "webapp"
if _WEBAPP_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(_WEBAPP_DIR), html=True), name="ui5-webapp")
else:
    @app.get("/")
    def root():
        """Fallback root metadata endpoint when UI5 directory is absent."""
        return {
            "service": "FinGuard AI",
            "version": "0.1.0",
            "environment": settings.app_env,
            "docs": "/docs",
        }
