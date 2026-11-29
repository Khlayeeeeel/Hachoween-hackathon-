import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.routes.dependencies import get_prediction_service
from app.api.schemas.prediction import FraudBatchResponse, FraudPrediction
from app.api.schemas.transaction import TransactionBatchInput, TransactionInput
from app.services.prediction_service import PredictionService

router = APIRouter(prefix="/prediction", tags=["fraud prediction"])


def _frame(items: list[TransactionInput]) -> pd.DataFrame:
    return pd.DataFrame([item.model_dump() for item in items])


@router.post("/fraud", response_model=FraudPrediction)
def predict(payload: TransactionInput, service: PredictionService = Depends(get_prediction_service)) -> dict[str, object]:
    return service.predict(_frame([payload]))[0]


@router.post("/fraud/batch", response_model=FraudBatchResponse)
def predict_batch(
    payload: TransactionBatchInput,
    request: Request,
    service: PredictionService = Depends(get_prediction_service),
) -> dict[str, object]:
    limit = request.app.state.settings.max_batch_size
    if len(payload.transactions) > limit:
        raise HTTPException(status_code=413, detail=f"Batch exceeds limit of {limit}")
    return {"predictions": service.predict(_frame(payload.transactions))}


@router.get("/model-info")
def model_info(service: PredictionService = Depends(get_prediction_service)) -> dict[str, object]:
    return service.info
