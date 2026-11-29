from __future__ import annotations

import json
from dataclasses import replace

import numpy as np
from sklearn.preprocessing import StandardScaler

from app.benchmarks.ulb import (
    ULB_MODEL_FEATURES,
    ULBBenchmarkConfig,
    ULBFeatureTransformer,
    _select_anomaly_features,
    chronological_split,
    load_ulb_dataset,
)
from app.core.config import BACKEND_DIR
from scripts.optimize_ulb_isolation_efficiency import evaluate_candidate


def main() -> None:
    base_config = ULBBenchmarkConfig()
    dataset_path = BACKEND_DIR / "datasets" / "external" / "ulb_creditcard" / "creditcard.csv"
    output_path = BACKEND_DIR / "artifacts" / "benchmarks" / "ulb" / "isolation_stability.json"
    frame, _ = load_ulb_dataset(dataset_path)
    split = chronological_split(frame, base_config)
    train_inputs = split.train.drop(columns="Class")
    validation_inputs = split.validation.drop(columns="Class")
    train_labels = split.train["Class"].to_numpy(dtype=int)
    validation_labels = split.validation["Class"].to_numpy(dtype=int)
    _, ranking = _select_anomaly_features(
        train_inputs,
        train_labels,
        replace(base_config, anomaly_feature_count=10),
    )
    ranked_names = [str(item["feature"]) for item in ranking]
    ranked_indices = np.array([ULB_MODEL_FEATURES.index(name) for name in ranked_names], dtype=int)
    transformer = ULBFeatureTransformer()
    scaler = StandardScaler()
    train_features = scaler.fit_transform(transformer.fit_transform(train_inputs))
    validation_features = scaler.transform(transformer.transform(validation_inputs))

    configurations = {
        "feature4_2048_100": {"feature_count": 4, "max_samples": 2_048, "estimators": 100},
        "feature4_2048_150": {"feature_count": 4, "max_samples": 2_048, "estimators": 150},
        "feature4_2048_200": {"feature_count": 4, "max_samples": 2_048, "estimators": 200},
        "feature4_2048_300": {"feature_count": 4, "max_samples": 2_048, "estimators": 300},
        "v2_baseline": {"feature_count": 6, "max_samples": 4_096, "estimators": 300},
    }
    seeds = (17, 29, 42, 71, 101)
    results: dict[str, list[dict[str, object]]] = {}
    summary: dict[str, dict[str, float]] = {}
    for name, configuration in configurations.items():
        feature_indices = ranked_indices[: configuration["feature_count"]]
        candidate_results = [
            evaluate_candidate(
                train_features,
                train_labels,
                validation_features,
                validation_labels,
                feature_indices,
                max_samples=configuration["max_samples"],
                estimators=configuration["estimators"],
                seed=seed,
            )
            for seed in seeds
        ]
        results[name] = candidate_results
        summary[name] = {
            "mean_pr_auc": float(np.mean([result["validation_pr_auc"] for result in candidate_results])),
            "std_pr_auc": float(np.std([result["validation_pr_auc"] for result in candidate_results])),
            "mean_f1": float(np.mean([result["validation_f1"] for result in candidate_results])),
            "std_f1": float(np.std([result["validation_f1"] for result in candidate_results])),
            "mean_fit_seconds": float(np.mean([result["fit_seconds"] for result in candidate_results])),
            "mean_score_ms_per_10k": float(np.mean([result["score_ms_per_10k"] for result in candidate_results])),
            "mean_model_megabytes": float(np.mean([result["model_megabytes"] for result in candidate_results])),
        }
        print(f"{name}={json.dumps(summary[name])}", flush=True)

    baseline = summary["v2_baseline"]
    eligible = {
        name: metrics
        for name, metrics in summary.items()
        if name != "v2_baseline" and metrics["mean_pr_auc"] >= baseline["mean_pr_auc"] and metrics["mean_f1"] >= baseline["mean_f1"]
    }
    selected_name = max(
        eligible,
        key=lambda name: (
            2.0 * eligible[name]["mean_pr_auc"] * eligible[name]["mean_f1"] / (eligible[name]["mean_pr_auc"] + eligible[name]["mean_f1"]),
            -eligible[name]["mean_score_ms_per_10k"],
            -eligible[name]["mean_model_megabytes"],
        ),
    )
    payload = {
        "selection_policy": "beat_v2_mean_pr_auc_and_f1_then_maximize_harmonic_quality_with_efficiency_tiebreaks",
        "test_partition_used": False,
        "seeds": seeds,
        "configurations": configurations,
        "selected": {"name": selected_name, **configurations[selected_name], **summary[selected_name]},
        "summary": summary,
        "results": results,
    }
    output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"SELECTED={json.dumps(payload['selected'])}", flush=True)


if __name__ == "__main__":
    main()
