from app.core.config import get_settings
from app.data.loader import load_dataset
from app.models.fraud.train import FraudTrainingConfig, train_fraud_model


def main() -> None:
    settings = get_settings()
    frame = load_dataset(settings.processed_data_path)
    metadata = train_fraud_model(
        frame,
        settings.artifact_dir / "fraud",
        FraudTrainingConfig(model_version=settings.model_version),
    )
    print(f"XGBoost trained. Metrics: {metadata['metrics']}")


if __name__ == "__main__":
    main()
