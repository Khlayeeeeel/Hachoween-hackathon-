from __future__ import annotations

import pandas as pd

from app.features.engineering import engineer_features
from app.models.anomaly.evaluate import normalize_scores
from app.utils.artifacts import LoadedArtifact


def predict_anomalies(artifact: LoadedArtifact, frame: pd.DataFrame) -> list[dict[str, object]]:
    raw = -artifact.pipeline.decision_function(engineer_features(frame))
    normalization = artifact.metadata["score_normalization"]
    scores = normalize_scores(raw, float(normalization["low"]), float(normalization["high"]))
    threshold = float(artifact.metadata["anomaly_threshold"])
    return [
        {
            "transaction_id": str(transaction_id),
            "anomaly_score": float(score),
            "is_anomalous": bool(score >= threshold),
            "model": "isolation_forest",
            "model_version": str(artifact.metadata["model_version"]),
            "sector": str(sector),
            "amount": float(amount),
        }
        for transaction_id, score, sector, amount in zip(frame["transaction_id"], scores, frame["sector"], frame["amount"], strict=True)
    ]
