from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_documents_lifecycle(tmp_path: Path) -> None:
    settings = Settings(
        artifact_dir=tmp_path / "artifacts",
        raw_data_path=tmp_path / "raw.csv",
        processed_data_path=tmp_path / "processed.csv",
        ulb_dataset_path=tmp_path / "ulb.csv",
        ulb_artifact_dir=tmp_path / "ulb_art",
    )
    with TestClient(create_app(settings)) as client:
        # Check initial empty
        res = client.get("/api/v1/documents")
        assert res.status_code == 200
        assert "documents" in res.json()

        # Upload a sample document
        sample_text = b"Claim ID: CLM-TEST-1234\nDate: 2026-11-29\nAmount: 4500 TND\nSupporting note for testing."
        upload_res = client.post(
            "/api/v1/documents/upload",
            files={"file": ("claim_note.txt", sample_text, "text/plain")},
        )
        assert upload_res.status_code == 200
        doc = upload_res.json()["document"]
        doc_id = doc["id"]
        assert doc["display_name"] == "claim_note.txt"
        assert doc["processing_status"] == "ready"

        # Fetch detail
        detail_res = client.get(f"/api/v1/documents/{doc_id}")
        assert detail_res.status_code == 200
        assert detail_res.json()["document"]["id"] == doc_id

        # Fetch pages
        pages_res = client.get(f"/api/v1/documents/{doc_id}/pages")
        assert pages_res.status_code == 200
        assert len(pages_res.json()["pages"]) >= 1

        # Fetch fields
        fields_res = client.get(f"/api/v1/documents/{doc_id}/fields")
        assert fields_res.status_code == 200
        fields = fields_res.json()["fields"]
        assert any(f["field_name"] == "Amount" for f in fields)
        assert any(f["field_name"] == "Date" for f in fields)

        # Delete
        del_res = client.delete(f"/api/v1/documents/{doc_id}?confirm=true")
        assert del_res.status_code == 200
