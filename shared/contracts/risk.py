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


class RiskSignal(BaseModel):
    code: str
    severity: Literal["low", "medium", "high"]
    explanation: str


class RiskAssessment(BaseModel):
    case_id: str
    risk_level: Literal["low", "medium", "high"]
    score: int = Field(ge=0, le=100)
    signals: list[RiskSignal]
    recommendation: str
    decision_boundary: str = (
        "Triage assistance only. A qualified human reviewer must determine the outcome."
    )
