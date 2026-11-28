"""
LangGraph orchestrator for fraud investigation workflow.
Coordinates multiple specialist agents to investigate invoices.
"""

from typing import TypedDict, Annotated, Sequence
from operator import add

from langgraph.graph import StateGraph, END
from langchain_core.messages import BaseMessage


class InvestigationState(TypedDict):
    """State for fraud investigation workflow."""
    invoice_id: str
    supplier_id: str
    messages: Annotated[Sequence[BaseMessage], add]
    document_analysis: dict
    vendor_verification: dict
    fraud_signals: list
    risk_assessment: dict
    intel_findings: list
    audit_trail: list
    next_action: str


def document_agent_node(state: InvestigationState) -> InvestigationState:
    """
    Document extraction agent.
    Extracts and validates invoice fields, compares with PO.
    """
    # TODO: Implement document extraction using LangChain
    print(f"[Document Agent] Processing invoice {state['invoice_id']}")
    state["document_analysis"] = {
        "status": "completed",
        "fields_extracted": True,
    }
    return state


def vendor_agent_node(state: InvestigationState) -> InvestigationState:
    """
    Vendor verification agent.
    Checks supplier identity, bank changes, domain verification.
    """
    # TODO: Implement vendor verification
    print(f"[Vendor Agent] Verifying supplier {state['supplier_id']}")
    state["vendor_verification"] = {
        "status": "verified",
        "risk_indicators": [],
    }
    return state


def detect_agent_node(state: InvestigationState) -> InvestigationState:
    """
    Fraud detection agent.
    Runs deterministic rules and ML anomaly detection.
    """
    # TODO: Implement fraud detection
    print(f"[Detect Agent] Running fraud checks")
    state["fraud_signals"] = []
    return state


def intel_agent_node(state: InvestigationState) -> InvestigationState:
    """
    Intelligence agent.
    Searches vector database for similar fraud patterns.
    """
    # TODO: Implement intelligence search
    print(f"[Intel Agent] Searching fraud intelligence")
    state["intel_findings"] = []
    return state


def risk_agent_node(state: InvestigationState) -> InvestigationState:
    """
    Risk assessment agent.
    Synthesizes all findings into explainable risk score.
    """
    # TODO: Implement risk assessment with LLM
    print(f"[Risk Agent] Computing risk assessment")
    state["risk_assessment"] = {
        "risk_level": "low",
        "confidence": 0.85,
        "reasoning": "No significant fraud indicators detected",
    }
    return state


def audit_agent_node(state: InvestigationState) -> InvestigationState:
    """
    Audit agent.
    Records investigation timeline and provenance.
    """
    # TODO: Implement audit logging
    print(f"[Audit Agent] Recording audit trail")
    state["audit_trail"].append({
        "action": "investigation_completed",
        "timestamp": "2024-01-01T00:00:00Z",
    })
    return state


def should_continue(state: InvestigationState) -> str:
    """Router function to determine next step."""
    if state.get("next_action") == "human_review":
        return "human_review"
    return END


def build_investigation_graph() -> StateGraph:
    """
    Build the LangGraph workflow for fraud investigation.
    
    Flow:
    1. Document extraction
    2. Vendor verification (parallel)
    3. Fraud detection (parallel)
    4. Intelligence search (parallel)
    5. Risk assessment (synthesizes all above)
    6. Audit logging
    7. Human review checkpoint (if high risk)
    """
    workflow = StateGraph(InvestigationState)
    
    # Add nodes
    workflow.add_node("document", document_agent_node)
    workflow.add_node("vendor", vendor_agent_node)
    workflow.add_node("detect", detect_agent_node)
    workflow.add_node("intel", intel_agent_node)
    workflow.add_node("risk", risk_agent_node)
    workflow.add_node("audit", audit_agent_node)
    
    # Define workflow edges
    workflow.set_entry_point("document")
    
    # After document extraction, run vendor, detect, and intel in parallel
    workflow.add_edge("document", "vendor")
    workflow.add_edge("document", "detect")
    workflow.add_edge("document", "intel")
    
    # All parallel agents converge to risk assessment
    workflow.add_edge("vendor", "risk")
    workflow.add_edge("detect", "risk")
    workflow.add_edge("intel", "risk")
    
    # Risk assessment triggers audit
    workflow.add_edge("risk", "audit")
    
    # Audit determines if human review needed
    workflow.add_conditional_edges(
        "audit",
        should_continue,
        {
            "human_review": END,  # Requires manual approval
            END: END,
        }
    )
    
    return workflow.compile()


# Global graph instance
investigation_graph = build_investigation_graph()
