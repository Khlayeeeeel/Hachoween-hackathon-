from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field

from app.core.config import Settings
from app.data.generator import GeneratorConfig, generate_dataset, save_dataset
from app.data.loader import load_dataset
from app.features.engineering import build_processed_dataset

router = APIRouter(prefix="/data", tags=["data"])


class GenerateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rows: int = Field(default=10_000, ge=100)
    seed: int = Field(default=42, ge=0, le=2_147_483_647)
    suspicious_rate: float = Field(default=0.06, ge=0.001, le=0.5)


@router.post("/generate", status_code=status.HTTP_201_CREATED)
def generate(payload: GenerateRequest, request: Request) -> dict[str, object]:
    settings: Settings = request.app.state.settings
    if payload.rows > settings.max_generation_rows:
        raise HTTPException(status_code=413, detail=f"rows exceeds limit of {settings.max_generation_rows}")
    frame = generate_dataset(GeneratorConfig(rows=payload.rows, seed=payload.seed, suspicious_rate=payload.suspicious_rate))
    save_dataset(frame, settings.raw_data_path)
    save_dataset(build_processed_dataset(frame), settings.processed_data_path)
    return {
        "rows": len(frame),
        "seed": payload.seed,
        "normal_rows": int(frame["label"].eq(0).sum()),
        "suspicious_rows": int(frame["label"].eq(1).sum()),
        "sectors": frame["sector"].value_counts().to_dict(),
    }


@router.get("/statistics")
def statistics(request: Request) -> dict[str, object]:
    path: Path = request.app.state.settings.processed_data_path
    try:
        frame = load_dataset(path)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail="Dataset unavailable. Call POST /api/v1/data/generate first.") from error
    return {
        "rows": len(frame),
        "label_distribution": frame["label"].value_counts().sort_index().to_dict(),
        "sector_distribution": frame["sector"].value_counts().to_dict(),
        "scenario_distribution": frame["scenario_type"].value_counts().to_dict(),
        "amount": {"mean": float(frame["amount"].mean()), "median": float(frame["amount"].median())},
    }
