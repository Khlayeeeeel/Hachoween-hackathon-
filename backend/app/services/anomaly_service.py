from pathlib import Path

import pandas as pd

from app.models.anomaly.predict import predict_anomalies
from app.utils.artifacts import LoadedArtifact, load_artifact


class AnomalyService:
    def __init__(self, artifact: LoadedArtifact) -> None:
        self.artifact = artifact

    @classmethod
    def from_directory(cls, directory: Path) -> "AnomalyService":
        return cls(load_artifact(directory))

    def predict(self, frame: pd.DataFrame) -> list[dict[str, object]]:
        return predict_anomalies(self.artifact, frame)

    @property
    def info(self) -> dict[str, object]:
        return self.artifact.metadata
