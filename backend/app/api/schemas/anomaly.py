from typing import Literal

from pydantic import BaseModel, Field


class AnomalyPrediction(BaseModel):
    transaction_id: str
    anomaly_score: float = Field(ge=0, le=1)
    is_anomalous: bool
    model: Literal["isolation_forest"]
    model_version: str
    sector: str
    amount: float


class AnomalyBatchResponse(BaseModel):
    predictions: list[AnomalyPrediction]
