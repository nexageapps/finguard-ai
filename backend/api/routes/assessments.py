"""Risk assessment endpoints."""

from fastapi import APIRouter

from ai.agents.orchestrator import investigation_graph
from shared.contracts.risk import (
    DemoAssessmentRequest,
    InvestigationRequest,
    RiskAssessment,
)
from shared.services.detection.rules import assess_demo_invoice

router = APIRouter()


@router.post("/demo", response_model=RiskAssessment)
async def create_demo_assessment(request: DemoAssessmentRequest) -> RiskAssessment:
    """Run deterministic demo checks over synthetic invoice fields."""
    return assess_demo_invoice(request)


@router.post("/", response_model=RiskAssessment)
async def create_assessment(request: InvestigationRequest) -> RiskAssessment:
    """Run the full multi-agent LangGraph investigation workflow for an invoice."""
    result = await investigation_graph.ainvoke(
        {
            "request": request,
            "status": "received",
            "fraud_signals": [],
            "audit_trail": [],
        }
    )
    return result["assessment"]
