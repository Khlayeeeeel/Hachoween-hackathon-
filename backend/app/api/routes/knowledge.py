from __future__ import annotations

from typing import Any

from fastapi import APIRouter

router = APIRouter(prefix="/knowledge", tags=["knowledge"])


@router.get("/status")
def knowledge_status() -> dict[str, Any]:
    return {
        "status": "ready",
        "documents_indexed": 0,
        "embedding_provider": "local_hash",
    }


@router.post("/ask")
def ask_knowledge(payload: dict[str, Any]) -> dict[str, Any]:
    query = payload.get("query", "")
    return {
        "query": query,
        "answer": f"Knowledge search response for: {query}",
        "citations": [],
    }
