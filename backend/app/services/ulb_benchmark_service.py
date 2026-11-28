from __future__ import annotations

from pathlib import Path
from typing import Literal

import numpy as np
import pandas as pd

from app.benchmarks.ulb import ULBBenchmarkConfig, chronological_split, load_ulb_dataset
from app.utils.artifacts import LoadedArtifact, load_artifact


class ULBBenchmarkService:
    """Inspect and score records from the untouched chronological ULB test partition."""

    def __init__(self, dataset_path: Path, anomaly: LoadedArtifact, fraud: LoadedArtifact) -> None:
        self.dataset_path = dataset_path
        self.anomaly = anomaly
        self.fraud = fraud
        self._test_frame: pd.DataFrame | None = None

    @classmethod
    def from_paths(cls, dataset_path: Path, artifact_dir: Path) -> ULBBenchmarkService:
        if not dataset_path.is_file():
            raise FileNotFoundError(f"ULB dataset not found: {dataset_path}")
        return cls(
            dataset_path=dataset_path,
            anomaly=load_artifact(artifact_dir / "anomaly"),
            fraud=load_artifact(artifact_dir / "fraud"),
        )

    def _test_partition(self) -> pd.DataFrame:
        if self._test_frame is None:
            frame, _ = load_ulb_dataset(self.dataset_path)
            training_config = self.fraud.metadata["training_config"]
            config = ULBBenchmarkConfig(
                seed=int(training_config["seed"]),
                train_fraction=float(training_config["train_fraction"]),
                validation_fraction=float(training_config["validation_fraction"]),
            )
            self._test_frame = chronological_split(frame, config).test
        return self._test_frame

    @staticmethod
    def _feature_importance(artifact: LoadedArtifact) -> list[dict[str, object]]:
        model = artifact.pipeline.named_steps["model"]
        values = np.asarray(model.feature_importances_, dtype=float)
        names = artifact.metadata["feature_list"]
        ordered = np.argsort(values)[::-1][:10]
        return [{"feature": str(names[index]), "importance": float(values[index])} for index in ordered]

    @property
    def info(self) -> dict[str, object]:
        return {
            "dataset": {
                "name": "ULB Credit Card Fraud Detection",
                "source": self.fraud.metadata["source"],
                "license": self.fraud.metadata["license"],
                "fingerprint": self.fraud.metadata["dataset_fingerprint"],
                "duplicates_removed": self.fraud.metadata["duplicates_removed"],
                "partitions": self.fraud.metadata["partitions"],
            },
            "models": {
                "xgboost": {
                    "metrics": self.fraud.metadata["metrics"],
                    "threshold": self.fraud.metadata["decision_threshold"],
                    "selected_max_depth": self.fraud.metadata["selected_max_depth"],
                    "scale_pos_weight": self.fraud.metadata["scale_pos_weight"],
                    "top_global_features": self._feature_importance(self.fraud),
                },
                "isolation_forest": {
                    "metrics": self.anomaly.metadata["metrics"],
                    "threshold": self.anomaly.metadata["decision_threshold"],
                    "contamination": self.anomaly.metadata["training_config"]["anomaly_contamination"],
                    "detection_mode": self.anomaly.metadata.get("detection_mode", "unsupervised_outlier_detection"),
                    "selected_features": self.anomaly.metadata["feature_list"],
                    "fit_rows": self.anomaly.metadata.get("fit_rows"),
                    "estimators": self.anomaly.metadata["training_config"]["anomaly_estimators"],
                    "max_samples": self.anomaly.metadata["training_config"]["anomaly_max_samples"],
                },
            },
            "workflow": [
                "Remove exact duplicate rows before any split.",
                "Sort by Time and split 60% train, 20% validation, 20% future test without shuffling.",
                "Transform V1-V28 plus log amount, elapsed days, and cyclical hour features.",
                "Select four anomaly features using training labels, then fit Isolation Forest only on known-normal training rows.",
                "Treat Isolation Forest as semi-supervised novelty detection; use validation labels to choose its alert threshold.",
                "Train class-weighted XGBoost; choose depth and decision threshold only on validation data.",
                "Evaluate the locked v2 configuration on the future test partition; its labels never enter scoring or v2 selection.",
            ],
            "limitations": [
                "V1-V28 are anonymized PCA components, so they do not have business-readable meanings.",
                "The improved Isolation Forest needs trustworthy historical labels and is not a purely unsupervised detector.",
                "Global feature importance is not a per-transaction causal explanation.",
                "The data covers two days in 2013 and does not validate current institutional performance.",
            ],
        }

    def samples(
        self,
        class_filter: Literal["all", "fraud", "normal"] = "all",
        limit: int = 20,
    ) -> list[dict[str, object]]:
        frame = self._test_partition()
        if class_filter == "fraud":
            candidates = frame.loc[frame["Class"].eq(1)]
        elif class_filter == "normal":
            candidates = frame.loc[frame["Class"].eq(0)]
        else:
            fraud = frame.loc[frame["Class"].eq(1)].head(max(1, limit // 2))
            normal = frame.loc[frame["Class"].eq(0)]
            positions = np.linspace(0, len(normal) - 1, num=max(1, limit - len(fraud)), dtype=int)
            candidates = pd.concat([fraud, normal.iloc[positions]]).sort_values("Time")
        selected = candidates.head(limit)
        return [
            {
                "row_index": int(str(index)),
                "time_seconds": float(row["Time"]),
                "elapsed_day": int(float(row["Time"]) // 86_400),
                "amount": float(row["Amount"]),
                "actual_label": int(row["Class"]),
            }
            for index, row in selected.iterrows()
        ]

    def predict_row(self, row_index: int) -> dict[str, object]:
        test = self._test_partition()
        if row_index not in test.index:
            raise KeyError(f"Row {row_index} is not in the untouched test partition")
        row = test.loc[[row_index]]
        actual = int(row.iloc[0]["Class"])
        inputs = row.drop(columns="Class")

        fraud_score = float(self.fraud.pipeline.predict_proba(inputs)[0, 1])
        fraud_threshold = float(self.fraud.metadata["decision_threshold"])
        fraud_prediction = int(fraud_score >= fraud_threshold)

        raw_anomaly = float(-self.anomaly.pipeline.decision_function(inputs)[0])
        normalization = self.anomaly.metadata["score_normalization"]
        low = float(normalization["low_train_q01"])
        high = float(normalization["high_train_q999"])
        anomaly_score = float(np.clip((raw_anomaly - low) / (high - low), 0.0, 1.0))
        anomaly_threshold = float(self.anomaly.metadata["decision_threshold"])
        anomaly_prediction = int(anomaly_score >= anomaly_threshold)

        transformed = self.fraud.pipeline.named_steps["features"].transform(inputs).iloc[0]
        transformed_values = [{"feature": str(name), "value": float(value)} for name, value in transformed.items()]
        outcome_key = {(1, 1): "TRUE_POSITIVE", (0, 1): "FALSE_POSITIVE", (0, 0): "TRUE_NEGATIVE", (1, 0): "FALSE_NEGATIVE"}
        return {
            "row_index": row_index,
            "ground_truth": {
                "actual_label": actual,
                "meaning": "FRAUD" if actual else "NORMAL",
                "usage": "Revealed only after scoring; never supplied to the feature transformer or model.",
            },
            "input_summary": {
                "time_seconds": float(row.iloc[0]["Time"]),
                "elapsed_day": int(float(row.iloc[0]["Time"]) // 86_400),
                "amount": float(row.iloc[0]["Amount"]),
                "anonymized_components": 28,
            },
            "xgboost": {
                "score": fraud_score,
                "threshold": fraud_threshold,
                "predicted_class": fraud_prediction,
                "decision": "FRAUD" if fraud_prediction else "NORMAL",
                "comparison": f"{fraud_score:.6f} {'>=' if fraud_prediction else '<'} {fraud_threshold:.6f}",
                "outcome": outcome_key[(actual, fraud_prediction)],
                "correct": fraud_prediction == actual,
            },
            "isolation_forest": {
                "score": anomaly_score,
                "threshold": anomaly_threshold,
                "is_anomalous": bool(anomaly_prediction),
                "decision": "ANOMALOUS" if anomaly_prediction else "NORMAL",
                "comparison": f"{anomaly_score:.6f} {'>=' if anomaly_prediction else '<'} {anomaly_threshold:.6f}",
                "outcome": outcome_key[(actual, anomaly_prediction)],
                "correct": anomaly_prediction == actual,
                "score_note": "Quantile-normalized anomaly rank, not a fraud probability.",
            },
            "transformed_features": transformed_values,
        }
