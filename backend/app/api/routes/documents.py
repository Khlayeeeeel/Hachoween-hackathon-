from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, File, HTTPException, Request, UploadFile, status

from app.services.document_service import DocumentService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/documents", tags=["documents"])
_service = DocumentService()


@router.get("")
def list_documents() -> dict[str, Any]:
    docs = _service.list_documents()
    return {"documents": docs}


@router.post("/upload")
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
) -> dict[str, Any]:
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"error": {"code": "EMPTY_FILE", "message": "Uploaded file is empty."}},
        )

    try:
        record = _service.process_and_save(file.filename or "uploaded_file", content)
        return {"document": record}
    except Exception as e:
        logger.exception("Failed to process uploaded document: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"error": {"code": "PROCESSING_FAILED", "message": f"Processing failed: {e}"}},
        ) from e


@router.post("/import-workspace")
async def import_workspace(payload: dict[str, Any]) -> dict[str, Any]:
    path = payload.get("path")
    if not path:
        raise HTTPException(status_code=400, detail="Missing path")
    from pathlib import Path

    file_path = Path(path)
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="File not found in workspace")
    content = file_path.read_bytes()
    record = _service.process_and_save(file_path.name, content)
    return {"document": record}


@router.get("/{document_id}")
def get_document(document_id: str) -> dict[str, Any]:
    doc = _service.get_document(document_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "NOT_FOUND", "message": "Document not found."}},
        )
    return {"document": doc, "summary_citations": []}


@router.get("/{document_id}/pages")
def get_pages(document_id: str) -> dict[str, Any]:
    pages = _service.get_pages(document_id)
    return {"pages": pages}


@router.get("/{document_id}/fields")
def get_fields(document_id: str) -> dict[str, Any]:
    fields = _service.get_fields(document_id)
    return {"fields": fields}


@router.post("/{document_id}/summarize")
def summarize(document_id: str) -> dict[str, Any]:
    doc = _service.get_document(document_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "NOT_FOUND", "message": "Document not found."}},
        )
    return {"document": doc, "summary_citations": []}


@router.delete("/{document_id}")
def delete_document(document_id: str, confirm: bool = False) -> dict[str, Any]:
    if not confirm:
        raise HTTPException(status_code=400, detail="Confirmation required")
    deleted = _service.delete_document(document_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"status": "deleted", "id": document_id}
