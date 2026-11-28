"""LangGraph orchestrator for multi-agent invoice fraud investigation."""

from langgraph.graph import END, StateGraph

from ai.agents.audit import run_audit_agent
from ai.agents.detect import run_detect_agent
from ai.agents.document import run_document_agent
from ai.agents.intel import run_intel_agent
from ai.agents.orchestrator.state import InvestigationState
from ai.agents.risk import run_risk_agent
from ai.agents.vendor import run_vendor_agent
from shared.contracts.risk import DemoAssessmentRequest, InvestigationRequest


def _coerce_request(raw: InvestigationRequest | DemoAssessmentRequest | dict) -> InvestigationRequest:
    if isinstance(raw, InvestigationRequest):
        return raw
    if isinstance(raw, DemoAssessmentRequest):
        return InvestigationRequest(**raw.model_dump())
    return InvestigationRequest(**raw)


def document_agent_node(state: InvestigationState) -> dict:
    """Extract and validate invoice fields against PO metadata."""
    request = _coerce_request(state["request"])
    analysis, signals, audit = run_document_agent(request)
    return {
        "request": request,
        "status": "document_analyzed",
        "document_analysis": analysis,
        "fraud_signals": signals,
        "audit_trail": audit,
    }


def vendor_agent_node(state: InvestigationState) -> dict:
    """Verify supplier master data and bank-change indicators."""
    request = _coerce_request(state["request"])
    verification, signals, audit = run_vendor_agent(request)
    return {
        "vendor_verification": verification,
        "fraud_signals": signals,
        "audit_trail": audit,
    }


def detect_agent_node(state: InvestigationState) -> dict:
    """Run Tier-1 deterministic rules and Tier-2 ML text scoring."""
    request = _coerce_request(state["request"])
    signals, rule_score, ml_score, blended_score, audit = run_detect_agent(request)
    return {
        "rule_score": rule_score,
        "ml_score": ml_score,
        "blended_score": blended_score,
        "fraud_signals": signals,
        "audit_trail": audit,
    }


def intel_agent_node(state: InvestigationState) -> dict:
    """Retrieve matching external fraud advisories via semantic similarity."""
    request = _coerce_request(state["request"])
    matches, audit = run_intel_agent(request)
    return {
        "intel_findings": matches,
        "audit_trail": audit,
    }


def risk_agent_node(state: InvestigationState) -> dict:
    """Synthesize all agent outputs into a calibrated RiskAssessment."""
    request = _coerce_request(state["request"])
    assessment, audit = run_risk_agent(
        request=request,
        rule_score=state.get("rule_score", 0),
        signals=state.get("fraud_signals", []),
        ml_score=state.get("ml_score"),
        intel_matches=state.get("intel_findings", []),
        prior_audit=state.get("audit_trail", []),
    )
    return {
        "status": "assessed",
        "assessment": assessment,
        "audit_trail": audit,
    }


def audit_agent_node(state: InvestigationState) -> dict:
    """Record completion audit event and compute review routing."""
    assessment, next_action, audit = run_audit_agent(state["assessment"])
    return {
        "status": "assessed",
        "assessment": assessment,
        "next_action": next_action,
        "audit_trail": audit,
    }


def should_continue(state: InvestigationState) -> str:
    """Route completed investigations toward human review or automated completion."""
    if state.get("next_action") == "human_review":
        return "human_review"
    return END


def build_investigation_graph():
    """Compile the LangGraph workflow for invoice fraud investigation."""
    workflow = StateGraph(InvestigationState)

    workflow.add_node("document", document_agent_node)
    workflow.add_node("vendor", vendor_agent_node)
    workflow.add_node("detect", detect_agent_node)
    workflow.add_node("intel", intel_agent_node)
    workflow.add_node("risk", risk_agent_node)
    workflow.add_node("audit", audit_agent_node)

    workflow.set_entry_point("document")

    workflow.add_edge("document", "vendor")
    workflow.add_edge("document", "detect")
    workflow.add_edge("document", "intel")

    workflow.add_edge("vendor", "risk")
    workflow.add_edge("detect", "risk")
    workflow.add_edge("intel", "risk")

    workflow.add_edge("risk", "audit")
    workflow.add_conditional_edges(
        "audit",
        should_continue,
        {
            "human_review": END,
            END: END,
        },
    )

    return workflow.compile()


# Alias kept for ergonomics and tests
build_graph = build_investigation_graph

# Compiled global graph instance
investigation_graph = build_investigation_graph()
