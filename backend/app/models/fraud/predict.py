from __future__ import annotations

import pandas as pd

from app.features.engineering import engineer_features
from app.utils.artifacts import LoadedArtifact


def risk_level(score: float, thresholds: dict[str, float]) -> str:
    if score >= thresholds["critical"]:
        return "CRITICAL"
    if score >= thresholds["high"]:
        return "HIGH"
    if score >= thresholds["medium"]:
        return "MEDIUM"
    return "LOW"


def predict_fraud(artifact: LoadedArtifact, frame: pd.DataFrame) -> list[dict[str, object]]:
    scores = artifact.pipeline.predict_proba(engineer_features(frame))[:, 1]
    threshold = float(artifact.metadata["decision_threshold"])
    risk_thresholds = artifact.metadata["risk_thresholds"]
    return [
        {
            "transaction_id": str(transaction_id),
            "predicted_class": int(score >= threshold),
            "fraud_probability": float(score),
            "risk_level": risk_level(float(score), risk_thresholds),
            "model": "xgboost",
            "model_version": str(artifact.metadata["model_version"]),
        }
        for transaction_id, score in zip(frame["transaction_id"], scores, strict=True)
    ]
