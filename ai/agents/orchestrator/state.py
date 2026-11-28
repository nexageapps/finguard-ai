"""Typed LangGraph state for the multi-agent fraud investigation workflow."""

from operator import add
from typing import Annotated, NotRequired, TypedDict

from shared.contracts.risk import (
    AuditEvent,
    DemoAssessmentRequest,
    IntelMatch,
    InvestigationRequest,
    MLSignalScore,
    RiskAssessment,
    RiskSignal,
)


class InvestigationState(TypedDict):
    """Shared state across Document -> (Vendor || Detect || Intel) -> Risk -> Audit."""

    request: InvestigationRequest | DemoAssessmentRequest
    status: NotRequired[str]
    document_analysis: NotRequired[dict]
    vendor_verification: NotRequired[dict]
    rule_score: NotRequired[int]
    ml_score: NotRequired[MLSignalScore | None]
    blended_score: NotRequired[int]
    fraud_signals: Annotated[list[RiskSignal], add]
    intel_findings: NotRequired[list[IntelMatch]]
    audit_trail: Annotated[list[AuditEvent], add]
    assessment: NotRequired[RiskAssessment]
    next_action: NotRequired[str]
