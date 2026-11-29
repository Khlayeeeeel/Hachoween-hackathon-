from app.core.config import get_settings
from app.data.loader import load_dataset
from app.models.anomaly.train import AnomalyTrainingConfig, train_anomaly_model


def main() -> None:
    settings = get_settings()
    frame = load_dataset(settings.processed_data_path)
    metadata = train_anomaly_model(
        frame,
        settings.artifact_dir / "anomaly",
        AnomalyTrainingConfig(model_version=settings.model_version),
    )
    print(f"Isolation Forest trained. Metrics: {metadata['metrics']}")


if __name__ == "__main__":
    main()
