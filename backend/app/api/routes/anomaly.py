import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.routes.dependencies import get_anomaly_service
from app.api.schemas.anomaly import AnomalyBatchResponse, AnomalyPrediction
from app.api.schemas.transaction import TransactionBatchInput, TransactionInput
from app.services.anomaly_service import AnomalyService

router = APIRouter(prefix="/anomaly", tags=["anomaly"])


def _frame(items: list[TransactionInput]) -> pd.DataFrame:
    return pd.DataFrame([item.model_dump() for item in items])


@router.post("/predict", response_model=AnomalyPrediction)
def predict(payload: TransactionInput, service: AnomalyService = Depends(get_anomaly_service)) -> dict[str, object]:
    return service.predict(_frame([payload]))[0]


@router.post("/predict/batch", response_model=AnomalyBatchResponse)
def predict_batch(
    payload: TransactionBatchInput,
    request: Request,
    service: AnomalyService = Depends(get_anomaly_service),
) -> dict[str, object]:
    limit = request.app.state.settings.max_batch_size
    if len(payload.transactions) > limit:
        raise HTTPException(status_code=413, detail=f"Batch exceeds limit of {limit}")
    return {"predictions": service.predict(_frame(payload.transactions))}


@router.get("/model-info")
def model_info(service: AnomalyService = Depends(get_anomaly_service)) -> dict[str, object]:
    return service.info
