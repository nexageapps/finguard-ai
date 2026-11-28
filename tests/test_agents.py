"""Tests for Tier-2 Hugging Face classifier integration and semantic intel retrieval."""

import httpx

from ai.agents.detect.classifier import FraudTextClassifier
from shared.services.vectorstore import AdvisoryStore


def test_offline_classifier_flags_bec_language() -> None:
    clf = FraudTextClassifier(api_key="")
    res = clf.score("Urgent: updated iban, remit to new bank details and do not call.")
    assert res.backend == "offline-lexical-logistic"
    assert res.fraud_probability >= 0.75
    assert res.label == "suspicious"
    assert "new bank" in res.matched_cues


def test_hf_inference_api_response_parsing() -> None:
    def fake_post(url: str, headers: dict, json: dict, timeout: float) -> httpx.Response:
        assert "ProsusAI/finbert" in url
        assert headers["Authorization"] == "Bearer hf_test"
        return httpx.Response(
            200,
            json=[
                [
                    {"label": "negative", "score": 0.87},
                    {"label": "neutral", "score": 0.10},
                    {"label": "positive", "score": 0.03},
                ]
            ],
            request=httpx.Request("POST", url),
        )

    clf = FraudTextClassifier(
        model_name="ProsusAI/finbert",
        api_key="hf_test",
        post_fn=fake_post,
    )
    res = clf.score("Urgent bank account change before wire transfer.")
    assert res.backend == "huggingface-inference-api"
    assert res.fraud_probability == 0.87
    assert res.label == "suspicious"


def test_advisory_store_retrieves_relevant_bec_guidance() -> None:
    store = AdvisoryStore()
    matches = store.search("urgent bank account iban spoofing email", top_k=2)
    assert len(matches) >= 1
    assert matches[0].publisher == "CERT NZ"
    assert matches[0].similarity > 0.1
