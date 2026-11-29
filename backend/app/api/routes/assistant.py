from __future__ import annotations

from typing import Any

from fastapi import APIRouter

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.get("/status")
def assistant_status() -> dict[str, Any]:
    return {
        "provider_mode": "text_fallback",
        "whisper_configured": False,
        "available_actions": ["open_app", "search_documents", "run_terminal"],
    }


@router.get("/audit")
def assistant_audit() -> dict[str, Any]:
    return {"events": []}
