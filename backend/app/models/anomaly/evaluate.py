from __future__ import annotations

import numpy as np
from sklearn.metrics import average_precision_score, confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score

from app.models.common import json_safe_metrics, precision_recall_at_k


def normalize_scores(raw_scores: np.ndarray, low: float, high: float) -> np.ndarray:
    """Map decision-derived anomaly scores to [0, 1] using training quantile anchors."""

    if high <= low:
        return np.full_like(raw_scores, 0.5, dtype=float)
    return np.clip((raw_scores - low) / (high - low), 0.0, 1.0)


def evaluate_anomaly(labels: np.ndarray, risk_scores: np.ndarray, threshold: float) -> dict[str, object]:
    predicted = (risk_scores >= threshold).astype(int)
    p_at_k, r_at_k = precision_recall_at_k(labels, risk_scores)
    metrics: dict[str, object] = {
        "precision": precision_score(labels, predicted, zero_division=0),
        "recall": recall_score(labels, predicted, zero_division=0),
        "f1": f1_score(labels, predicted, zero_division=0),
        "precision_at_5_percent": p_at_k,
        "recall_at_5_percent": r_at_k,
        "confusion_matrix": confusion_matrix(labels, predicted, labels=[0, 1]),
    }
    if len(np.unique(labels)) == 2:
        metrics["roc_auc"] = roc_auc_score(labels, risk_scores)
        metrics["pr_auc"] = average_precision_score(labels, risk_scores)
    return json_safe_metrics(metrics)
