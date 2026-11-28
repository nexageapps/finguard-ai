from typing import NotRequired, TypedDict

from packages.contracts.risk import DemoAssessmentRequest, RiskAssessment


class InvestigationState(TypedDict):
    """Small typed LangGraph state for the first demo investigation."""

    request: DemoAssessmentRequest
    status: str
    assessment: NotRequired[RiskAssessment]
