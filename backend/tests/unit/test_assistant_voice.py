from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.gemini_voice_service import (
    GeminiVoiceArguments,
    GeminiVoiceResult,
    GeminiVoiceService,
)


def _settings(tmp_path: Path, api_key: str | None = None) -> Settings:
    return Settings(
        _env_file=None,
        artifact_dir=tmp_path / "missing-artifacts",
        ulb_dataset_path=tmp_path / "missing-ulb.csv",
        ulb_artifact_dir=tmp_path / "missing-ulb-artifacts",
        gemini_api_key=api_key,
        gemini_model="gemini-test-model",
    )


def test_assistant_status_reports_text_fallback_without_key(tmp_path: Path) -> None:
    with TestClient(create_app(_settings(tmp_path)), backend="trio") as client:
        response = client.get("/api/v1/assistant/status")
    assert response.status_code == 200
    assert response.json()["provider_mode"] == "text_fallback"
    assert response.json()["gemini_configured"] is False


def test_transcribe_requires_server_side_key(tmp_path: Path) -> None:
    with TestClient(create_app(_settings(tmp_path)), backend="trio") as client:
        response = client.post(
            "/api/v1/assistant/transcribe",
            files={"file": ("voice.webm", b"audio", "audio/webm")},
        )
    assert response.status_code == 503


def test_transcribe_returns_structured_gemini_result(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    def fake_analyze(
        self: GeminiVoiceService,
        *,
        audio: bytes,
        mime_type: str,
    ) -> GeminiVoiceResult:
        assert audio == b"audio"
        assert mime_type == "audio/webm"
        return GeminiVoiceResult(
            transcript="open investigations",
            language="English",
            reply="I understood a request to open Investigations. Review it before execution.",
            suggested_intent="open_application",
            arguments=GeminiVoiceArguments(app_id="investigations"),
        )

    monkeypatch.setattr(GeminiVoiceService, "analyze", fake_analyze)

    with TestClient(create_app(_settings(tmp_path, api_key="test-key")), backend="trio") as client:
        response = client.post(
            "/api/v1/assistant/transcribe",
            files={"file": ("voice.webm", b"audio", "audio/webm;codecs=opus")},
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["provider_mode"] == "gemini_cloud"
    assert payload["transcript"] == "open investigations"
    assert payload["suggested_intent"] == "open_application"
    assert payload["arguments"] == {"app_id": "investigations"}


def test_transcribe_rejects_unsupported_audio(tmp_path: Path) -> None:
    with TestClient(create_app(_settings(tmp_path, api_key="test-key")), backend="trio") as client:
        response = client.post(
            "/api/v1/assistant/transcribe",
            files={"file": ("voice.txt", b"not-audio", "text/plain")},
        )
    assert response.status_code == 415
