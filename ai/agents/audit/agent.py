"""Audit trail specialist agent."""

from datetime import UTC, datetime

from shared.contracts.risk import AuditEvent, RiskAssessment


def run_audit_agent(assessment: RiskAssessment) -> tuple[RiskAssessment, str, list[AuditEvent]]:
    """Record completion audit provenance and determine human-review routing."""
    next_action = "human_review" if assessment.risk_level != "low" else "auto_close_eligible"
    audit_event = AuditEvent(
        agent="audit",
        action="investigation_completed",
        details=(
            f"Case {assessment.case_id} completed with risk_level={assessment.risk_level}, "
            f"routing={next_action}."
        ),
        timestamp=datetime.now(UTC).isoformat(),
    )
    updated_assessment = assessment.model_copy(
        update={"audit_trail": [*assessment.audit_trail, audit_event]}
    )
    return updated_assessment, next_action, [audit_event]
