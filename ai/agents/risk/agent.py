"""Risk synthesis specialist agent (Tier-3 narrative reasoning over Tier-1/2 evidence)."""

import logging
from datetime import UTC, datetime
from uuid import uuid4

from pydantic import BaseModel, Field

from backend.core.config import settings

logger = logging.getLogger(__name__)
from shared.contracts.risk import (
    AuditEvent,
    IntelMatch,
    InvestigationRequest,
    MLSignalScore,
    RiskAssessment,
    RiskSignal,
)
from shared.services.detection.rules import blend_risk_scores, risk_level_from_score


class _RiskNarrative(BaseModel):
    reasoning: str = Field(description="Concise evidence-backed explanation of the risk score.")
    recommendation: str = Field(description="Actionable next step for the AP reviewer.")


def _extra_agent_points(signals: list[RiskSignal]) -> int:
    """Add points only for non-rule-engine specialist signals (document/vendor)."""
    points = 0
    for sig in signals:
        if sig.source == "vendor-agent" and sig.code == "RECENT_VENDOR_BANK_CHANGE":
            points += 50
        elif sig.source == "document-agent" and sig.code == "MISSING_PO_REFERENCE":
            points += 15
    return points


def _build_deterministic_narrative(
    risk_level: str,
    final_score: int,
    rule_score: int,
    signals: list[RiskSignal],
    ml_score: MLSignalScore | None,
    intel_matches: list[IntelMatch],
) -> _RiskNarrative:
    if not signals and not (ml_score and ml_score.fraud_probability >= 0.5):
        reasoning = (
            f"Deterministic checks passed (rule_score={rule_score}/100) and no specialist "
            "anomalies were triggered."
        )
        recommendation = "No risk rule triggered. Continue normal independent controls."
        return _RiskNarrative(reasoning=reasoning, recommendation=recommendation)

    signal_codes = ", ".join(s.code for s in signals) or "NONE"
    parts = [f"Final score {final_score}/100 (rule_score={rule_score}/100; signals: {signal_codes})."]
    if ml_score and ml_score.backend != "skipped-empty-text":
        parts.append(
            f"Text model ({ml_score.model_name}) scored fraud probability "
            f"{ml_score.fraud_probability:.2f}."
        )
    if intel_matches:
        top = intel_matches[0]
        parts.append(
            f"Top advisory match: {top.publisher} - {top.title} (similarity={top.similarity:.2f})."
        )

    recommendation = (
        "Route for human investigation and out-of-band verification before payment processing."
        if risk_level == "high"
        else "Perform enhanced PO and supplier verification before payment release."
        if risk_level == "medium"
        else "Proceed with standard AP approval controls."
    )
    return _RiskNarrative(reasoning=" ".join(parts), recommendation=recommendation)


def _synthesize_with_llm(
    request: InvestigationRequest,
    risk_level: str,
    final_score: int,
    signals: list[RiskSignal],
    ml_score: MLSignalScore | None,
    intel_matches: list[IntelMatch],
) -> _RiskNarrative | None:
    if not settings.anthropic_api_key:
        return None
    try:  # pragma: no cover - requires live Anthropic API key
        from langchain_anthropic import ChatAnthropic

        llm = ChatAnthropic(
            model=settings.llm_model,
            api_key=settings.anthropic_api_key,
            temperature=0,
        ).with_structured_output(_RiskNarrative)

        prompt = (
            "You are a financial fraud investigator reviewing structured evidence. "
            "Do NOT recalculate numbers; explain only the provided evidence.\n"
            f"Invoice: {request.invoice_reference}, Supplier: {request.supplier_id}, "
            f"Amount: {request.invoice_amount} {request.currency}, PO: {request.purchase_order_amount}.\n"
            f"Computed Score: {final_score}/100 ({risk_level}).\n"
            f"Signals: {[s.model_dump() for s in signals]}\n"
            f"ML Score: {ml_score.model_dump() if ml_score else None}\n"
            f"Intel Matches: {[m.model_dump() for m in intel_matches]}"
        )
        result = llm.invoke(prompt)
        if isinstance(result, _RiskNarrative):
            return result
    except (ImportError, RuntimeError, ValueError) as exc:
        logger.warning("LLM risk synthesis failed, using deterministic summary: %s", exc)
        return None
    return None


def run_risk_agent(
    request: InvestigationRequest,
    rule_score: int,
    signals: list[RiskSignal],
    ml_score: MLSignalScore | None,
    intel_matches: list[IntelMatch],
    prior_audit: list[AuditEvent],
) -> tuple[RiskAssessment, list[AuditEvent]]:
    """Synthesize deterministic, ML, and intelligence evidence into a RiskAssessment."""
    base_rule_score = min(100, rule_score + _extra_agent_points(signals))
    ml_prob = (
        ml_score.fraud_probability
        if ml_score and ml_score.backend != "skipped-empty-text"
        else None
    )
    final_score = blend_risk_scores(base_rule_score, ml_prob)
    risk_level = risk_level_from_score(final_score)

    narrative = _synthesize_with_llm(
        request=request,
        risk_level=risk_level,
        final_score=final_score,
        signals=signals,
        ml_score=ml_score,
        intel_matches=intel_matches,
    ) or _build_deterministic_narrative(
        risk_level=risk_level,
        final_score=final_score,
        rule_score=base_rule_score,
        signals=signals,
        ml_score=ml_score,
        intel_matches=intel_matches,
    )

    risk_audit = AuditEvent(
        agent="risk",
        action="risk_synthesized",
        details=f"Synthesized final score={final_score}/100 ({risk_level}).",
        timestamp=datetime.now(UTC).isoformat(),
    )
    full_audit = [*prior_audit, risk_audit]

    assessment = RiskAssessment(
        case_id=f"case-{uuid4().hex[:12]}",
        risk_level=risk_level,
        score=final_score,
        rule_score=base_rule_score,
        ml_score=ml_score,
        signals=signals,
        intel_matches=intel_matches,
        recommendation=narrative.recommendation,
        reasoning=narrative.reasoning,
        audit_trail=full_audit,
    )
    return assessment, [risk_audit]
