from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.benchmarks.ulb import ULBBenchmarkConfig, train_ulb_benchmark
from app.core.config import Settings
from app.data.generator import GeneratorConfig, generate_dataset
from app.main import create_app
from app.models.anomaly.train import AnomalyTrainingConfig, train_anomaly_model
from app.models.fraud.train import FraudTrainingConfig, train_fraud_model


@pytest.fixture(scope="session")
def sample_frame() -> Any:
    return generate_dataset(GeneratorConfig(rows=1_200, seed=91, customers=100, suspicious_rate=0.08))


@pytest.fixture(scope="session")
def trained_artifacts(tmp_path_factory: pytest.TempPathFactory, sample_frame: Any) -> Path:
    directory = tmp_path_factory.mktemp("artifacts")
    train_anomaly_model(sample_frame, directory / "anomaly", AnomalyTrainingConfig(n_estimators=50, seed=19))
    train_fraud_model(
        sample_frame,
        directory / "fraud",
        FraudTrainingConfig(n_estimators=40, max_depth_candidates=(3,), seed=19),
    )
    return directory


@pytest.fixture()
def client(tmp_path: Path, trained_artifacts: Path) -> TestClient:
    settings = Settings(
        artifact_dir=trained_artifacts,
        raw_data_path=tmp_path / "raw.csv",
        processed_data_path=tmp_path / "processed.csv",
        ulb_dataset_path=tmp_path / "missing_ulb.csv",
        ulb_artifact_dir=tmp_path / "missing_ulb_artifacts",
        max_generation_rows=2_000,
        max_batch_size=10,
    )
    with TestClient(create_app(settings), backend="trio") as test_client:
        yield test_client


@pytest.fixture(scope="session")
def trained_ulb_benchmark(tmp_path_factory: pytest.TempPathFactory) -> tuple[Path, Path]:
    directory = tmp_path_factory.mktemp("ulb_benchmark")
    dataset_path = directory / "creditcard.csv"
    rows = 500
    labels = [1 if index % 25 == 0 else 0 for index in range(rows)]
    data: dict[str, object] = {
        "Time": list(range(rows)),
        "Amount": [float(10 + index % 50) for index in range(rows)],
        "Class": labels,
    }
    for feature in range(1, 29):
        data[f"V{feature}"] = [float(label * (5 if feature <= 3 else 0.1) + (index % 7) / 20) for index, label in enumerate(labels)]
    pd.DataFrame(data).to_csv(dataset_path, index=False)
    artifact_dir = directory / "artifacts"
    train_ulb_benchmark(
        dataset_path,
        artifact_dir,
        ULBBenchmarkConfig(
            anomaly_estimators=10,
            anomaly_max_samples=100,
            fraud_estimators=10,
            fraud_depth_candidates=(2,),
        ),
    )
    return dataset_path, artifact_dir


@pytest.fixture()
def benchmark_client(
    tmp_path: Path,
    trained_artifacts: Path,
    trained_ulb_benchmark: tuple[Path, Path],
) -> TestClient:
    dataset_path, ulb_artifact_dir = trained_ulb_benchmark
    settings = Settings(
        artifact_dir=trained_artifacts,
        raw_data_path=tmp_path / "raw.csv",
        processed_data_path=tmp_path / "processed.csv",
        ulb_dataset_path=dataset_path,
        ulb_artifact_dir=ulb_artifact_dir,
    )
    with TestClient(create_app(settings), backend="trio") as test_client:
        yield test_client


@pytest.fixture()
def banking_payload() -> dict[str, object]:
    return {
        "transaction_id": "TXN-API-001",
        "sector": "banking",
        "transaction_type": "transfer",
        "amount": 1200.0,
        "currency": "TND",
        "account_age_days": 900,
        "customer_age_days": 3000,
        "previous_transaction_count": 18,
        "average_transaction_amount": 450.0,
        "transaction_frequency_24h": 2,
        "transaction_velocity_1h": 1,
        "recipient_is_new": False,
        "is_weekend": False,
        "hour_of_day": 14,
        "claim_history_count": 0,
    }
