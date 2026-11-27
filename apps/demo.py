import gradio as gr

from packages.contracts.risk import DemoAssessmentRequest
from services.detection.rules import assess_demo_invoice


def run_demo(
    invoice_reference: str,
    supplier_id: str,
    invoice_amount: float,
    purchase_order_amount: float,
    bank_account_changed: bool,
    duplicate_reference: bool,
) -> tuple[str, str, str]:
    try:
        request = DemoAssessmentRequest(
            invoice_reference=invoice_reference,
            supplier_id=supplier_id,
            invoice_amount=invoice_amount,
            purchase_order_amount=purchase_order_amount,
            bank_account_changed=bank_account_changed,
            duplicate_reference=duplicate_reference,
        )
        result = assess_demo_invoice(request)
        signals = (
            "\n".join(
                f"- **{item.code}** ({item.severity}): {item.explanation}"
                for item in result.signals
            )
            if result.signals
            else "No demonstration rules were triggered."
        )
        summary = (
            f"### {result.risk_level.upper()} RISK — demo score {result.score}/100\n"
            f"**Case:** {result.case_id}\n\n{result.recommendation}"
        )
        return summary, signals, result.decision_boundary
    except (TypeError, ValueError) as exc:
        return "### Unable to assess this example", str(exc), "Use synthetic data only."


with gr.Blocks(title="FinGuard AI | Finance Fraud Investigation") as demo:
    gr.Markdown(
        """
        # FinGuard AI
        ### Agentic finance fraud intelligence and invoice investigation

        Explore how invoice, purchase-order and supplier-change signals can be
        combined into an explainable investigation. This public demonstration
        uses synthetic data and deterministic example rules.
        """
    )
    with gr.Row():
        with gr.Column(scale=1):
            gr.Markdown("### Invoice investigation")
            invoice_reference = gr.Textbox(value="SYN-INV-2026-001", label="Invoice reference")
            supplier_id = gr.Textbox(value="SYN-SUP-001", label="Supplier ID")
            invoice_amount = gr.Number(value=1250, minimum=0.01, label="Invoice amount (NZD)")
            po_amount = gr.Number(value=1000, minimum=0.01, label="Purchase order amount (NZD)")
            bank_changed = gr.Checkbox(label="Supplier bank details changed", value=False)
            duplicate = gr.Checkbox(label="Possible duplicate invoice", value=False)
            assess = gr.Button("Run investigation", variant="primary")
        with gr.Column(scale=1):
            gr.Markdown("### Investigation result")
            summary = gr.Markdown("Submit a synthetic invoice example to begin.")
            signals = gr.Markdown()
            boundary = gr.Markdown()
    assess.click(
        fn=run_demo,
        inputs=[
            invoice_reference,
            supplier_id,
            invoice_amount,
            po_amount,
            bank_changed,
            duplicate,
        ],
        outputs=[summary, signals, boundary],
    )
    gr.Markdown(
        """
        ---
        **Important:** This is a portfolio prototype, not a validated fraud model.
        A risk signal is not proof of fraud. Do not enter real invoices, personal
        information, supplier records or bank details. Never use this demo to
        approve, reject, hold or release a payment.
        """
    )
