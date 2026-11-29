from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import anomaly, assistant, benchmark, data, documents, health, insurance, investigations, knowledge, models, prediction
from app.core.config import Settings, get_settings
from app.core.logging import configure_logging
from app.services.anomaly_service import AnomalyService
from app.services.insurance_dossier_service import InsuranceDossierService
from app.services.prediction_service import PredictionService
from app.services.ulb_benchmark_service import ULBBenchmarkService

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    active = settings or get_settings()
    configure_logging(active.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.settings = active
        app.state.anomaly_service = None
        app.state.prediction_service = None
        app.state.ulb_benchmark_service = None
        app.state.insurance_dossier_service = None
        try:
            app.state.anomaly_service = AnomalyService.from_directory(active.artifact_dir / "anomaly")
        except (FileNotFoundError, ValueError) as error:
            logger.warning("Anomaly artifact unavailable: %s", error)
        try:
            app.state.prediction_service = PredictionService.from_directory(active.artifact_dir / "fraud")
        except (FileNotFoundError, ValueError) as error:
            logger.warning("Fraud artifact unavailable: %s", error)
        try:
            app.state.ulb_benchmark_service = ULBBenchmarkService.from_paths(
                active.ulb_dataset_path,
                active.ulb_artifact_dir,
            )
        except (FileNotFoundError, ValueError) as error:
            logger.warning("ULB benchmark unavailable: %s", error)
        if app.state.anomaly_service is not None and app.state.prediction_service is not None:
            app.state.insurance_dossier_service = InsuranceDossierService(
                anomaly=app.state.anomaly_service,
                prediction=app.state.prediction_service,
            )
        yield

    app = FastAPI(title=active.app_name, version=active.model_version, lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=active.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content=jsonable_encoder({"error": "validation_error", "details": error.errors()}),
        )

    @app.exception_handler(Exception)
    async def unexpected_error(_: Request, error: Exception) -> JSONResponse:
        logger.exception("Unhandled API error", exc_info=error)
        return JSONResponse(status_code=500, content={"error": "internal_server_error", "detail": "Unexpected server error"})

    for router in (
        health.router,
        data.router,
        anomaly.router,
        prediction.router,
        models.router,
        benchmark.router,
        insurance.router,
        documents.router,
        investigations.router,
        assistant.router,
        knowledge.router,
    ):
        app.include_router(router, prefix=active.api_prefix)
    if active.static_dir.is_dir():
        app.mount("/demo", StaticFiles(directory=str(active.static_dir), html=True), name="demo")
    return app


app = create_app()
