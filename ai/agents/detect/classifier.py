"""Tier-2 text fraud classifier with optional Hugging Face Inference / transformers support."""

import logging
import math
import os
import re
from collections.abc import Callable
from pathlib import Path

import httpx

from backend.core.config import settings
from shared.contracts.risk import MLSignalScore

logger = logging.getLogger(__name__)

# Transparent baseline logistic weights for offline/demo scoring when HF weights are unavailable.
_FRAUD_CUE_WEIGHTS: dict[str, float] = {
    "urgent": 1.1,
    "immediately": 1.0,
    "bank details": 1.5,
    "new bank": 1.6,
    "account changed": 1.7,
    "updated iban": 1.6,
    "wire transfer": 1.2,
    "remit to": 1.1,
    "beneficiary": 0.9,
    "confidential": 0.9,
    "do not call": 1.4,
    "bypass": 1.3,
    "offshore": 1.1,
    "override": 1.1,
}
_LOGISTIC_BIAS = -1.8


def _sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-x))


class FraudTextClassifier:
    """Scores unstructured invoice descriptions or email notes for fraud cues.

    Backends in priority order:
    1. Hugging Face Inference API (when ``HUGGINGFACE_API_KEY`` is set).
    2. Local Hugging Face ``transformers`` pipeline (if ``transformers`` is installed).
    3. Offline calibrated logistic cue scorer (deterministic fallback).
    """

    def __init__(
        self,
        model_name: str | None = None,
        api_key: str | None = None,
        post_fn: Callable[..., httpx.Response] | None = None,
    ) -> None:
        self.model_name = model_name or settings.hf_classification_model
        self.api_key = api_key if api_key is not None else settings.huggingface_api_key
        self._post_fn = post_fn

    def score(self, text: str) -> MLSignalScore:
        """Return fraud probability and matched cues for ``text``."""
        cleaned = text.strip()
        if not cleaned:
            return MLSignalScore(
                model_name=self.model_name,
                backend="skipped-empty-text",
                fraud_probability=0.0,
                label="clean",
                matched_cues=[],
            )

        local_dir = self._local_model_dir()
        if local_dir is not None:
            local_result = self._score_via_local_transformers(cleaned, model_ref=str(local_dir))
            if local_result is not None:
                return local_result

        if self.api_key:
            hf_result = self._score_via_hf_api(cleaned)
            if hf_result is not None:
                return hf_result

        local_result = self._score_via_local_transformers(cleaned)
        if local_result is not None:
            return local_result

        return self._score_offline_logistic(cleaned)

    def _local_model_dir(self) -> Path | None:
        base = Path(os.getenv("HF_HOME", str(Path.home() / ".cache" / "huggingface")))
        candidate = base / "finguard" / self.model_name.replace("/", "--")
        if candidate.is_dir() and any(candidate.iterdir()):
            return candidate
        return None

    def _score_via_hf_api(self, text: str) -> MLSignalScore | None:
        url = f"https://router.huggingface.co/hf-inference/models/{self.model_name}"
        headers = {"Authorization": f"Bearer {self.api_key}"}
        try:
            if self._post_fn is not None:
                response = self._post_fn(url, headers=headers, json={"inputs": text}, timeout=10.0)
            else:  # pragma: no cover - requires live network & token
                response = httpx.post(url, headers=headers, json={"inputs": text}, timeout=10.0)
            response.raise_for_status()
            payload = response.json()
            prob = self._extract_hf_risk_probability(payload)
            return MLSignalScore(
                model_name=self.model_name,
                backend="huggingface-inference-api",
                fraud_probability=round(prob, 4),
                label="suspicious" if prob >= 0.5 else "normal",
                matched_cues=self._find_cues(text),
            )
        except (httpx.HTTPError, ValueError, TypeError) as exc:
            logger.warning("HF inference classification failed, falling back: %s", exc)
            return None

    @staticmethod
    def _extract_hf_risk_probability(payload: object) -> float:
        """Map Hugging Face text-classification output to a fraud-risk probability."""
        candidates = payload[0] if isinstance(payload, list) and payload and isinstance(payload[0], list) else payload
        if not isinstance(candidates, list):
            return 0.0

        scores_by_label: dict[str, float] = {}
        for item in candidates:
            if isinstance(item, dict) and "label" in item and "score" in item:
                scores_by_label[str(item["label"]).lower()] = float(item["score"])

        for key in ("fraud", "suspicious", "negative", "label_1", "high_risk"):
            if key in scores_by_label:
                return max(0.0, min(1.0, scores_by_label[key]))

        # Fallback: if FinBERT returns positive/neutral/negative, treat negative as anomaly signal.
        if "positive" in scores_by_label and len(scores_by_label) > 1:
            return max(0.0, min(1.0, 1.0 - scores_by_label["positive"]))
        return max(scores_by_label.values(), default=0.0)

    def _score_via_local_transformers(
        self,
        text: str,
        model_ref: str | None = None,
    ) -> MLSignalScore | None:
        try:  # pragma: no cover - optional heavy dependency
            from transformers import pipeline

            target = model_ref or self.model_name
            clf = pipeline("text-classification", model=target, top_k=None)
            output = clf(text[:512])
            prob = self._extract_hf_risk_probability(output)
            return MLSignalScore(
                model_name=self.model_name,
                backend="local-transformers",
                fraud_probability=round(prob, 4),
                label="suspicious" if prob >= 0.5 else "normal",
                matched_cues=self._find_cues(text),
            )
        except (ImportError, OSError, RuntimeError, ValueError) as exc:
            logger.debug("Local transformers classification unavailable: %s", exc)
            return None

    def _score_offline_logistic(self, text: str) -> MLSignalScore:
        cues = self._find_cues(text)
        logit = _LOGISTIC_BIAS + sum(_FRAUD_CUE_WEIGHTS[c] for c in cues)
        prob = round(_sigmoid(logit), 4)
        return MLSignalScore(
            model_name="offline-bec-logistic-v1",
            backend="offline-lexical-logistic",
            fraud_probability=prob,
            label="suspicious" if prob >= 0.5 else "normal",
            matched_cues=cues,
        )

    @staticmethod
    def _find_cues(text: str) -> list[str]:
        lowered = re.sub(r"\s+", " ", text.lower())
        return [cue for cue in _FRAUD_CUE_WEIGHTS if cue in lowered]
