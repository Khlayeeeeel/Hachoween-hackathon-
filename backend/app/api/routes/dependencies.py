from fastapi import HTTPException, Request, status

from app.services.anomaly_service import AnomalyService
from app.services.insurance_dossier_service import InsuranceDossierService
from app.services.prediction_service import PredictionService


def get_anomaly_service(request: Request) -> AnomalyService:
    service = getattr(request.app.state, "anomaly_service", None)
    if service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Anomaly model artifact unavailable. Run: python -m scripts.train_anomaly",
        )
    return service


def get_prediction_service(request: Request) -> PredictionService:
    service = getattr(request.app.state, "prediction_service", None)
    if service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Fraud model artifact unavailable. Run: python -m scripts.train_fraud",
        )
    return service


def get_insurance_dossier_service(request: Request) -> InsuranceDossierService:
    service = getattr(request.app.state, "insurance_dossier_service", None)
    if service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Insurance dossier service unavailable. Train both synthetic model artifacts first.",
        )
    return service
