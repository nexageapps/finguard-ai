"""Health check endpoint."""

from fastapi import APIRouter

from shared.contracts.health import HealthResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Check API health status."""
    return HealthResponse(status="ok", service="finguard-api")
