"""Semantic fraud advisory store with optional Hugging Face / pgvector integration."""

import hashlib
import logging
import math
import re
from collections.abc import Callable

import httpx

from backend.core.config import settings
from shared.contracts.risk import IntelMatch

logger = logging.getLogger(__name__)

_DEFAULT_ADVISORIES: list[dict[str, str]] = [
    {
        "source_id": "cert-nz-invoice-001",
        "publisher": "CERT NZ",
        "title": "Business Email Compromise and Supplier Bank Change Scams",
        "summary": (
            "Attackers spoof supplier emails requesting urgent bank account or IBAN changes "
            "shortly before invoice settlement. Always verify via out-of-band phone callback."
        ),
    },
    {
        "source_id": "scamwatch-au-002",
        "publisher": "Scamwatch AU",
        "title": "Invoice Overbilling and Purchase Order Variance Patterns",
        "summary": (
            "Fraudulent or altered invoices often inflate unit quantities or deviate above "
            "approved purchase order totals while referencing legitimate supplier names."
        ),
    },
    {
        "source_id": "fbi-ic3-003",
        "publisher": "FBI IC3",
        "title": "Duplicate Invoice Resubmission and Round-Dollar Wire Fraud",
        "summary": (
            "Repeated submissions of identical invoice references or round-dollar wire "
            "requests bypassing standard PO controls indicate potential AP fraud."
        ),
    },
]


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]{2,}", text.lower())


def _hash_embed(text: str, dim: int = 128) -> list[float]:
    """Deterministic L2-normalized bag-of-tokens/bigrams vector for offline similarity."""
    vec = [0.0] * dim
    tokens = _tokenize(text)
    features = tokens + [f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)]
    for feat in features:
        digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "little") % dim
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign

    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0.0:
        return vec
    return [v / norm for v in vec]


def _cosine(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b, strict=True))
    return max(0.0, min(1.0, dot))


class HFEmbeddingClient:
    """Computes dense embeddings via HF Inference API or deterministic offline hashing."""

    def __init__(
        self,
        model_name: str | None = None,
        api_key: str | None = None,
        post_fn: Callable[..., httpx.Response] | None = None,
    ) -> None:
        self.model_name = model_name or settings.hf_embedding_model
        self.api_key = api_key if api_key is not None else settings.huggingface_api_key
        self._post_fn = post_fn

    def embed(self, text: str) -> list[float]:
        if self.api_key:
            url = f"https://api-inference.huggingface.co/pipeline/feature-extraction/{self.model_name}"
            headers = {"Authorization": f"Bearer {self.api_key}"}
            try:
                if self._post_fn is not None:
                    response = self._post_fn(
                        url, headers=headers, json={"inputs": text}, timeout=10.0
                    )
                else:  # pragma: no cover - requires live network & token
                    response = httpx.post(
                        url, headers=headers, json={"inputs": text}, timeout=10.0
                    )
                response.raise_for_status()
                raw = response.json()
                vec = raw[0] if isinstance(raw, list) and raw and isinstance(raw[0], list) else raw
                if isinstance(vec, list) and vec and isinstance(vec[0], int | float):
                    floats = [float(x) for x in vec]
                    norm = math.sqrt(sum(v * v for v in floats))
                    return [v / norm for v in floats] if norm > 0 else floats
            except (httpx.HTTPError, ValueError, TypeError) as exc:
                logger.warning("HF embedding request failed, using offline hash vectors: %s", exc)
        return _hash_embed(text)


class AdvisoryStore:
    """In-memory semantic advisory index aligned with ``infra/postgres/sample_data.sql``."""

    def __init__(
        self,
        embedder: HFEmbeddingClient | None = None,
        advisories: list[dict[str, str]] | None = None,
    ) -> None:
        self.embedder = embedder or HFEmbeddingClient()
        self.advisories = advisories or _DEFAULT_ADVISORIES
        self._vectors = [
            self.embedder.embed(f"{item['title']} {item['summary']}")
            for item in self.advisories
        ]

    def search(self, query: str, top_k: int = 2, min_similarity: float = 0.08) -> list[IntelMatch]:
        """Return top-k advisories ranked by cosine similarity."""
        if not query.strip():
            return []
        q_vec = self.embedder.embed(query)
        scored: list[tuple[float, dict[str, str]]] = []
        for item, vec in zip(self.advisories, self._vectors, strict=True):
            sim = _cosine(q_vec, vec)
            if sim >= min_similarity:
                scored.append((sim, item))
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [
            IntelMatch(
                source_id=item["source_id"],
                publisher=item["publisher"],
                title=item["title"],
                similarity=round(sim, 4),
                summary=item["summary"],
            )
            for sim, item in scored[:top_k]
        ]
