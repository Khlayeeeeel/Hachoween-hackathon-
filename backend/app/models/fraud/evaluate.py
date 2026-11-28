from __future__ import annotations

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

from app.models.common import json_safe_metrics, precision_recall_at_k


def evaluate_fraud(labels: np.ndarray, probabilities: np.ndarray, threshold: float = 0.5) -> dict[str, object]:
    predicted = (probabilities >= threshold).astype(int)
    p_at_k, r_at_k = precision_recall_at_k(labels, probabilities)
    metrics: dict[str, object] = {
        "accuracy": accuracy_score(labels, predicted),
        "precision": precision_score(labels, predicted, zero_division=0),
        "recall": recall_score(labels, predicted, zero_division=0),
        "f1": f1_score(labels, predicted, zero_division=0),
        "roc_auc": roc_auc_score(labels, probabilities) if len(np.unique(labels)) == 2 else None,
        "pr_auc": average_precision_score(labels, probabilities) if len(np.unique(labels)) == 2 else None,
        "confusion_matrix": confusion_matrix(labels, predicted, labels=[0, 1]),
        "classification_report": classification_report(labels, predicted, output_dict=True, zero_division=0),
        "precision_at_5_percent": p_at_k,
        "recall_at_5_percent": r_at_k,
        "class_distribution": {"normal": int((labels == 0).sum()), "suspicious": int((labels == 1).sum())},
    }
    return json_safe_metrics(metrics)
