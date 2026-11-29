from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import FileResponse

from app.api.routes.dependencies import get_insurance_dossier_service
from app.core.config import BACKEND_DIR
from app.services.insurance_dossier_service import InsuranceDossierService

router = APIRouter(prefix="/insurance", tags=["insurance dossier OCR"])


@router.get("/demo-archive", response_class=FileResponse)
def demo_archive() -> FileResponse:
    path = BACKEND_DIR / "datasets" / "demo_insurance_dossiers.zip"
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Run: python -m scripts.create_insurance_demo_dossiers")
    return FileResponse(path, media_type="application/zip", filename="mirage_insurance_demo_dossiers.zip")


@router.post("/analyze-zip")
async def analyze_zip(
    request: Request,
    service: InsuranceDossierService = Depends(get_insurance_dossier_service),
) -> dict[str, object]:
    content_length = int(request.headers.get("content-length", "0") or 0)
    limit = request.app.state.settings.max_dossier_upload_bytes
    if content_length > limit:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="ZIP upload exceeds the configured limit")
    content_type = request.headers.get("content-type", "")
    if content_type.startswith("multipart/form-data"):
        form = await request.form()
        uploaded = form.get("file")
        if not uploaded:
            for val in form.values():
                if hasattr(val, "read"):
                    uploaded = val
                    break
        if not uploaded:
            raise HTTPException(status_code=422, detail="No file found in multipart form data")
        content = await uploaded.read()
    else:
        content = await request.body()
    if not content:
        raise HTTPException(status_code=422, detail="ZIP body is empty")
    if len(content) > limit:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="ZIP upload exceeds the configured limit")
    try:
        return service.analyze_zip(content)
    except (RuntimeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/ocr-status")
def ocr_status() -> dict[str, object]:
    try:
        import pymupdf  # noqa: F401
        import rapidocr  # noqa: F401

        available = True
    except ImportError:
        available = False
    return {
        "available": available,
        "supported_extensions": [".pdf", ".png", ".jpg", ".jpeg", ".json", ".csv", ".txt"],
        "install_command": None if available else "pip install -r requirements-ocr.txt",
    }
