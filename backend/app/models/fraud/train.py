from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import pandas as pd
from sklearn.metrics import average_precision_score
from sklearn.pipeline import Pipeline

from app.features.engineering import MODEL_FEATURES, engineer_features
from app.features.preprocessing import build_preprocessor
from app.models.common import group_aware_split
from app.models.fraud.evaluate import evaluate_fraud
from app.utils.artifacts import dataset_fingerprint, save_artifact


@dataclass(frozen=True)
class FraudTrainingConfig:
    n_estimators: int = 180
    learning_rate: float = 0.07
    max_depth_candidates: tuple[int, ...] = (3, 5)
    subsample: float = 0.9
    colsample_bytree: float = 0.9
    seed: int = 42
    decision_threshold: float = 0.5
    model_version: str = "1.0.0"


def _classifier(config: FraudTrainingConfig, max_depth: int, scale_pos_weight: float) -> Any:
    try:
        from xgboost import XGBClassifier
    except ImportError as error:
        raise RuntimeError(
            "XGBoost is required for the primary fraud model but is not installed. "
            "Install pinned requirements with 'pip install -r requirements.txt'."
        ) from error
    return XGBClassifier(
        n_estimators=config.n_estimators,
        learning_rate=config.learning_rate,
        max_depth=max_depth,
        subsample=config.subsample,
        colsample_bytree=config.colsample_bytree,
        scale_pos_weight=scale_pos_weight,
        objective="binary:logistic",
        eval_metric="aucpr",
        random_state=config.seed,
        n_jobs=-1,
        tree_method="hist",
    )


def train_fraud_model(
    frame: pd.DataFrame,
    artifact_dir: Path,
    config: FraudTrainingConfig | None = None,
) -> dict[str, object]:
    config = config or FraudTrainingConfig()
    split = group_aware_split(frame, config.seed)
    x_train = engineer_features(split.train)
    x_validation = engineer_features(split.validation)
    y_train = split.train["label"].to_numpy(dtype=int)
    y_validation = split.validation["label"].to_numpy(dtype=int)
    preprocess = build_preprocessor()
    transformed_train = preprocess.fit_transform(x_train)
    transformed_validation = preprocess.transform(x_validation)
    positives = max(int(y_train.sum()), 1)
    weight = float((len(y_train) - positives) / positives)
    best_depth = config.max_depth_candidates[0]
    best_score = -1.0
    validation_scores: dict[str, float] = {}
    for depth in config.max_depth_candidates:
        candidate = _classifier(config, depth, weight)
        candidate.fit(transformed_train, y_train)
        probability = candidate.predict_proba(transformed_validation)[:, 1]
        score = float(average_precision_score(y_validation, probability))
        validation_scores[str(depth)] = score
        if score > best_score:
            best_score, best_depth = score, depth

    train_validation = pd.concat([split.train, split.validation], ignore_index=True)
    final_preprocess = build_preprocessor()
    final_x = final_preprocess.fit_transform(engineer_features(train_validation))
    final_y = train_validation["label"].to_numpy(dtype=int)
    final_positives = max(int(final_y.sum()), 1)
    final_weight = float((len(final_y) - final_positives) / final_positives)
    final_model = _classifier(config, best_depth, final_weight)
    final_model.fit(final_x, final_y)
    pipeline = Pipeline([("preprocessor", final_preprocess), ("model", final_model)])
    probabilities = pipeline.predict_proba(engineer_features(split.test))[:, 1]
    metrics = evaluate_fraud(split.test["label"].to_numpy(dtype=int), probabilities, config.decision_threshold)
    metadata: dict[str, object] = {
        "model": "xgboost",
        "model_version": config.model_version,
        "feature_list": MODEL_FEATURES,
        "training_config": {**asdict(config), "max_depth_candidates": list(config.max_depth_candidates)},
        "selected_max_depth": best_depth,
        "validation_pr_auc_by_depth": validation_scores,
        "dataset_fingerprint": dataset_fingerprint(frame),
        "training_rows": len(train_validation),
        "test_rows": len(split.test),
        "decision_threshold": config.decision_threshold,
        "probability_note": "Uncalibrated XGBoost model score; not a real-world fraud probability.",
        "risk_thresholds": {"medium": 0.30, "high": 0.60, "critical": 0.80},
        "metrics": metrics,
    }
    save_artifact(artifact_dir, pipeline, metadata)
    return metadata
