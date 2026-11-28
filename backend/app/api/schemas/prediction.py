from typing import Literal

from pydantic import BaseModel, Field


class FraudPrediction(BaseModel):
    transaction_id: str
    predicted_class: Literal[0, 1]
    fraud_probability: float = Field(ge=0, le=1)
    risk_level: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    model: Literal["xgboost"]
    model_version: str


class FraudBatchResponse(BaseModel):
    predictions: list[FraudPrediction]
