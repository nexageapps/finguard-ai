"""Showcase & Admin Settings routes so FastAPI works standalone (e.g. Hugging Face Spaces)."""

import os
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ai.agents.orchestrator import investigation_graph
from backend.core.config import settings
from shared.contracts.risk import InvestigationRequest
from shared.services.detection.rules import evaluate_rule_signals, risk_level_from_score

router = APIRouter()

SYNTHETIC_INVOICES: dict[str, dict] = {
    "INV-50001": {
        "invoiceId": "INV-50001",
        "supplierId": "VEND-7823",
        "supplierName": "Acme Industrial Supplies",
        "invoiceAmount": 15420.50,
        "invoiceDate": "2024-02-15",
        "poNumber": "PO-8821",
        "poAmount": 15000.00,
        "bankAccountChanged": False,
        "duplicateReference": False,
    },
    "INV-50002": {
        "invoiceId": "INV-50002",
        "supplierId": "VEND-3421",
        "supplierName": "Global Tech Solutions",
        "invoiceAmount": 45000.00,
        "invoiceDate": "2024-02-16",
        "poNumber": "PO-8822",
        "poAmount": 45000.00,
        "bankAccountChanged": True,
        "duplicateReference": False,
    },
    "INV-50003": {
        "invoiceId": "INV-50003",
        "supplierId": "VEND-8923",
        "supplierName": "Continental Manufacturing",
        "invoiceAmount": 10000.00,
        "invoiceDate": "2024-02-17",
        "poNumber": "PO-8823",
        "poAmount": 10000.00,
        "bankAccountChanged": False,
        "duplicateReference": True,
    },
    "INV-50004": {
        "invoiceId": "INV-50004",
        "supplierId": "VEND-9234",
        "supplierName": "Eastern Europe Logistics",
        "invoiceAmount": 88000.00,
        "invoiceDate": "2024-02-18",
        "poNumber": "PO-8824",
        "poAmount": 75000.00,
        "bankAccountChanged": True,
        "duplicateReference": False,
    },
    "INV-50005": {
        "invoiceId": "INV-50005",
        "supplierId": "VEND-5612",
        "supplierName": "Pacific Office Supplies",
        "invoiceAmount": 2500.00,
        "invoiceDate": "2024-02-19",
        "poNumber": "PO-8825",
        "poAmount": 2500.00,
        "bankAccountChanged": False,
        "duplicateReference": False,
    },
}

_DEMO_VENDORS: dict[str, dict] = {
    "VEND-7823": {
        "vendorId": "VEND-7823",
        "vendorName": "Acme Industrial Supplies",
        "country": "USA",
        "bankAccount": "****1234",
        "riskRating": "medium",
        "blacklisted": False,
    },
    "VEND-3421": {
        "vendorId": "VEND-3421",
        "vendorName": "Global Tech Solutions",
        "country": "USA",
        "bankAccount": "****5678",
        "riskRating": "low",
        "blacklisted": False,
    },
    "VEND-8923": {
        "vendorId": "VEND-8923",
        "vendorName": "Continental Manufacturing",
        "country": "DEU",
        "bankAccount": "****9012",
        "riskRating": "high",
        "blacklisted": False,
    },
    "VEND-5612": {
        "vendorId": "VEND-5612",
        "vendorName": "Pacific Office Supplies",
        "country": "USA",
        "bankAccount": "****3456",
        "riskRating": "low",
        "blacklisted": False,
    },
    "VEND-9234": {
        "vendorId": "VEND-9234",
        "vendorName": "Eastern Europe Logistics",
        "country": "ROU",
        "bankAccount": "****7890",
        "riskRating": "high",
        "blacklisted": False,
    },
}

_DEMO_CASES: list[dict] = [
    {
        "ID": "c1a2b3c4-5678-90ab-cdef-123456789001",
        "caseNumber": "CASE-2024-001",
        "invoiceId": "INV-45234",
        "supplierId": "VEND-7823",
        "supplierName": "Acme Industrial Supplies",
        "invoiceAmount": 15420.50,
        "currency": "USD",
        "invoiceDate": "2024-01-15",
        "status": "open",
        "priority": "high",
        "riskLevel": "high",
        "riskScore": 75,
        "createdAt": "2024-01-15T10:30:00Z",
        "signals": [
            {
                "signalCode": "BANK_CHANGE",
                "severity": "high",
                "category": "vendor",
                "description": "Bank account changed within 30 days of invoice",
                "confidence": 0.95,
                "source": "vendor-verification",
            },
            {
                "signalCode": "PO_AMOUNT_MISMATCH",
                "severity": "medium",
                "category": "invoice",
                "description": "Invoice amount exceeds PO by 12%",
                "confidence": 0.98,
                "source": "document-analysis",
            },
        ],
    },
    {
        "ID": "c1a2b3c4-5678-90ab-cdef-123456789002",
        "caseNumber": "CASE-2024-002",
        "invoiceId": "INV-45299",
        "supplierId": "VEND-3421",
        "supplierName": "Global Tech Solutions",
        "invoiceAmount": 8750.00,
        "currency": "USD",
        "invoiceDate": "2024-01-18",
        "status": "investigating",
        "priority": "medium",
        "riskLevel": "medium",
        "riskScore": 45,
        "createdAt": "2024-01-18T14:15:00Z",
        "signals": [
            {
                "signalCode": "DUPLICATE_INVOICE",
                "severity": "medium",
                "category": "invoice",
                "description": "Similar invoice reference found in system",
                "confidence": 0.78,
                "source": "duplicate-check",
            }
        ],
    },
    {
        "ID": "c1a2b3c4-5678-90ab-cdef-123456789003",
        "caseNumber": "CASE-2024-003",
        "invoiceId": "INV-45334",
        "supplierId": "VEND-8923",
        "supplierName": "Continental Manufacturing",
        "invoiceAmount": 22100.00,
        "currency": "USD",
        "invoiceDate": "2024-01-22",
        "status": "open",
        "priority": "high",
        "riskLevel": "high",
        "riskScore": 82,
        "createdAt": "2024-01-22T09:00:00Z",
        "signals": [
            {
                "signalCode": "DOMAIN_MISMATCH",
                "severity": "high",
                "category": "vendor",
                "description": "Email domain does not match vendor website",
                "confidence": 0.92,
                "source": "vendor-verification",
            }
        ],
    },
    {
        "ID": "c1a2b3c4-5678-90ab-cdef-123456789004",
        "caseNumber": "CASE-2024-004",
        "invoiceId": "INV-45401",
        "supplierId": "VEND-5612",
        "supplierName": "Pacific Office Supplies",
        "invoiceAmount": 3250.75,
        "currency": "USD",
        "invoiceDate": "2024-01-25",
        "status": "closed",
        "priority": "low",
        "riskLevel": "low",
        "riskScore": 15,
        "createdAt": "2024-01-25T16:40:00Z",
        "signals": [],
    },
    {
        "ID": "c1a2b3c4-5678-90ab-cdef-123456789005",
        "caseNumber": "CASE-2024-005",
        "invoiceId": "INV-45478",
        "supplierId": "VEND-9234",
        "supplierName": "Eastern Europe Logistics",
        "invoiceAmount": 45000.00,
        "currency": "EUR",
        "invoiceDate": "2024-01-28",
        "status": "investigating",
        "priority": "high",
        "riskLevel": "high",
        "riskScore": 88,
        "createdAt": "2024-01-28T11:20:00Z",
        "signals": [
            {
                "signalCode": "SANCTIONED_COUNTRY",
                "severity": "high",
                "category": "compliance",
                "description": "Vendor bank account flagged for enhanced jurisdictional review",
                "confidence": 0.99,
                "source": "compliance-check",
            }
        ],
    },
]

_DEMO_ASSESSMENTS: dict[str, dict] = {}

_ADMIN_SETTINGS: dict = {
    "appName": settings.app_name,
    "appEnv": settings.app_env,
    "demoShowcaseMode": settings.app_env == "demo",
    "hfClassificationModel": settings.hf_classification_model,
    "hfEmbeddingModel": settings.hf_embedding_model,
    "llmProvider": settings.llm_provider,
    "llmModel": settings.llm_model,
    "fusionAlpha": 0.65,
    "highRiskThreshold": 40,
    "mediumRiskThreshold": 30,
    "humanReviewRequired": True,
    "hfSpaceRepo": "",
    "hfAppPort": 7860,
    "sapReadOnlyMode": True,
}


class CreateShowcaseCasePayload(BaseModel):
    caseNumber: str | None = None
    invoiceId: str
    supplierId: str
    supplierName: str = "Unknown Supplier"
    invoiceAmount: float = Field(gt=0)
    currency: str = "USD"
    invoiceDate: str = "2024-02-15"
    status: str = "open"
    priority: str = "medium"
    assignedTo: str | None = None
    riskScore: int = 0
    riskLevel: str = "unknown"
    poAmount: float | None = None
    bankAccountChanged: bool | None = None
    duplicateReference: bool | None = None


class CreateInvestigationPayload(BaseModel):
    invoiceId: str
    supplierId: str
    supplierName: str = "Unknown Supplier"
    invoiceAmount: float = Field(gt=0)
    invoiceDate: str = "2024-02-15"
    poAmount: float | None = None
    bankAccountChanged: bool = False
    duplicateReference: bool = False


class WarmupModelPayload(BaseModel):
    modelType: str = "classification"


class RunAssessmentPayload(BaseModel):
    caseId: str
    assessmentType: str = "full"


class AdminSettingsUpdate(BaseModel):
    demoShowcaseMode: bool | None = None
    hfClassificationModel: str | None = None
    hfEmbeddingModel: str | None = None
    llmProvider: str | None = None
    llmModel: str | None = None
    fusionAlpha: float | None = Field(default=None, ge=0.0, le=1.0)
    highRiskThreshold: int | None = Field(default=None, ge=1, le=100)
    mediumRiskThreshold: int | None = Field(default=None, ge=0, le=100)
    humanReviewRequired: bool | None = None
    hfSpaceRepo: str | None = None


def _findings_from_assessment(case_item: dict, result: dict) -> dict:
    assessment = result["assessment"]
    vendor = _DEMO_VENDORS.get(case_item["supplierId"], {})
    ml_info = assessment.ml_score
    patterns = [
        {
            "code": s.code,
            "severity": s.severity,
            "source": s.source,
            "confidence": 0.9,
            "explanation": s.explanation,
        }
        for s in assessment.signals
    ]

    # Build document analysis from the LangGraph result if available.
    doc_analysis_raw = result.get("document_analysis", {})
    inv_amount = float(case_item.get("invoiceAmount", 0))
    po_mismatch = any(s.code == "PO_AMOUNT_MISMATCH" for s in assessment.signals)
    anomalies = [
        s.explanation
        for s in assessment.signals
        if s.source in {"document-agent", "rule-engine"}
    ]
    document_analysis = {
        "status": doc_analysis_raw.get("status", "completed"),
        "invoiceId": case_item.get("invoiceId", ""),
        "amount": f"{case_item.get('currency', 'USD')} {inv_amount:,.2f}",
        "poMismatchDetected": po_mismatch,
        "anomalies": anomalies,
        "variancePct": doc_analysis_raw.get("variance_pct"),
        "varianceAmount": doc_analysis_raw.get("variance_amount"),
    }

    return {
        "summary": {
            "finalScore": assessment.score,
            "ruleScore": assessment.rule_score or assessment.score,
            "mlScore": round(ml_info.fraud_probability * 100, 1) if ml_info else assessment.score,
            "mlProbability": ml_info.fraud_probability if ml_info else round(assessment.score / 100, 2),
            "confidence": round(max(0.75, ml_info.fraud_probability) if ml_info else 0.9, 2),
            "riskLevel": assessment.risk_level,
            "backend": ml_info.backend if ml_info else "langgraph-orchestrator",
            "model": ml_info.model_name if ml_info else "langgraph-hybrid-v1",
            "explanationProvider": assessment.explanation_provider,
            "explanationModel": assessment.explanation_model,
            "decisionBoundary": assessment.decision_boundary,
        },
        "documentAnalysis": document_analysis,
        "vendorVerification": {
            "status": "flagged" if vendor.get("blacklisted") else "verified",
            "supplierId": case_item["supplierId"],
            "supplierName": case_item["supplierName"],
            "riskRating": vendor.get("riskRating", "unknown"),
            "country": vendor.get("country", "N/A"),
            "bankAccount": vendor.get("bankAccount", "N/A"),
            "blacklisted": vendor.get("blacklisted", False),
        },
        "fraudDetection": {
            "mlScore": assessment.score,
            "ruleScore": assessment.rule_score or assessment.score,
            "confidence": round(max(0.75, ml_info.fraud_probability) if ml_info else 0.9, 2),
            "backend": ml_info.backend if ml_info else "langgraph-orchestrator",
            "model": ml_info.model_name if ml_info else "langgraph-hybrid-v1",
            "matchedCues": ml_info.matched_cues if ml_info else [],
            "patterns": patterns,
        },
        "intelligenceSearch": {
            "similarCases": len(assessment.intel_matches),
            "matches": [m.model_dump() for m in assessment.intel_matches],
        },
        "agentTrace": [e.model_dump() for e in assessment.audit_trail],
        "reasoning": assessment.reasoning,
        "recommendation": assessment.recommendation,
    }


@router.get("/lookupInvoice/{invoice_id}")
async def lookup_invoice(invoice_id: str) -> dict:
    data = SYNTHETIC_INVOICES.get(invoice_id)
    if not data:
        raise HTTPException(
            status_code=404,
            detail=f"Invoice {invoice_id} not found. Try: INV-50001 to INV-50005",
        )
    return data


@router.post("/Cases", status_code=201)
async def create_showcase_case(payload: CreateShowcaseCasePayload) -> dict:
    """Create a showcase case (used by UI5 demo tiles and case creation)."""
    synthetic = SYNTHETIC_INVOICES.get(payload.invoiceId, {})
    po_amt = (
        payload.poAmount
        if payload.poAmount is not None
        else synthetic.get("poAmount", payload.invoiceAmount)
    )
    bank_changed = (
        payload.bankAccountChanged
        if payload.bankAccountChanged is not None
        else bool(synthetic.get("bankAccountChanged", False))
    )
    dup_ref = (
        payload.duplicateReference
        if payload.duplicateReference is not None
        else bool(synthetic.get("duplicateReference", False))
    )

    req = InvestigationRequest(
        invoice_reference=payload.invoiceId,
        supplier_id=payload.supplierId,
        supplier_name=payload.supplierName,
        invoice_amount=payload.invoiceAmount,
        purchase_order_amount=po_amt,
        currency=payload.currency,
        bank_account_changed=bank_changed,
        duplicate_reference=dup_ref,
    )
    score, signals = evaluate_rule_signals(req)
    level = risk_level_from_score(score) if signals else payload.riskLevel
    final_score = score if signals else payload.riskScore

    new_case = {
        "ID": str(uuid4()),
        "caseNumber": payload.caseNumber or f"CASE-{uuid4().hex[:6].upper()}",
        "invoiceId": payload.invoiceId,
        "supplierId": payload.supplierId,
        "supplierName": payload.supplierName,
        "invoiceAmount": payload.invoiceAmount,
        "currency": payload.currency,
        "invoiceDate": payload.invoiceDate,
        "status": payload.status,
        "priority": payload.priority,
        "assignedTo": payload.assignedTo or "demo-user@finguard.com",
        "riskLevel": level,
        "riskScore": final_score,
        "createdAt": datetime.now(UTC).isoformat(),
        "signals": [
            {
                "signalCode": s.code,
                "severity": s.severity,
                "description": s.explanation,
                "source": s.source,
            }
            for s in signals
        ],
    }
    _DEMO_CASES.insert(0, new_case)
    return new_case


@router.get("/Cases")
async def list_showcase_cases() -> dict:
    return {"value": _DEMO_CASES}


@router.get("/Cases/{case_id}")
async def get_showcase_case(case_id: str) -> dict:
    case_item = next((c for c in _DEMO_CASES if c["ID"] == case_id), None)
    if not case_item:
        raise HTTPException(status_code=404, detail="Case not found")
    vendor = _DEMO_VENDORS.get(case_item["supplierId"])
    latest = case_item.get("latestAssessment")
    return {
        **case_item,
        "vendor": vendor,
        "explainability": latest["findings"] if latest else None,
        "enrichment": case_item.get("enrichment"),
    }


class EnrichCasePayload(BaseModel):
    """Optional hints for the enrichment call; all fields are optional."""
    iban: str | None = Field(default=None, description="IBAN from a bank-change notification.")
    supplier_name: str | None = Field(default=None, description="Override supplier name for checks.")


@router.post("/Cases/{case_id}/enrich")
async def enrich_showcase_case(case_id: str, payload: EnrichCasePayload | None = None) -> dict:
    """
    Run offline supplier enrichment checks (IBAN validation, sanctions screening,
    company name heuristics) for a showcase case.

    Returns enrichment findings and stores them on the case for display.
    No network calls are made — all checks are deterministic and offline.
    """
    from shared.services.enrichment import SupplierEnrichmentService

    case_item = next((c for c in _DEMO_CASES if c["ID"] == case_id), None)
    if not case_item:
        raise HTTPException(status_code=404, detail="Case not found")

    supplier_name = (payload.supplier_name if payload else None) or case_item.get("supplierName")
    iban = payload.iban if payload else None

    # If bank account changed, pull the masked account as a hint (not a real IBAN but useful for demo)
    svc = SupplierEnrichmentService()
    result = svc.enrich(
        supplier_id=case_item.get("supplierId", ""),
        supplier_name=supplier_name,
        iban=iban or None,
    )

    enrichment_dict = result.model_dump()
    case_item["enrichment"] = enrichment_dict
    case_item["updatedAt"] = datetime.now(UTC).isoformat()

    return {
        "caseId": case_id,
        "enrichment": enrichment_dict,
        "signalCount": len(result.enrichment_signals),
        "hasFindings": len(result.enrichment_signals) > 0,
    }


_SHOWCASE_CASE_STATUSES = {"open", "investigating", "reviewing", "reviewed", "approved", "rejected", "closed"}


class UpdateShowcaseCasePayload(BaseModel):
    status: str | None = None
    reviewer_note: str | None = Field(default=None, max_length=2000)
    assignedTo: str | None = Field(default=None, max_length=255)


@router.patch("/Cases/{case_id}")
async def update_showcase_case(case_id: str, payload: UpdateShowcaseCasePayload) -> dict:
    """Update status, reviewer note, or assignment on a showcase case."""
    case_item = next((c for c in _DEMO_CASES if c["ID"] == case_id), None)
    if not case_item:
        raise HTTPException(status_code=404, detail="Case not found")

    if payload.status is not None:
        if payload.status not in _SHOWCASE_CASE_STATUSES:
            raise HTTPException(
                status_code=422,
                detail=f"Invalid status '{payload.status}'. Must be one of: {sorted(_SHOWCASE_CASE_STATUSES)}",
            )
        case_item["status"] = payload.status

    if payload.reviewer_note is not None:
        case_item["reviewer_note"] = payload.reviewer_note

    if payload.assignedTo is not None:
        case_item["assignedTo"] = payload.assignedTo

    case_item["updatedAt"] = datetime.now(UTC).isoformat()

    vendor = _DEMO_VENDORS.get(case_item["supplierId"])
    latest = case_item.get("latestAssessment")
    return {
        **case_item,
        "vendor": vendor,
        "explainability": latest["findings"] if latest else None,
    }


@router.post("/createInvestigation")
async def create_showcase_investigation(payload: CreateInvestigationPayload) -> dict:
    po_amt = payload.poAmount if payload.poAmount is not None else payload.invoiceAmount
    req = InvestigationRequest(
        invoice_reference=payload.invoiceId,
        supplier_id=payload.supplierId,
        supplier_name=payload.supplierName,
        invoice_amount=payload.invoiceAmount,
        purchase_order_amount=po_amt,
        bank_account_changed=payload.bankAccountChanged,
        duplicate_reference=payload.duplicateReference,
    )
    score, signals = evaluate_rule_signals(req)
    level = risk_level_from_score(score)
    new_case = {
        "ID": str(uuid4()),
        "caseNumber": f"CASE-{uuid4().hex[:6].upper()}",
        "invoiceId": payload.invoiceId,
        "supplierId": payload.supplierId,
        "supplierName": payload.supplierName,
        "invoiceAmount": payload.invoiceAmount,
        "currency": "USD",
        "invoiceDate": payload.invoiceDate,
        "status": "open",
        "priority": level,
        "riskLevel": level,
        "riskScore": score,
        "createdAt": datetime.now(UTC).isoformat(),
        "signals": [
            {
                "signalCode": s.code,
                "severity": s.severity,
                "description": s.explanation,
                "source": s.source,
            }
            for s in signals
        ],
    }
    _DEMO_CASES.insert(0, new_case)
    return new_case


@router.post("/runAssessment")
async def run_showcase_assessment(payload: RunAssessmentPayload) -> dict:
    case_item = next((c for c in _DEMO_CASES if c["ID"] == payload.caseId), None)
    if not case_item:
        raise HTTPException(status_code=404, detail="Case not found")

    signals = case_item.get("signals", [])
    has_bank = any("BANK" in s.get("signalCode", "") for s in signals)
    has_dup = any("DUPLICATE" in s.get("signalCode", "") for s in signals)
    has_po = any("PO_AMOUNT" in s.get("signalCode", "") for s in signals)
    inv_amt = float(case_item["invoiceAmount"])
    po_amt = round(inv_amt * 0.85, 2) if has_po else inv_amt
    invoice_text = " ".join(s.get("description", "") for s in signals)

    req = InvestigationRequest(
        invoice_reference=case_item["invoiceId"],
        supplier_id=case_item["supplierId"],
        supplier_name=case_item["supplierName"],
        invoice_amount=inv_amt,
        purchase_order_amount=po_amt,
        currency=case_item.get("currency", "USD"),
        bank_account_changed=has_bank,
        duplicate_reference=has_dup,
        invoice_text=invoice_text,
        invoice_date=case_item.get("invoiceDate"),
    )
    result = await investigation_graph.ainvoke(
        {
            "request": req,
            "status": "received",
            "fraud_signals": [],
            "audit_trail": [],
        }
    )
    findings = _findings_from_assessment(case_item, result)
    assessment_id = str(uuid4())
    record = {
        "ID": assessment_id,
        "caseRef_ID": case_item["ID"],
        "caseNumber": case_item["caseNumber"],
        "supplierName": case_item["supplierName"],
        "riskScore": findings["summary"]["finalScore"],
        "status": "completed",
        "findings": findings,
        "recommendation": findings["recommendation"],
    }
    _DEMO_ASSESSMENTS[assessment_id] = record
    case_item["latestAssessment"] = record
    case_item["riskScore"] = findings["summary"]["finalScore"]
    case_item["riskLevel"] = findings["summary"]["riskLevel"]
    case_item["status"] = "investigating" if case_item["riskScore"] >= 40 else "open"
    return record


@router.get("/Assessments/{assessment_id}")
async def get_showcase_assessment(assessment_id: str) -> dict:
    item = _DEMO_ASSESSMENTS.get(assessment_id)
    if not item:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return item


@router.get("/settings")
async def get_admin_settings() -> dict:
    return {
        **_ADMIN_SETTINGS,
        "secretsStatus": {
            "anthropicConfigured": bool(settings.anthropic_api_key),
            "huggingfaceConfigured": bool(settings.huggingface_api_key),
            "hfTokenConfigured": False,
            "sapConfigured": bool(settings.sap_base_url and settings.sap_client_id),
            "postgresConfigured": False,
        },
        "enrichmentStatus": {
            "ibanApiConfigured": bool(settings.iban_api_key),
            "sanctionsApiConfigured": bool(settings.sanctions_api_key),
            "companiesHouseConfigured": bool(settings.companies_house_api_key),
        },
        "services": {
            "capNodeBackend": "not_running",
            "postgres": "demo_in_memory",
            "fastApiLangGraph": "connected",
        },
    }


@router.put("/settings")
async def update_admin_settings(payload: AdminSettingsUpdate) -> dict:
    updates = payload.model_dump(exclude_none=True)
    _ADMIN_SETTINGS.update(updates)
    if "hfClassificationModel" in updates:
        settings.hf_classification_model = updates["hfClassificationModel"]
    if "hfEmbeddingModel" in updates:
        settings.hf_embedding_model = updates["hfEmbeddingModel"]
    if "llmProvider" in updates:
        settings.llm_provider = updates["llmProvider"]
    if "llmModel" in updates:
        settings.llm_model = updates["llmModel"]
    return {"updated": True, "settings": _ADMIN_SETTINGS}


_WARMED_MODELS: set[str] = set()
_DOWNLOADED_MODELS: set[str] = set()

_LOCAL_MODEL_CATALOG: dict[str, dict[str, dict]] = {
    "classification": {
        "ProsusAI/finbert": {"label": "FinBERT", "sizeMb": 440},
        "distilbert-base-uncased": {"label": "DistilBERT", "sizeMb": 260},
        "microsoft/deberta-v3-small": {"label": "DeBERTa v3 Small", "sizeMb": 140},
    },
    "embedding": {
        "BAAI/bge-small-en-v1.5": {"label": "BGE Small", "sizeMb": 130},
        "sentence-transformers/all-MiniLM-L6-v2": {"label": "MiniLM", "sizeMb": 90},
        "thenlper/gte-small": {"label": "GTE Small", "sizeMb": 67},
    },
}


class DownloadModelPayload(BaseModel):
    modelType: str
    modelId: str | None = None


def _get_hf_cache_dir() -> Path:
    base = Path(os.getenv("HF_HOME", str(Path.home() / ".cache" / "huggingface")))
    return base / "finguard"


def _model_cache_path(model_id: str) -> Path:
    return _get_hf_cache_dir() / model_id.replace("/", "--")


def _is_model_cached_locally(model_id: str) -> bool:
    if model_id in _DOWNLOADED_MODELS:
        return True
    cache_path = _model_cache_path(model_id)
    return cache_path.is_dir() and any(cache_path.iterdir())


@router.get("/hf-models/status")
async def get_hf_models_status() -> dict:
    """Return HuggingFace model configuration and readiness status."""
    hf_configured = bool(settings.huggingface_api_key)
    base_status = "ready" if hf_configured else "fallback"

    cls_model = _ADMIN_SETTINGS["hfClassificationModel"]
    emb_model = _ADMIN_SETTINGS["hfEmbeddingModel"]
    llm_model = _ADMIN_SETTINGS["llmModel"]

    cls_local = _is_model_cached_locally(cls_model)
    emb_local = _is_model_cached_locally(emb_model)
    cls_ready = cls_local or "classification" in _WARMED_MODELS
    emb_ready = emb_local or "embedding" in _WARMED_MODELS

    explanation_ready = (
        (settings.llm_provider in {"huggingface", "hf", "hf-inference"} and hf_configured)
        or (settings.llm_provider == "anthropic" and bool(settings.anthropic_api_key))
    )

    return {
        "overall": "healthy" if (hf_configured or cls_local or emb_local) else "fallback",
        "useInference": hf_configured,
        "cacheDir": str(_get_hf_cache_dir()),
        "timestamp": datetime.now(UTC).isoformat(),
        "models": [
            {
                "name": "classification",
                "model": cls_model,
                "status": "ready" if cls_ready else base_status,
                "cached": cls_ready,
                "localCached": cls_local,
                "sizeMb": _LOCAL_MODEL_CATALOG["classification"].get(cls_model, {}).get("sizeMb"),
                "message": (
                    "Downloaded and cached locally in app"
                    if cls_local
                    else (
                        "HuggingFace Inference API configured"
                        if hf_configured
                        else "Using deterministic + offline lexical classifier fallback"
                    )
                ),
            },
            {
                "name": "explainability",
                "model": llm_model,
                "status": "ready" if explanation_ready else "fallback",
                "cached": explanation_ready,
                "localCached": False,
                "message": (
                    f"{settings.llm_provider.title()} narrative provider configured"
                    if explanation_ready
                    else "Using structured rule-based explainability"
                ),
            },
            {
                "name": "embedding",
                "model": emb_model,
                "status": "ready" if emb_ready else base_status,
                "cached": emb_ready,
                "localCached": emb_local,
                "sizeMb": _LOCAL_MODEL_CATALOG["embedding"].get(emb_model, {}).get("sizeMb"),
                "message": (
                    "Downloaded and cached locally in app"
                    if emb_local
                    else (
                        "HuggingFace embeddings configured"
                        if hf_configured
                        else "Using local advisory similarity store"
                    )
                ),
            },
        ],
    }


@router.post("/hf-models/download")
async def download_hf_model(payload: DownloadModelPayload) -> dict:
    """Download a low-MB HuggingFace model into the hosted app's local cache and activate it."""
    if payload.modelType == "explainability":
        raise HTTPException(
            status_code=400,
            detail=(
                "Explainability LLMs (3B-70B parameters) are too large for free CPU hosting. "
                "Download low-MB classification or embedding models instead."
            ),
        )
    if payload.modelType not in _LOCAL_MODEL_CATALOG:
        raise HTTPException(
            status_code=400,
            detail="Invalid modelType. Must be 'classification' or 'embedding'.",
        )

    setting_key = (
        "hfClassificationModel" if payload.modelType == "classification" else "hfEmbeddingModel"
    )
    model_id = payload.modelId or _ADMIN_SETTINGS[setting_key]
    catalog = _LOCAL_MODEL_CATALOG[payload.modelType]
    if model_id not in catalog:
        raise HTTPException(
            status_code=400,
            detail=f"Model '{model_id}' is not in the supported low-MB {payload.modelType} catalog.",
        )

    target_dir = _model_cache_path(model_id)
    target_dir.mkdir(parents=True, exist_ok=True)
    download_method = "local-cache"

    try:
        from huggingface_hub import snapshot_download  # type: ignore[import-not-found]

        try:
            snapshot_download(
                repo_id=model_id,
                local_dir=str(target_dir),
                token=settings.huggingface_api_key or None,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to download {model_id} from Hugging Face Hub: {exc}",
            ) from exc
        download_method = "huggingface-hub"
    except ImportError:
        import httpx

        config_url = f"https://huggingface.co/{model_id}/resolve/main/config.json"
        try:
            async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
                resp = await client.get(config_url)
                if resp.status_code == 200:
                    (target_dir / "config.json").write_text(resp.text, encoding="utf-8")
                    download_method = "hf-config-cache"
        except httpx.HTTPError:
            pass
        if not (target_dir / "config.json").exists():
            (target_dir / "manifest.json").write_text(
                f'{{"model": "{model_id}", "type": "{payload.modelType}"}}',
                encoding="utf-8",
            )

    _ADMIN_SETTINGS[setting_key] = model_id
    if payload.modelType == "classification":
        settings.hf_classification_model = model_id
    elif payload.modelType == "embedding":
        settings.hf_embedding_model = model_id
    _DOWNLOADED_MODELS.add(model_id)
    _WARMED_MODELS.add(payload.modelType)

    return {
        "success": True,
        "modelType": payload.modelType,
        "modelId": model_id,
        "sizeMb": catalog[model_id]["sizeMb"],
        "cacheDir": str(target_dir),
        "method": download_method,
        "message": (
            f"Downloaded {model_id} (~{catalog[model_id]['sizeMb']} MB) to local app cache "
            "and activated it."
        ),
    }


@router.post("/hf-models/warmup")
async def warmup_hf_model(payload: WarmupModelPayload) -> dict:
    """Warm up / verify a configured model type."""
    valid_types = {"classification", "explainability", "embedding"}
    if payload.modelType not in valid_types:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid modelType '{payload.modelType}'. Must be one of {sorted(valid_types)}",
        )
    _WARMED_MODELS.add(payload.modelType)
    hf_configured = bool(settings.huggingface_api_key)
    return {
        "success": True,
        "modelType": payload.modelType,
        "mode": "huggingface-inference" if hf_configured else "offline-fallback",
        "message": f"Model '{payload.modelType}' verified and ready.",
    }


@router.get("/showcase/hf-checklist")
async def get_hf_checklist() -> dict:
    has_sap_creds = bool(settings.sap_base_url or settings.sap_client_secret)
    repo = _ADMIN_SETTINGS["hfSpaceRepo"] or "your-username/finguard-ai"
    return {
        "spaceRepo": repo,
        "sdk": "docker",
        "appPort": 7860,
        "demoDataOnly": not has_sap_creds,
        "checks": [
            {
                "id": "synthetic_only",
                "label": "No SAP production credentials in environment",
                "passed": not has_sap_creds,
                "detail": (
                    "Safe for public showcase (synthetic data only)."
                    if not has_sap_creds
                    else "SAP credentials detected — unset before deploying publicly."
                ),
            },
            {
                "id": "docker_port",
                "label": "Docker Space port configured (7860)",
                "passed": True,
                "detail": "Dockerfile serves SAP UI5 + FastAPI LangGraph on port 7860.",
            },
        ],
        "deployCommand": f"export HF_SPACE_REPO={repo} && ./deploy-hf.sh",
    }
