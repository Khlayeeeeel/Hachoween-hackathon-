from fastapi import APIRouter, Request

router = APIRouter(tags=["health"])


@router.get("/health")
def health(request: Request) -> dict[str, object]:
    anomaly = getattr(request.app.state, "anomaly_service", None) is not None
    fraud = getattr(request.app.state, "prediction_service", None) is not None
    ulb = getattr(request.app.state, "ulb_benchmark_service", None) is not None
    insurance = getattr(request.app.state, "insurance_dossier_service", None) is not None
    return {
        "status": "ok" if anomaly and fraud else "degraded",
        "models": {"anomaly": anomaly, "fraud": fraud, "ulb_benchmark": ulb, "insurance_dossier_ocr": insurance},
    }
