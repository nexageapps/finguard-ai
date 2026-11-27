import gradio as gr
from fastapi import FastAPI

from apps.demo import demo
from packages.contracts.health import HealthResponse
from packages.contracts.risk import DemoAssessmentRequest, RiskAssessment
from services.detection.rules import assess_demo_invoice

app = FastAPI(
    title="FinGuard AI API",
    version="0.1.0",
    description="Evidence-led invoice fraud investigation scaffold using synthetic demo data.",
)


@app.get("/health", response_model=HealthResponse, tags=["Operations"])
def health() -> HealthResponse:
    return HealthResponse(status="ok", service="finguard-api")


@app.post("/v1/demo/assessments", response_model=RiskAssessment, tags=["Demonstration"])
def create_demo_assessment(request: DemoAssessmentRequest) -> RiskAssessment:
    """Run deterministic demo checks over synthetic invoice fields."""
    return assess_demo_invoice(request)


# Keep the API endpoints available while serving the interactive demo at /.
app = gr.mount_gradio_app(app, demo, path="/")
