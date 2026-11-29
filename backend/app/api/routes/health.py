from datetime import datetime, timezone
from fastapi import APIRouter, Request

router = APIRouter(tags=["health"])


@router.get("/health")
def health(request: Request) -> dict[str, object]:
    anomaly = getattr(request.app.state, "anomaly_service", None) is not None
    fraud = getattr(request.app.state, "prediction_service", None) is not None
    ulb = getattr(request.app.state, "ulb_benchmark_service", None) is not None
    insurance = getattr(request.app.state, "insurance_dossier_service", None) is not None
    now = datetime.now(timezone.utc).isoformat()
    return {
        "status": "ok" if anomaly and fraud else "degraded",
        "version": "0.1.0",
        "engine_mode": "full" if anomaly and fraud else "demo",
        "models": {"anomaly": anomaly, "fraud": fraud, "ulb_benchmark": ulb, "insurance_dossier_ocr": insurance},
        "components": [
            {
                "name": "application_core",
                "status": "ready",
                "mode": "local_fastapi",
                "detail": "FastAPI backend running on 127.0.0.1:8000.",
                "checked_at": now,
            },
            {
                "name": "fraud_model",
                "status": "ready" if fraud else "unavailable",
                "mode": "xgboost",
                "detail": "XGBoost fraud classifier ready." if fraud else "Model not loaded.",
                "checked_at": now,
            },
            {
                "name": "anomaly_model",
                "status": "ready" if anomaly else "unavailable",
                "mode": "isolation_forest",
                "detail": "Isolation Forest anomaly detector ready." if anomaly else "Model not loaded.",
                "checked_at": now,
            },
            {
                "name": "document_intelligence",
                "status": "ready" if insurance else "unavailable",
                "mode": "rapidocr_pymupdf",
                "detail": "RapidOCR + PyMuPDF engine ready." if insurance else "OCR not loaded.",
                "checked_at": now,
            },
        ],
    }
