from __future__ import annotations

import json
import pickle
from dataclasses import asdict, replace
from time import perf_counter

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.metrics import average_precision_score, precision_score, recall_score
from sklearn.preprocessing import StandardScaler

from app.benchmarks.ulb import (
    ULB_MODEL_FEATURES,
    ULBBenchmarkConfig,
    ULBFeatureTransformer,
    _select_anomaly_features,
    chronological_split,
    load_ulb_dataset,
    select_f1_threshold,
)
from app.core.config import BACKEND_DIR


def _harmonic_quality(pr_auc: float, f1: float) -> float:
    return 2.0 * pr_auc * f1 / (pr_auc + f1) if pr_auc + f1 else 0.0


def evaluate_candidate(
    train_features: np.ndarray,
    train_labels: np.ndarray,
    validation_features: np.ndarray,
    validation_labels: np.ndarray,
    feature_indices: np.ndarray,
    *,
    max_samples: int,
    estimators: int,
    seed: int,
) -> dict[str, object]:
    model = IsolationForest(
        n_estimators=estimators,
        contamination="auto",
        max_samples=max_samples,
        max_features=1.0,
        random_state=seed,
        n_jobs=-1,
    )
    fit_started = perf_counter()
    model.fit(train_features[train_labels == 0][:, feature_indices])
    fit_seconds = perf_counter() - fit_started

    score_started = perf_counter()
    scores = -model.score_samples(validation_features[:, feature_indices])
    score_seconds = perf_counter() - score_started
    threshold, best_f1 = select_f1_threshold(validation_labels, scores)
    predicted = (scores >= threshold).astype(int)
    pr_auc = float(average_precision_score(validation_labels, scores))
    serialized_bytes = len(pickle.dumps(model, protocol=pickle.HIGHEST_PROTOCOL))
    return {
        "feature_count": len(feature_indices),
        "features": [ULB_MODEL_FEATURES[index] for index in feature_indices],
        "max_samples": max_samples,
        "estimators": estimators,
        "validation_pr_auc": pr_auc,
        "validation_f1": best_f1,
        "validation_precision": float(precision_score(validation_labels, predicted, zero_division=0)),
        "validation_recall": float(recall_score(validation_labels, predicted, zero_division=0)),
        "validation_threshold": threshold,
        "quality_harmonic_mean": _harmonic_quality(pr_auc, best_f1),
        "fit_seconds": fit_seconds,
        "score_seconds": score_seconds,
        "score_ms_per_10k": score_seconds * 10_000.0 / len(validation_features) * 1_000.0,
        "model_megabytes": serialized_bytes / 1_048_576.0,
    }


def main() -> None:
    base_config = ULBBenchmarkConfig()
    ranking_config = replace(base_config, anomaly_feature_count=10)
    dataset_path = BACKEND_DIR / "datasets" / "external" / "ulb_creditcard" / "creditcard.csv"
    output_path = BACKEND_DIR / "artifacts" / "benchmarks" / "ulb" / "isolation_efficiency.json"
    frame, _ = load_ulb_dataset(dataset_path)
    split = chronological_split(frame, base_config)
    train_inputs = split.train.drop(columns="Class")
    validation_inputs = split.validation.drop(columns="Class")
    train_labels = split.train["Class"].to_numpy(dtype=int)
    validation_labels = split.validation["Class"].to_numpy(dtype=int)

    _, ranking = _select_anomaly_features(train_inputs, train_labels, ranking_config)
    ranked_names = [str(item["feature"]) for item in ranking]
    ranked_indices = np.array([ULB_MODEL_FEATURES.index(name) for name in ranked_names], dtype=int)
    transformer = ULBFeatureTransformer()
    scaler = StandardScaler()
    train_features = scaler.fit_transform(transformer.fit_transform(train_inputs))
    validation_features = scaler.transform(transformer.transform(validation_inputs))

    results: list[dict[str, object]] = []
    for feature_count in (4, 5, 6, 7, 8):
        feature_indices = ranked_indices[:feature_count]
        for max_samples in (512, 1_024, 2_048, 4_096):
            for estimators in (100, 200):
                result = evaluate_candidate(
                    train_features,
                    train_labels,
                    validation_features,
                    validation_labels,
                    feature_indices,
                    max_samples=max_samples,
                    estimators=estimators,
                    seed=base_config.seed,
                )
                results.append(result)
                print(json.dumps(result), flush=True)

    baseline = evaluate_candidate(
        train_features,
        train_labels,
        validation_features,
        validation_labels,
        ranked_indices[:6],
        max_samples=base_config.anomaly_max_samples,
        estimators=base_config.anomaly_estimators,
        seed=base_config.seed,
    )
    results.append(baseline)
    best_quality = max(float(item["quality_harmonic_mean"]) for item in results)
    eligible = [item for item in results if float(item["quality_harmonic_mean"]) >= best_quality * 0.99]
    screening_selected = min(
        eligible,
        key=lambda item: (
            int(item["estimators"]),
            int(item["max_samples"]),
            int(item["feature_count"]),
            float(item["fit_seconds"]) + float(item["score_seconds"]),
        ),
    )
    payload = {
        "selection_policy": "lowest_complexity_within_one_percent_of_best_validation_harmonic_pr_auc_f1",
        "test_partition_used": False,
        "base_config": asdict(base_config),
        "screening_selected": screening_selected,
        "current_baseline": baseline,
        "best_quality": best_quality,
        "candidates": results,
    }
    output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"SCREENING_SELECTED={json.dumps(screening_selected)}", flush=True)


if __name__ == "__main__":
    main()
