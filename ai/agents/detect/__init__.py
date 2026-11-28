"""Fraud detection specialist agent."""

from ai.agents.detect.agent import run_detect_agent
from ai.agents.detect.classifier import FraudTextClassifier

__all__ = ["FraudTextClassifier", "run_detect_agent"]
