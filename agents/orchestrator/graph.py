from langgraph.graph import END, START, StateGraph

from agents.orchestrator.state import InvestigationState
from services.detection.rules import assess_demo_invoice


def assess_invoice(state: InvestigationState) -> dict:
    """Run explainable baseline checks; no LLM or external side effects."""
    assessment = assess_demo_invoice(state["request"])
    return {"assessment": assessment, "status": "assessed"}


def build_graph():
    """Create a compiled LangGraph workflow for a synthetic invoice assessment."""
    graph = StateGraph(InvestigationState)
    graph.add_node("assess_invoice", assess_invoice)
    graph.add_edge(START, "assess_invoice")
    graph.add_edge("assess_invoice", END)
    return graph.compile()
