from pathlib import Path

import numpy as np

from app.models.anomaly.predict import predict_anomalies
from app.models.common import group_aware_split
from app.models.fraud.predict import predict_fraud
from app.utils.artifacts import load_artifact


def test_group_split_has_no_customer_leakage(sample_frame: object) -> None:
    split = group_aware_split(sample_frame, seed=3)  # type: ignore[arg-type]
    train = set(split.train["customer_id"])
    validation = set(split.validation["customer_id"])
    test = set(split.test["customer_id"])
    assert not train & validation
    assert not train & test
    assert not validation & test
    train_scenarios = set(split.train["scenario_group"])
    validation_scenarios = set(split.validation["scenario_group"])
    test_scenarios = set(split.test["scenario_group"])
    assert not train_scenarios & validation_scenarios
    assert not train_scenarios & test_scenarios
    assert not validation_scenarios & test_scenarios


def test_real_models_persist_reload_and_predict(trained_artifacts: Path, sample_frame: object) -> None:
    sample = sample_frame.head(20)  # type: ignore[attr-defined]
    anomaly = predict_anomalies(load_artifact(trained_artifacts / "anomaly"), sample)
    fraud = predict_fraud(load_artifact(trained_artifacts / "fraud"), sample)
    anomaly_scores = np.array([row["anomaly_score"] for row in anomaly], dtype=float)
    fraud_scores = np.array([row["fraud_probability"] for row in fraud], dtype=float)
    assert len(anomaly) == len(fraud) == 20
    assert np.isfinite(anomaly_scores).all() and ((anomaly_scores >= 0) & (anomaly_scores <= 1)).all()
    assert np.isfinite(fraud_scores).all() and ((fraud_scores >= 0) & (fraud_scores <= 1)).all()


def test_known_suspicious_scenarios_rank_higher(trained_artifacts: Path, sample_frame: object) -> None:
    frame = sample_frame  # type: ignore[assignment]
    fraud_rows = predict_fraud(load_artifact(trained_artifacts / "fraud"), frame)
    anomaly_rows = predict_anomalies(load_artifact(trained_artifacts / "anomaly"), frame)
    scores = np.array([row["fraud_probability"] for row in fraud_rows])
    anomaly_scores = np.array([row["anomaly_score"] for row in anomaly_rows])
    labels = frame["label"].to_numpy()
    assert scores[labels == 1].mean() > scores[labels == 0].mean()
    assert anomaly_scores[labels == 1].mean() > anomaly_scores[labels == 0].mean()
