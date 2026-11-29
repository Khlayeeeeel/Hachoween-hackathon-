from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.services.ulb_benchmark_service import ULBBenchmarkService

router = APIRouter(prefix="/benchmark/ulb", tags=["real-data benchmark"])


def get_ulb_service(request: Request) -> ULBBenchmarkService:
    service = getattr(request.app.state, "ulb_benchmark_service", None)
    if service is None:
        raise HTTPException(
            status_code=503,
            detail="ULB benchmark unavailable. Download the dataset and run: python -m scripts.train_ulb_benchmark",
        )
    return service


@router.get("/info")
def benchmark_info(service: ULBBenchmarkService = Depends(get_ulb_service)) -> dict[str, object]:
    return service.info


@router.get("/samples")
def benchmark_samples(
    class_filter: Literal["all", "fraud", "normal"] = "all",
    limit: int = Query(default=20, ge=1, le=100),
    service: ULBBenchmarkService = Depends(get_ulb_service),
) -> dict[str, object]:
    return {"samples": service.samples(class_filter, limit)}


@router.get("/predict/{row_index}")
def benchmark_predict(
    row_index: int,
    service: ULBBenchmarkService = Depends(get_ulb_service),
) -> dict[str, object]:
    try:
        return service.predict_row(row_index)
    except KeyError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
