"""Fraud case management endpoints."""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query

from ai.agents.orchestrator import investigation_graph
from shared.contracts.case import (
    CASE_STATUSES,
    CreateCaseRequest,
    FraudCase,
    FraudSignal,
    UpdateCaseRequest,
)
from shared.contracts.risk import InvestigationRequest

router = APIRouter()

# In-memory case store for standalone / demo / test execution
_CASES_STORE: dict[UUID, FraudCase] = {}


@router.post("/", response_model=FraudCase, status_code=201)
async def create_case(request: CreateCaseRequest) -> FraudCase:
    """Create a new fraud investigation case and run the AI agent workflow."""
    investigation_req = InvestigationRequest(
        invoice_reference=request.invoice_id,
        supplier_id=request.supplier_id,
        invoice_amount=1.0,
        purchase_order_amount=1.0,
        invoice_text=request.description or "",
    )
    result = await investigation_graph.ainvoke(
        {
            "request": investigation_req,
            "status": "received",
            "fraud_signals": [],
            "audit_trail": [],
        }
    )
    assessment = result["assessment"]

    now = datetime.now(UTC)
    signals = [
        FraudSignal(
            signal_code=signal.code,
            severity=signal.severity,
            evidence={"explanation": signal.explanation, "source": signal.source},
            created_at=now,
        )
        for signal in assessment.signals
    ]
    status = "investigating" if assessment.risk_level in {"medium", "high"} else "open"

    case = FraudCase(
        invoice_id=request.invoice_id,
        supplier_id=request.supplier_id,
        status=status,
        risk_level=assessment.risk_level,
        signals=signals,
        created_at=now,
        updated_at=now,
    )
    _CASES_STORE[case.id] = case
    return case


@router.get("/{case_id}", response_model=FraudCase)
async def get_case(case_id: UUID) -> FraudCase:
    """Retrieve a fraud case by ID."""
    case = _CASES_STORE.get(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Case not found")
    return case


@router.patch("/{case_id}", response_model=FraudCase)
async def update_case(case_id: UUID, request: UpdateCaseRequest) -> FraudCase:
    """Update case status, reviewer note, or assignment.

    Only the fields present in the request body are changed; omitted fields keep
    their current values.
    """
    case = _CASES_STORE.get(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Case not found")

    if request.status is not None and request.status not in CASE_STATUSES:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid status '{request.status}'. Must be one of: {sorted(CASE_STATUSES)}",
        )

    updates: dict = {"updated_at": datetime.now(UTC)}
    if request.status is not None:
        updates["status"] = request.status
    if request.reviewer_note is not None:
        updates["reviewer_note"] = request.reviewer_note
    if request.assigned_to is not None:
        updates["assigned_to"] = request.assigned_to

    updated = case.model_copy(update=updates)
    _CASES_STORE[case_id] = updated
    return updated


@router.get("/", response_model=list[FraudCase])
async def list_cases(
    status: str | None = None,
    risk_level: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> list[FraudCase]:
    """List fraud cases with optional filters."""
    cases = list(_CASES_STORE.values())
    if status is not None:
        cases = [c for c in cases if c.status == status]
    if risk_level is not None:
        cases = [c for c in cases if c.risk_level == risk_level]
    cases.sort(key=lambda c: c.created_at, reverse=True)
    return cases[offset : offset + limit]
