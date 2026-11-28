"""Risk assessment endpoints."""

from fastapi import APIRouter

from shared.contracts.risk import DemoAssessmentRequest, RiskAssessment
from shared.services.detection.rules import assess_demo_invoice

router = APIRouter()


@router.post("/demo", response_model=RiskAssessment)
async def create_demo_assessment(request: DemoAssessmentRequest) -> RiskAssessment:
    """
    Run deterministic demo checks over synthetic invoice fields.
    This is a simplified rule-based assessment without AI agents.
    """
    return assess_demo_invoice(request)


@router.post("/", response_model=RiskAssessment)
async def create_assessment(invoice_id: str) -> RiskAssessment:
    """
    Create a full AI-powered fraud assessment for an invoice.
    Uses LangGraph agent orchestration to investigate the invoice.
    """
    # TODO: Implement full AI agent workflow
    # 1. Retrieve invoice from SAP
    # 2. Launch LangGraph orchestrator agent
    # 3. Coordinate document, vendor, detect, risk, intel, audit agents
    # 4. Return comprehensive risk assessment
    from fastapi import HTTPException
    raise HTTPException(status_code=501, detail="Full AI assessment not implemented yet")
