"""Fraud case management endpoints."""

from typing import List
from uuid import UUID

from fastapi import APIRouter, HTTPException

from shared.contracts.case import FraudCase, CreateCaseRequest

router = APIRouter()


@router.post("/", response_model=FraudCase)
async def create_case(request: CreateCaseRequest) -> FraudCase:
    """Create a new fraud investigation case."""
    # TODO: Implement case creation logic with AI agent orchestration
    raise HTTPException(status_code=501, detail="Not implemented")


@router.get("/{case_id}", response_model=FraudCase)
async def get_case(case_id: UUID) -> FraudCase:
    """Retrieve a fraud case by ID."""
    # TODO: Implement case retrieval
    raise HTTPException(status_code=501, detail="Not implemented")


@router.get("/", response_model=List[FraudCase])
async def list_cases(
    status: str = None,
    risk_level: str = None,
    limit: int = 50,
    offset: int = 0,
) -> List[FraudCase]:
    """List fraud cases with optional filters."""
    # TODO: Implement case listing
    raise HTTPException(status_code=501, detail="Not implemented")
