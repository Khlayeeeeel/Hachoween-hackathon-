from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables prefixed with MIRAGE_."""

    model_config = SettingsConfigDict(
        env_prefix="MIRAGE_",
        env_file=".env",
        extra="ignore",
        populate_by_name=True,
    )

    app_name: str = "MIRAGE AI Backend"
    api_prefix: str = "/api/v1"
    log_level: str = "INFO"
    raw_data_path: Path = BACKEND_DIR / "datasets" / "raw" / "transactions.csv"
    processed_data_path: Path = BACKEND_DIR / "datasets" / "processed" / "transactions.csv"
    artifact_dir: Path = BACKEND_DIR / "artifacts"
    ulb_dataset_path: Path = BACKEND_DIR / "datasets" / "external" / "ulb_creditcard" / "creditcard.csv"
    ulb_artifact_dir: Path = BACKEND_DIR / "artifacts" / "benchmarks" / "ulb"
    static_dir: Path = BACKEND_DIR / "frontend"
    max_generation_rows: int = Field(default=100_000, ge=100, le=1_000_000)
    max_batch_size: int = Field(default=1_000, ge=1, le=10_000)
    max_dossier_upload_bytes: int = Field(default=50 * 1024 * 1024, ge=1_024, le=250 * 1024 * 1024)
    cors_origins: str = "http://localhost:3000"
    model_version: str = "1.0.0"
    gemini_api_key: SecretStr | None = Field(
        default=None,
        validation_alias=AliasChoices("MIRAGE_GEMINI_API_KEY", "GEMINI_API_KEY", "API_KEY"),
    )
    gemini_model: str = Field(
        default="gemini-3.5-flash-lite",
        validation_alias=AliasChoices("MIRAGE_GEMINI_MODEL", "GEMINI_MODEL"),
    )
    gemini_max_audio_bytes: int = Field(default=8 * 1024 * 1024, ge=1_024, le=20 * 1024 * 1024)
    gemini_request_timeout_ms: int = Field(default=15_000, ge=5_000, le=60_000)
    gemini_retry_attempts: int = Field(default=2, ge=1, le=3)

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
