from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.pipeline import Pipeline

from app.features.engineering import MODEL_FEATURES, engineer_features
from app.features.preprocessing import build_preprocessor
from app.models.anomaly.evaluate import evaluate_anomaly, normalize_scores
from app.models.common import group_aware_split
from app.utils.artifacts import dataset_fingerprint, save_artifact


@dataclass(frozen=True)
class AnomalyTrainingConfig:
    n_estimators: int = 200
    contamination: float = 0.06
    max_samples: str | int | float = "auto"
    seed: int = 42
    model_version: str = "1.0.0"


def train_anomaly_model(
    frame: pd.DataFrame,
    artifact_dir: Path,
    config: AnomalyTrainingConfig | None = None,
) -> dict[str, object]:
    config = config or AnomalyTrainingConfig()
    split = group_aware_split(frame, config.seed)
    normal_train = split.train.loc[split.train["label"].eq(0)]
    pipeline = Pipeline(
        [
            ("preprocessor", build_preprocessor()),
            (
                "model",
                IsolationForest(
                    n_estimators=config.n_estimators,
                    contamination=config.contamination,
                    max_samples=config.max_samples,
                    random_state=config.seed,
                    n_jobs=-1,
                ),
            ),
        ]
    )
    pipeline.fit(engineer_features(normal_train))
    train_raw = -pipeline.decision_function(engineer_features(normal_train))
    low, high = float(np.quantile(train_raw, 0.05)), float(np.quantile(train_raw, 0.95))
    threshold_raw = float(np.quantile(train_raw, 1.0 - config.contamination))
    threshold = float(normalize_scores(np.array([threshold_raw]), low, high)[0])
    test_raw = -pipeline.decision_function(engineer_features(split.test))
    test_scores = normalize_scores(test_raw, low, high)
    metrics = evaluate_anomaly(split.test["label"].to_numpy(dtype=int), test_scores, threshold)
    metadata: dict[str, object] = {
        "model": "isolation_forest",
        "model_version": config.model_version,
        "feature_list": MODEL_FEATURES,
        "training_config": asdict(config),
        "dataset_fingerprint": dataset_fingerprint(frame),
        "training_rows": len(normal_train),
        "test_rows": len(split.test),
        "score_normalization": {"method": "training_5th_95th_quantile_minmax", "low": low, "high": high},
        "anomaly_threshold": threshold,
        "metrics": metrics,
    }
    save_artifact(artifact_dir, pipeline, metadata)
    return metadata
