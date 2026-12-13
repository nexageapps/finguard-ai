"""Risk assessment and investigation contracts."""

from typing import Literal

from pydantic import BaseModel, Field


class DemoAssessmentRequest(BaseModel):
    """Synthetic/demo invoice fields only. Do not submit real bank data."""

    invoice_reference: str = Field(min_length=1, max_length=80)
    supplier_id: str = Field(min_length=1, max_length=80)
    invoice_amount: float = Field(gt=0, le=100_000_000)
    purchase_order_amount: float = Field(gt=0, le=100_000_000)
    bank_account_changed: bool = False
    duplicate_reference: bool = False


class InvestigationRequest(DemoAssessmentRequest):
    """Full investigation payload for the multi-agent LangGraph workflow."""

    supplier_name: str | None = Field(default=None, max_length=255)
    po_number: str | None = Field(default=None, max_length=80)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    invoice_text: str = Field(
        default="",
        max_length=5000,
        description="Optional invoice line-item description or email change note.",
    )
    days_since_bank_change: int | None = Field(default=None, ge=0)
    invoice_date: str | None = Field(
        default=None,
        description="Invoice date as ISO-8601 string (YYYY-MM-DD). Used to flag late submissions.",
    )
    reviewer_note: str | None = Field(
        default=None,
        max_length=2000,
        description="Optional free-text note added by the AP reviewer.",
    )


class RiskSignal(BaseModel):
    code: str
    severity: Literal["low", "medium", "high"]
    explanation: str
    source: str = "rule-engine"


class MLSignalScore(BaseModel):
    """Hugging Face / ML text anomaly assessment output."""

    model_name: str
    backend: str
    fraud_probability: float = Field(ge=0.0, le=1.0)
    label: str
    matched_cues: list[str] = Field(default_factory=list)


class IntelMatch(BaseModel):
    """Retrieved fraud advisory or historical pattern match."""

    source_id: str
    publisher: str
    title: str
    similarity: float = Field(ge=0.0, le=1.0)
    summary: str


class AuditEvent(BaseModel):
    """Immutable step provenance recorded by the investigation workflow."""

    agent: str
    action: str
    status: str = "completed"
    details: str
    timestamp: str


class RiskAssessment(BaseModel):
    case_id: str
    risk_level: Literal["low", "medium", "high"]
    score: int = Field(ge=0, le=100)
    rule_score: int | None = Field(default=None, ge=0, le=100)
    ml_score: MLSignalScore | None = None
    signals: list[RiskSignal]
    intel_matches: list[IntelMatch] = Field(default_factory=list)
    recommendation: str
    reasoning: str | None = None
    explanation_provider: str = "deterministic"
    explanation_model: str = "rule-based"
    audit_trail: list[AuditEvent] = Field(default_factory=list)
    decision_boundary: str = (
        "Triage assistance only. A qualified human reviewer must determine the outcome."
    )
