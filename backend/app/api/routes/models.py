from fastapi import APIRouter, Request

router = APIRouter(prefix="/models", tags=["models"])


@router.get("/metrics")
def metrics(request: Request) -> dict[str, object | None]:
    anomaly = getattr(request.app.state, "anomaly_service", None)
    fraud = getattr(request.app.state, "prediction_service", None)
    return {
        "anomaly": anomaly.info.get("metrics") if anomaly else None,
        "fraud": fraud.info.get("metrics") if fraud else None,
    }
