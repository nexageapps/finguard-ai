"""Fraud detection specialist agent combining Tier-1 rules and Tier-2 ML text scoring."""

from datetime import UTC, datetime

from ai.agents.detect.classifier import FraudTextClassifier
from shared.contracts.risk import (
    AuditEvent,
    InvestigationRequest,
    MLSignalScore,
    RiskSignal,
)
from shared.services.detection.rules import blend_risk_scores, evaluate_rule_signals


def run_detect_agent(
    request: InvestigationRequest,
    classifier: FraudTextClassifier | None = None,
) -> tuple[list[RiskSignal], int, MLSignalScore | None, int, list[AuditEvent]]:
    """Run deterministic fraud rules and optional ML text scoring.

    Returns ``(signals, rule_score, ml_score, blended_score, audit_events)``.
    """
    rule_score, signals = evaluate_rule_signals(request)
    clf = classifier or FraudTextClassifier()

    # Trigger Tier-2 text classifier when text is present or rules sit in the gray zone.
    ml_score: MLSignalScore | None = None
    if request.invoice_text.strip() or (0 < rule_score < 70):
        ml_score = clf.score(request.invoice_text)
        if ml_score.fraud_probability >= 0.65:
            cues_label = ", ".join(ml_score.matched_cues) if ml_score.matched_cues else "model-score"
            signals.append(
                RiskSignal(
                    code="ML_TEXT_ANOMALY",
                    severity="high" if ml_score.fraud_probability >= 0.8 else "medium",
                    explanation=(
                        f"Text anomaly detected by {ml_score.model_name} "
                        f"(p={ml_score.fraud_probability:.2f}; cues: {cues_label})."
                    ),
                    source=ml_score.backend,
                )
            )

    blended_score = blend_risk_scores(
        rule_score,
        ml_score.fraud_probability if ml_score and ml_score.backend != "skipped-empty-text" else None,
    )

    audit = [
        AuditEvent(
            agent="detect",
            action="detection_completed",
            details=(
                f"Rule score={rule_score}, blended_score={blended_score}, "
                f"signals={len(signals)}, "
                f"ml_backend={ml_score.backend if ml_score else 'not_run'}."
            ),
            timestamp=datetime.now(UTC).isoformat(),
        )
    ]
    return signals, rule_score, ml_score, blended_score, audit
