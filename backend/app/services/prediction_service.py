from pathlib import Path

import pandas as pd

from app.models.fraud.predict import predict_fraud
from app.utils.artifacts import LoadedArtifact, load_artifact


class PredictionService:
    def __init__(self, artifact: LoadedArtifact) -> None:
        self.artifact = artifact

    @classmethod
    def from_directory(cls, directory: Path) -> "PredictionService":
        return cls(load_artifact(directory))

    def predict(self, frame: pd.DataFrame) -> list[dict[str, object]]:
        return predict_fraud(self.artifact, frame)

    @property
    def info(self) -> dict[str, object]:
        return self.artifact.metadata
