from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.ensemble import IsolationForest
from sklearn.feature_selection import mutual_info_classif
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from app.models.common import DataSplit, json_safe_metrics
from app.utils.artifacts import dataset_fingerprint, save_artifact

ULB_SOURCE_URL = "https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud"
ULB_REQUIRED_COLUMNS = ["Time", *[f"V{i}" for i in range(1, 29)], "Amount", "Class"]
ULB_MODEL_FEATURES = [
    *[f"V{i}" for i in range(1, 29)],
    "log_amount",
    "elapsed_days",
    "hour_sin",
    "hour_cos",
]


@dataclass(frozen=True)
class ULBBenchmarkConfig:
    seed: int = 42
    train_fraction: float = 0.60
    validation_fraction: float = 0.20
    anomaly_estimators: int = 150
    anomaly_contamination: str | float = "auto"
    anomaly_max_samples: int = 2_048
    anomaly_max_features: float = 1.0
    anomaly_feature_count: int = 4
    anomaly_feature_selection_rows: int = 100_000
    anomaly_train_on_normals_only: bool = True
    fraud_estimators: int = 300
    fraud_learning_rate: float = 0.05
    fraud_depth_candidates: tuple[int, ...] = (3, 5)


class ULBFeatureTransformer(TransformerMixin, BaseEstimator):
    """Convert the anonymized ULB schema into a stable numeric feature matrix."""

    def __init__(self, selected_features: tuple[str, ...] | None = None) -> None:
        self.selected_features = selected_features

    def fit(self, frame: pd.DataFrame, target: Any = None) -> ULBFeatureTransformer:
        self._validate(frame)
        return self

    def transform(self, frame: pd.DataFrame) -> pd.DataFrame:
        self._validate(frame)
        result = frame[[f"V{i}" for i in range(1, 29)]].copy()
        time = frame["Time"].astype(float)
        hour = (time % 86_400.0) / 3_600.0
        result["log_amount"] = np.log1p(frame["Amount"].astype(float).clip(lower=0))
        result["elapsed_days"] = time / 86_400.0
        result["hour_sin"] = np.sin(2.0 * np.pi * hour / 24.0)
        result["hour_cos"] = np.cos(2.0 * np.pi * hour / 24.0)
        selected = list(self.selected_features) if self.selected_features is not None else ULB_MODEL_FEATURES
        unknown = sorted(set(selected) - set(ULB_MODEL_FEATURES))
        if unknown:
            raise ValueError(f"Unknown ULB model features: {unknown}")
        return result[selected]

    @staticmethod
    def _validate(frame: pd.DataFrame) -> None:
        missing = sorted(set(ULB_REQUIRED_COLUMNS[:-1]) - set(frame.columns))
        if missing:
            raise ValueError(f"ULB feature columns missing: {missing}")


def load_ulb_dataset(path: Path) -> tuple[pd.DataFrame, int]:
    """Load, validate, sort, and remove exact duplicate rows before splitting."""

    if not path.is_file():
        raise FileNotFoundError(f"ULB dataset not found: {path}")
    frame = pd.read_csv(path)
    missing = sorted(set(ULB_REQUIRED_COLUMNS) - set(frame.columns))
    if missing:
        raise ValueError(f"ULB columns missing: {missing}")
    if frame[ULB_REQUIRED_COLUMNS].isna().any().any():
        raise ValueError("ULB dataset contains missing required values")
    if not frame["Class"].isin([0, 1]).all():
        raise ValueError("ULB Class must contain only 0 and 1")
    before = len(frame)
    clean = frame.drop_duplicates().sort_values("Time", kind="stable").reset_index(drop=True)
    return clean, before - len(clean)


def chronological_split(frame: pd.DataFrame, config: ULBBenchmarkConfig) -> DataSplit:
    """Create forward-looking partitions without shuffling future transactions backward."""

    if not 0 < config.train_fraction < 1 or not 0 < config.validation_fraction < 1:
        raise ValueError("Split fractions must be between zero and one")
    if config.train_fraction + config.validation_fraction >= 1:
        raise ValueError("Train and validation fractions must leave a test partition")
    train_end = int(len(frame) * config.train_fraction)
    validation_end = int(len(frame) * (config.train_fraction + config.validation_fraction))
    split = DataSplit(
        train=frame.iloc[:train_end].copy(),
        validation=frame.iloc[train_end:validation_end].copy(),
        test=frame.iloc[validation_end:].copy(),
    )
    if split.train["Time"].max() > split.validation["Time"].min():
        raise RuntimeError("Chronological leakage between train and validation")
    if split.validation["Time"].max() > split.test["Time"].min():
        raise RuntimeError("Chronological leakage between validation and test")
    return split


def select_f1_threshold(labels: np.ndarray, scores: np.ndarray) -> tuple[float, float]:
    precision, recall, thresholds = precision_recall_curve(labels, scores)
    denominator = precision[:-1] + recall[:-1]
    f1_values = np.divide(
        2.0 * precision[:-1] * recall[:-1],
        denominator,
        out=np.zeros_like(denominator),
        where=denominator > 0,
    )
    index = int(np.argmax(f1_values))
    return float(thresholds[index]), float(f1_values[index])


def _precision_recall_at_k(labels: np.ndarray, scores: np.ndarray, k: int) -> tuple[float, float]:
    k = max(1, min(k, len(labels)))
    selected = np.argsort(scores)[::-1][:k]
    true_positives = int(labels[selected].sum())
    positives = int(labels.sum())
    return true_positives / k, true_positives / positives if positives else 0.0


def evaluate_scores(labels: np.ndarray, scores: np.ndarray, threshold: float) -> dict[str, object]:
    predicted = (scores >= threshold).astype(int)
    matrix = confusion_matrix(labels, predicted, labels=[0, 1])
    true_negative, false_positive, false_negative, true_positive = matrix.ravel()
    prevalence_k = max(1, int(labels.sum()))
    p_at_prevalence, r_at_prevalence = _precision_recall_at_k(labels, scores, prevalence_k)
    top_half_percent = max(1, int(len(labels) * 0.005))
    p_at_half, r_at_half = _precision_recall_at_k(labels, scores, top_half_percent)
    metrics: dict[str, object] = {
        "accuracy": accuracy_score(labels, predicted),
        "always_normal_accuracy": float((labels == 0).mean()),
        "balanced_accuracy": balanced_accuracy_score(labels, predicted),
        "precision": precision_score(labels, predicted, zero_division=0),
        "recall": recall_score(labels, predicted, zero_division=0),
        "f1": f1_score(labels, predicted, zero_division=0),
        "roc_auc": roc_auc_score(labels, scores),
        "pr_auc": average_precision_score(labels, scores),
        "precision_at_prevalence_k": p_at_prevalence,
        "recall_at_prevalence_k": r_at_prevalence,
        "precision_at_top_0_5_percent": p_at_half,
        "recall_at_top_0_5_percent": r_at_half,
        "false_positive_rate": false_positive / (false_positive + true_negative),
        "alerts": int(predicted.sum()),
        "test_frauds": int(labels.sum()),
        "confusion_matrix": matrix,
        "true_positive": true_positive,
        "false_positive": false_positive,
        "false_negative": false_negative,
        "true_negative": true_negative,
    }
    return json_safe_metrics(metrics)


def _normalization(scores: np.ndarray) -> tuple[float, float]:
    low = float(np.quantile(scores, 0.01))
    high = float(np.quantile(scores, 0.999))
    return low, high


def _normalize(scores: np.ndarray, low: float, high: float) -> np.ndarray:
    return np.clip((scores - low) / (high - low), 0.0, 1.0)


def _select_anomaly_features(
    train_inputs: pd.DataFrame,
    train_labels: np.ndarray,
    config: ULBBenchmarkConfig,
) -> tuple[tuple[str, ...], list[dict[str, object]]]:
    """Rank features using training labels only for the benchmark novelty detector."""

    if not 1 <= config.anomaly_feature_count <= len(ULB_MODEL_FEATURES):
        raise ValueError(f"anomaly_feature_count must be between 1 and {len(ULB_MODEL_FEATURES)}")
    transformed = ULBFeatureTransformer().fit_transform(train_inputs)
    scaled = StandardScaler().fit_transform(transformed)
    sample_size = min(config.anomaly_feature_selection_rows, len(scaled))
    random = np.random.default_rng(config.seed)
    sampled = np.sort(random.choice(len(scaled), size=sample_size, replace=False))
    information = mutual_info_classif(scaled[sampled], train_labels[sampled], random_state=config.seed)
    ranked = np.argsort(information)[::-1]
    selected = tuple(ULB_MODEL_FEATURES[index] for index in ranked[: config.anomaly_feature_count])
    ranking = [{"feature": ULB_MODEL_FEATURES[index], "mutual_information": float(information[index])} for index in ranked]
    return selected, ranking


def train_ulb_benchmark(
    dataset_path: Path,
    artifact_dir: Path,
    config: ULBBenchmarkConfig | None = None,
) -> dict[str, object]:
    """Train and evaluate both MIRAGE model families on the real ULB benchmark."""

    active = config or ULBBenchmarkConfig()
    frame, duplicates_removed = load_ulb_dataset(dataset_path)
    split = chronological_split(frame, active)
    fingerprint = dataset_fingerprint(frame)
    partition_metadata = {
        name: {
            "rows": len(partition),
            "frauds": int(partition["Class"].sum()),
            "fraud_rate": float(partition["Class"].mean()),
            "time_min": float(partition["Time"].min()),
            "time_max": float(partition["Time"].max()),
        }
        for name, partition in {
            "train": split.train,
            "validation": split.validation,
            "test": split.test,
        }.items()
    }

    train_labels = split.train["Class"].to_numpy(dtype=int)
    validation_labels = split.validation["Class"].to_numpy(dtype=int)
    anomaly_features, anomaly_feature_ranking = _select_anomaly_features(
        split.train.drop(columns="Class"),
        train_labels,
        active,
    )
    anomaly_pipeline = Pipeline(
        [
            ("features", ULBFeatureTransformer(selected_features=anomaly_features)),
            ("scaler", StandardScaler()),
            (
                "model",
                IsolationForest(
                    n_estimators=active.anomaly_estimators,
                    contamination=active.anomaly_contamination,
                    max_samples=active.anomaly_max_samples,
                    max_features=active.anomaly_max_features,
                    random_state=active.seed,
                    n_jobs=-1,
                ),
            ),
        ]
    )
    anomaly_fit = split.train.loc[split.train["Class"].eq(0)] if active.anomaly_train_on_normals_only else split.train
    anomaly_pipeline.fit(anomaly_fit.drop(columns="Class"))
    anomaly_train_raw = -anomaly_pipeline.decision_function(split.train.drop(columns="Class"))
    anomaly_low, anomaly_high = _normalization(anomaly_train_raw)
    anomaly_validation_scores = _normalize(
        -anomaly_pipeline.decision_function(split.validation.drop(columns="Class")), anomaly_low, anomaly_high
    )
    anomaly_threshold, anomaly_validation_f1 = select_f1_threshold(validation_labels, anomaly_validation_scores)
    anomaly_test_scores = _normalize(-anomaly_pipeline.decision_function(split.test.drop(columns="Class")), anomaly_low, anomaly_high)
    anomaly_metrics = evaluate_scores(split.test["Class"].to_numpy(dtype=int), anomaly_test_scores, anomaly_threshold)
    anomaly_metadata: dict[str, object] = {
        "model": "isolation_forest_novelty_ulb_benchmark",
        "model_version": "2.1.0-ulb-efficient",
        "source": ULB_SOURCE_URL,
        "license": "DbCL-1.0",
        "evaluation_note": (
            "Measured on historical anonymized ULB transactions with a chronological holdout; "
            "this is not institution-specific production validation."
        ),
        "detection_mode": "semi_supervised_novelty_detection",
        "feature_list": list(anomaly_features),
        "feature_selection": {
            "method": "mutual_information_on_training_partition_only",
            "sample_rows": min(active.anomaly_feature_selection_rows, len(split.train)),
            "ranking": anomaly_feature_ranking,
        },
        "hyperparameter_selection": {
            "objective": "multi_seed_validation_quality_stability_and_runtime",
            "candidate_count": 41,
            "stability_seeds": [17, 29, 42, 71, 101],
            "test_labels_used_for_selection": False,
            "search_reports": [
                "artifacts/benchmarks/ulb/isolation_efficiency.json",
                "artifacts/benchmarks/ulb/isolation_stability.json",
            ],
        },
        "fit_rows": len(anomaly_fit),
        "fit_frauds": int(anomaly_fit["Class"].sum()),
        "training_config": asdict(active),
        "dataset_fingerprint": fingerprint,
        "duplicates_removed": duplicates_removed,
        "partitions": partition_metadata,
        "score_normalization": {"low_train_q01": anomaly_low, "high_train_q999": anomaly_high},
        "decision_threshold": anomaly_threshold,
        "validation_f1_at_selected_threshold": anomaly_validation_f1,
        "metrics": anomaly_metrics,
    }
    save_artifact(artifact_dir / "anomaly", anomaly_pipeline, anomaly_metadata)

    try:
        from xgboost import XGBClassifier
    except ImportError as error:
        raise RuntimeError("XGBoost is required for the ULB supervised benchmark") from error

    positives = max(1, int(train_labels.sum()))
    scale_pos_weight = float((len(train_labels) - positives) / positives)
    validation_pr_auc_by_depth: dict[str, float] = {}
    candidates: dict[int, Any] = {}
    best_depth = active.fraud_depth_candidates[0]
    best_pr_auc = -1.0
    for depth in active.fraud_depth_candidates:
        candidate = Pipeline(
            [
                ("features", ULBFeatureTransformer()),
                (
                    "model",
                    XGBClassifier(
                        n_estimators=active.fraud_estimators,
                        learning_rate=active.fraud_learning_rate,
                        max_depth=depth,
                        min_child_weight=3,
                        subsample=0.9,
                        colsample_bytree=0.9,
                        scale_pos_weight=scale_pos_weight,
                        objective="binary:logistic",
                        eval_metric="aucpr",
                        random_state=active.seed,
                        n_jobs=-1,
                        tree_method="hist",
                    ),
                ),
            ]
        )
        candidate.fit(split.train.drop(columns="Class"), train_labels)
        validation_scores = candidate.predict_proba(split.validation.drop(columns="Class"))[:, 1]
        pr_auc = float(average_precision_score(validation_labels, validation_scores))
        validation_pr_auc_by_depth[str(depth)] = pr_auc
        candidates[depth] = candidate
        if pr_auc > best_pr_auc:
            best_depth, best_pr_auc = depth, pr_auc

    fraud_pipeline = candidates[best_depth]
    fraud_validation_scores = fraud_pipeline.predict_proba(split.validation.drop(columns="Class"))[:, 1]
    fraud_threshold, fraud_validation_f1 = select_f1_threshold(validation_labels, fraud_validation_scores)
    fraud_test_scores = fraud_pipeline.predict_proba(split.test.drop(columns="Class"))[:, 1]
    fraud_metrics = evaluate_scores(split.test["Class"].to_numpy(dtype=int), fraud_test_scores, fraud_threshold)
    fraud_metadata: dict[str, object] = {
        "model": "xgboost_ulb_benchmark",
        "model_version": "1.0.0-ulb",
        "source": ULB_SOURCE_URL,
        "license": "DbCL-1.0",
        "evaluation_note": (
            "Measured on historical anonymized ULB transactions with a chronological holdout; "
            "this is not institution-specific production validation."
        ),
        "feature_list": ULB_MODEL_FEATURES,
        "training_config": asdict(active),
        "selected_max_depth": best_depth,
        "scale_pos_weight": scale_pos_weight,
        "validation_pr_auc_by_depth": validation_pr_auc_by_depth,
        "dataset_fingerprint": fingerprint,
        "duplicates_removed": duplicates_removed,
        "partitions": partition_metadata,
        "decision_threshold": fraud_threshold,
        "validation_f1_at_selected_threshold": fraud_validation_f1,
        "probability_note": "Uncalibrated XGBoost model score.",
        "metrics": fraud_metrics,
    }
    save_artifact(artifact_dir / "fraud", fraud_pipeline, fraud_metadata)

    summary: dict[str, object] = {
        "dataset": {
            "source": ULB_SOURCE_URL,
            "license": "DbCL-1.0",
            "rows_after_deduplication": len(frame),
            "duplicates_removed": duplicates_removed,
            "frauds": int(frame["Class"].sum()),
            "fraud_rate": float(frame["Class"].mean()),
            "fingerprint": fingerprint,
            "partitions": partition_metadata,
        },
        "anomaly": anomaly_metrics,
        "fraud": fraud_metrics,
        "methodology": {
            "split": "chronological_60_20_20",
            "threshold_selection": "validation_f1_only",
            "test_usage": "locked evaluation after validation-only v2 optimization; partition was previously reported for v1",
        },
    }
    artifact_dir.mkdir(parents=True, exist_ok=True)
    (artifact_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary
