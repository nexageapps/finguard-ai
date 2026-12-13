"""Fraud case data models."""

from datetime import datetime
from uuid import UUID, uuid4

from pydantic import BaseModel, Field

# Valid case status transitions
CASE_STATUSES = {"open", "investigating", "reviewed", "closed", "approved", "rejected"}


class CreateCaseRequest(BaseModel):
    """Request to create a new fraud investigation case."""
    invoice_id: str
    supplier_id: str
    description: str | None = None


class UpdateCaseRequest(BaseModel):
    """Partial update applied by a reviewer (status change and/or note)."""
    status: str | None = Field(
        default=None,
        description="New case status. Must be one of: open, investigating, reviewed, closed, approved, rejected.",
    )
    reviewer_note: str | None = Field(
        default=None,
        max_length=2000,
        description="Reviewer's decision note or comment.",
    )
    assigned_to: str | None = Field(
        default=None,
        max_length=255,
        description="Reviewer or team assigned to this case.",
    )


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
    status: str = "open"  # open, investigating, reviewed, closed, approved, rejected
    risk_level: str | None = None  # low, medium, high
    signals: list[FraudSignal] = Field(default_factory=list)
    reviewer_note: str | None = None
    assigned_to: str | None = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
