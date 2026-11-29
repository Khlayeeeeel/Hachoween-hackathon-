import io
import json
import zipfile
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_health_and_model_information(client: TestClient) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert client.get("/api/v1/anomaly/model-info").status_code == 200
    assert client.get("/api/v1/prediction/model-info").status_code == 200
    metrics = client.get("/api/v1/models/metrics")
    assert metrics.status_code == 200
    assert metrics.json()["anomaly"]["f1"] >= 0


def test_generation_and_statistics(client: TestClient) -> None:
    response = client.post("/api/v1/data/generate", json={"rows": 300, "seed": 13})
    assert response.status_code == 201
    assert response.json()["rows"] == 300
    assert client.app.state.settings.processed_data_path.is_file()
    stats = client.get("/api/v1/data/statistics")
    assert stats.status_code == 200
    assert stats.json()["rows"] == 300


def test_single_and_batch_predictions(client: TestClient, banking_payload: dict[str, object]) -> None:
    anomaly = client.post("/api/v1/anomaly/predict", json=banking_payload)
    fraud = client.post("/api/v1/prediction/fraud", json=banking_payload)
    assert anomaly.status_code == fraud.status_code == 200
    assert 0 <= anomaly.json()["anomaly_score"] <= 1
    assert 0 <= fraud.json()["fraud_probability"] <= 1
    batch = client.post("/api/v1/prediction/fraud/batch", json={"transactions": [banking_payload, banking_payload]})
    assert batch.status_code == 200
    assert len(batch.json()["predictions"]) == 2
    anomaly_batch = client.post(
        "/api/v1/anomaly/predict/batch",
        json={"transactions": [banking_payload, banking_payload]},
    )
    assert anomaly_batch.status_code == 200
    assert len(anomaly_batch.json()["predictions"]) == 2


def test_invalid_payload_and_missing_artifacts(
    tmp_path: Path,
    client: TestClient,
    banking_payload: dict[str, object],
) -> None:
    invalid = {**banking_payload, "hour_of_day": 27}
    assert client.post("/api/v1/anomaly/predict", json=invalid).status_code == 422
    settings = Settings(
        artifact_dir=tmp_path / "missing",
        ulb_dataset_path=tmp_path / "missing_ulb.csv",
        ulb_artifact_dir=tmp_path / "missing_ulb_artifacts",
    )
    with TestClient(create_app(settings), backend="trio") as missing_client:
        unavailable = missing_client.post("/api/v1/anomaly/predict", json=banking_payload)
        assert unavailable.status_code == 503
        assert "train_anomaly" in unavailable.json()["detail"]


def test_ulb_benchmark_interface(benchmark_client: TestClient) -> None:
    info = benchmark_client.get("/api/v1/benchmark/ulb/info")
    assert info.status_code == 200
    assert info.json()["dataset"]["partitions"]["test"]["rows"] == 100
    samples = benchmark_client.get("/api/v1/benchmark/ulb/samples?class_filter=fraud&limit=3")
    assert samples.status_code == 200
    records = samples.json()["samples"]
    assert len(records) == 3
    assert all(record["actual_label"] == 1 for record in records)
    prediction = benchmark_client.get(f"/api/v1/benchmark/ulb/predict/{records[0]['row_index']}")
    assert prediction.status_code == 200
    payload = prediction.json()
    assert payload["ground_truth"]["actual_label"] == 1
    assert 0 <= payload["xgboost"]["score"] <= 1
    assert 0 <= payload["isolation_forest"]["score"] <= 1
    assert len(payload["transformed_features"]) == 32
    isolation_info = info.json()["models"]["isolation_forest"]
    assert isolation_info["estimators"] == 10
    assert isolation_info["max_samples"] == 100
    assert len(isolation_info["selected_features"]) == 4
    assert benchmark_client.get("/demo/").status_code == 200


def test_insurance_dossier_json_upload(client: TestClient) -> None:
    claim = {
        "claim_id": "CLM-API-1",
        "claim_amount": 1500,
        "currency": "TND",
        "policy_age_days": 1200,
        "customer_tenure_days": 1700,
        "previous_event_count": 22,
        "average_claim_amount": 1400,
        "claims_last_24h": 1,
        "claims_last_1h": 0,
        "new_provider": False,
        "weekend_claim": False,
        "submission_hour": 12,
        "previous_claims": 1,
    }
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("api_test/claim.json", json.dumps(claim))
    response = client.post("/api/v1/insurance/analyze-zip", content=buffer.getvalue(), headers={"content-type": "application/zip"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["dossier_count"] == 1
    assert payload["dossiers"][0]["status"] == "SCORED"
    assert payload["dossiers"][0]["claim"]["transaction_id"] == "CLM-API-1"
    status_response = client.get("/api/v1/insurance/ocr-status")
    assert status_response.status_code == 200
    assert status_response.json()["available"] is True
