from __future__ import annotations

import logging
from typing import Any

from anyio import to_thread
from fastapi import APIRouter, File, HTTPException, Request, UploadFile, status
from google.genai import errors as genai_errors

from app.core.config import Settings
from app.services.gemini_voice_service import GeminiVoiceService

router = APIRouter(prefix="/assistant", tags=["assistant"])
logger = logging.getLogger(__name__)

SUPPORTED_AUDIO_TYPES = {
    "audio/aac",
    "audio/flac",
    "audio/m4a",
    "audio/mp4",
    "audio/mpeg",
    "audio/mp3",
    "audio/ogg",
    "audio/opus",
    "audio/wav",
    "audio/webm",
}


def _settings(request: Request) -> Settings:
    return request.app.state.settings


@router.get("/status")
def assistant_status(request: Request) -> dict[str, Any]:
    settings = _settings(request)
    gemini_configured = settings.gemini_api_key is not None
    return {
        "provider_mode": "gemini_cloud" if gemini_configured else "text_fallback",
        "voice_configured": gemini_configured,
        "gemini_configured": gemini_configured,
        "whisper_configured": False,
        "model": settings.gemini_model if gemini_configured else None,
        "request_timeout_ms": settings.gemini_request_timeout_ms if gemini_configured else None,
        "available_actions": [
            "open_application",
            "create_workspace_folder",
            "open_workspace_path",
            "search_workspace",
            "summarize_selected_document",
            "show_selected_finding_evidence",
            "open_latest_investigation",
        ],
    }


@router.post("/transcribe")
async def assistant_transcribe(request: Request, file: UploadFile = File(...)) -> dict[str, Any]:
    settings = _settings(request)
    if settings.gemini_api_key is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini voice processing is not configured.",
        )

    mime_type = (file.content_type or "").split(";", maxsplit=1)[0].lower()
    if mime_type not in SUPPORTED_AUDIO_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported audio type: {mime_type or 'unknown'}.",
        )

    audio = await file.read(settings.gemini_max_audio_bytes + 1)
    await file.close()
    if not audio:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The audio recording is empty.")
    if len(audio) > settings.gemini_max_audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="The audio recording exceeds the configured size limit.",
        )

    api_key = settings.gemini_api_key.get_secret_value()
    model = settings.gemini_model
    timeout_ms = settings.gemini_request_timeout_ms
    retry_attempts = settings.gemini_retry_attempts
    try:
        result = await to_thread.run_sync(
            lambda: GeminiVoiceService(
                api_key=api_key,
                model=model,
                timeout_ms=timeout_ms,
                retry_attempts=retry_attempts,
            ).analyze(
                audio=audio,
                mime_type=mime_type,
            ),
        )
    except genai_errors.ServerError as error:
        logger.warning("Gemini voice service unavailable (%s)", type(error).__name__)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini is temporarily unavailable. Please retry in a moment or use typed input.",
        ) from error
    except Exception as error:
        logger.warning("Gemini voice processing failed (%s)", type(error).__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini could not process this recording. Try again or use typed input.",
        ) from error

    return {
        "provider_mode": "gemini_cloud",
        "transcript": result.transcript,
        "language": result.language,
        "reply": result.reply,
        "suggested_intent": result.suggested_intent,
        "arguments": result.arguments.model_dump(exclude_none=True),
    }


@router.get("/audit")
def assistant_audit() -> dict[str, Any]:
    # Raw audio and transcripts are intentionally not stored in this endpoint.
    return {"events": []}
