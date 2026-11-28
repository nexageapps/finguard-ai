"""Fraud case data models."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID, uuid4

from pydantic import BaseModel, Field


class CreateCaseRequest(BaseModel):
    """Request to create a new fraud investigation case."""
    invoice_id: str
    supplier_id: str
    description: Optional[str] = None


class FraudSignal(BaseModel):
    """Individual fraud detection signal."""
    signal_code: str
    severity: str  # low, medium, high
    evidence: dict = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class FraudCase(BaseModel):
    """Fraud investigation case."""
    id: UUID = Field(default_factory=uuid4)
    invoice_id: str
    supplier_id: str
    status: str = "open"  # open, investigating, reviewed, closed
    risk_level: Optional[str] = None  # low, medium, high
    signals: List[FraudSignal] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
