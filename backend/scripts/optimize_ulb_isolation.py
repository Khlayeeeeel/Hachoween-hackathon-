from __future__ import annotations

import json
from dataclasses import asdict

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.feature_selection import mutual_info_classif
from sklearn.metrics import average_precision_score, precision_score, recall_score
from sklearn.preprocessing import StandardScaler

from app.benchmarks.ulb import (
    ULB_MODEL_FEATURES,
    ULBBenchmarkConfig,
    ULBFeatureTransformer,
    chronological_split,
    load_ulb_dataset,
    select_f1_threshold,
)
from app.core.config import BACKEND_DIR


def evaluate_candidate(
    train_features: np.ndarray,
    train_labels: np.ndarray,
    validation_features: np.ndarray,
    validation_labels: np.ndarray,
    feature_indices: np.ndarray,
    *,
    normal_only: bool,
    max_samples: int,
    max_features: float,
    estimators: int,
    seed: int,
) -> tuple[dict[str, object], IsolationForest]:
    fit_mask = train_labels == 0 if normal_only else np.ones(len(train_labels), dtype=bool)
    model = IsolationForest(
        n_estimators=estimators,
        contamination="auto",
        max_samples=max_samples,
        max_features=max_features,
        random_state=seed,
        n_jobs=-1,
    )
    model.fit(train_features[fit_mask][:, feature_indices])
    scores = -model.score_samples(validation_features[:, feature_indices])
    threshold, best_f1 = select_f1_threshold(validation_labels, scores)
    predicted = (scores >= threshold).astype(int)
    result: dict[str, object] = {
        "normal_only": normal_only,
        "feature_count": len(feature_indices),
        "features": [ULB_MODEL_FEATURES[index] for index in feature_indices],
        "max_samples": max_samples,
        "max_features": max_features,
        "estimators": estimators,
        "validation_pr_auc": float(average_precision_score(validation_labels, scores)),
        "validation_f1": best_f1,
        "validation_precision": float(precision_score(validation_labels, predicted, zero_division=0)),
        "validation_recall": float(recall_score(validation_labels, predicted, zero_division=0)),
        "validation_threshold": threshold,
    }
    return result, model


def main() -> None:
    config = ULBBenchmarkConfig()
    dataset_path = BACKEND_DIR / "datasets" / "external" / "ulb_creditcard" / "creditcard.csv"
    output_path = BACKEND_DIR / "artifacts" / "benchmarks" / "ulb" / "isolation_optimization.json"
    frame, _ = load_ulb_dataset(dataset_path)
    split = chronological_split(frame, config)
    transformer = ULBFeatureTransformer()
    train_frame = transformer.fit_transform(split.train.drop(columns="Class"))
    validation_frame = transformer.transform(split.validation.drop(columns="Class"))
    train_labels = split.train["Class"].to_numpy(dtype=int)
    validation_labels = split.validation["Class"].to_numpy(dtype=int)
    scaler = StandardScaler()
    train_features = scaler.fit_transform(train_frame)
    validation_features = scaler.transform(validation_frame)

    selection_size = min(100_000, len(train_features))
    rng = np.random.default_rng(config.seed)
    selection_indices = np.sort(rng.choice(len(train_features), size=selection_size, replace=False))
    mutual_information = mutual_info_classif(
        train_features[selection_indices],
        train_labels[selection_indices],
        random_state=config.seed,
    )
    ranked_features = np.argsort(mutual_information)[::-1]

    results: list[dict[str, object]] = []
    stage_one: list[dict[str, object]] = []
    for normal_only in (False, True):
        for feature_count in (6, 10, 16, 32):
            indices = ranked_features[:feature_count] if feature_count < 32 else np.arange(32)
            result, _ = evaluate_candidate(
                train_features,
                train_labels,
                validation_features,
                validation_labels,
                indices,
                normal_only=normal_only,
                max_samples=1_024,
                max_features=1.0,
                estimators=150,
                seed=config.seed,
            )
            stage_one.append(result)
            results.append(result)
            print(json.dumps(result), flush=True)

    top_stage_one = sorted(stage_one, key=lambda item: float(item["validation_pr_auc"]), reverse=True)[:2]
    for base in top_stage_one:
        indices = np.array([ULB_MODEL_FEATURES.index(str(name)) for name in base["features"]], dtype=int)
        for max_samples in (256, 1_024, 4_096, 10_000):
            for max_features in (0.6, 1.0):
                result, _ = evaluate_candidate(
                    train_features,
                    train_labels,
                    validation_features,
                    validation_labels,
                    indices,
                    normal_only=bool(base["normal_only"]),
                    max_samples=max_samples,
                    max_features=max_features,
                    estimators=300,
                    seed=config.seed,
                )
                results.append(result)
                print(json.dumps(result), flush=True)

    best = max(results, key=lambda item: (float(item["validation_pr_auc"]), float(item["validation_f1"])))
    payload = {
        "selection_policy": "validation_pr_auc_then_f1",
        "test_partition_used": False,
        "config": asdict(config),
        "mutual_information_ranking": [
            {"feature": ULB_MODEL_FEATURES[index], "score": float(mutual_information[index])} for index in ranked_features
        ],
        "best": best,
        "candidates": results,
    }
    output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"BEST={json.dumps(best)}")


if __name__ == "__main__":
    main()
