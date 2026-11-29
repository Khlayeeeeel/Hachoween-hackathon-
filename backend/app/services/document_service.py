from __future__ import annotations

import hashlib
import logging
import re
import sqlite3
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import numpy as np

logger = logging.getLogger(__name__)

DB_PATH = Path("data") / "mirage_documents.db"


def _init_db(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL,
                display_name TEXT NOT NULL,
                document_type TEXT NOT NULL,
                mime_type TEXT NOT NULL,
                file_size_bytes INTEGER NOT NULL,
                sha256 TEXT NOT NULL,
                storage_id TEXT NOT NULL,
                processing_status TEXT NOT NULL,
                page_count INTEGER NOT NULL,
                summary_mode TEXT,
                summary_text TEXT,
                knowledge_approved INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS pages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                text TEXT NOT NULL,
                char_count INTEGER NOT NULL,
                extraction_method TEXT NOT NULL,
                confidence REAL,
                FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS fields (
                id TEXT PRIMARY KEY,
                document_id TEXT NOT NULL,
                field_name TEXT NOT NULL,
                original_value TEXT NOT NULL,
                normalized_value TEXT,
                value_type TEXT NOT NULL,
                currency TEXT,
                page_number INTEGER NOT NULL,
                text_anchor TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE
            )
            """
        )
        conn.commit()


class DocumentService:
    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = db_path
        _init_db(self.db_path)
        self._ocr_engine: Any | None = None

    def _get_ocr(self) -> Any:
        if self._ocr_engine is None:
            try:
                from rapidocr import RapidOCR

                self._ocr_engine = RapidOCR()
            except Exception as e:
                logger.warning("RapidOCR initialization failed: %s", e)
                return None
        return self._ocr_engine

    def _run_ocr_image(self, image_bytes: bytes) -> tuple[str, float | None]:
        ocr = self._get_ocr()
        if not ocr:
            return "", None
        try:
            result = ocr(image_bytes)
            texts = result.txts or ()
            scores = [float(s) for s in (result.scores or ())]
            confidence = float(np.mean(scores)) if scores else None
            return "\n".join(texts), confidence
        except Exception as e:
            logger.error("OCR execution error: %s", e)
            return "", None

    def process_and_save(
        self,
        filename: str,
        content: bytes,
        workspace_id: str = "default",
    ) -> dict[str, Any]:
        doc_id = f"doc_{uuid.uuid4().hex[:12]}"
        now = datetime.now(UTC).isoformat()
        sha256 = hashlib.sha256(content).hexdigest()
        file_size = len(content)

        lower_name = filename.lower()
        if lower_name.endswith(".pdf"):
            mime_type = "application/pdf"
            doc_type = "pdf"
        elif lower_name.endswith((".png", ".jpg", ".jpeg")):
            mime_type = "image/png" if lower_name.endswith(".png") else "image/jpeg"
            doc_type = "image"
        elif lower_name.endswith(".json"):
            mime_type = "application/json"
            doc_type = "json"
        elif lower_name.endswith(".csv"):
            mime_type = "text/csv"
            doc_type = "csv"
        else:
            mime_type = "text/plain"
            doc_type = "text"

        pages_data: list[dict[str, Any]] = []

        if doc_type == "pdf":
            try:
                import pymupdf

                pdf = pymupdf.open(stream=content, filetype="pdf")
                page_count = len(pdf)
                for page_idx in range(page_count):
                    page = pdf.load_page(page_idx)
                    text = page.get_text().strip()
                    if len(text) >= 20:
                        pages_data.append(
                            {
                                "page_number": page_idx + 1,
                                "text": text,
                                "char_count": len(text),
                                "extraction_method": "pdf_text",
                                "confidence": None,
                            }
                        )
                    else:
                        pix = page.get_pixmap(matrix=pymupdf.Matrix(2.0, 2.0), alpha=False)
                        ocr_text, ocr_conf = self._run_ocr_image(pix.tobytes("png"))
                        pages_data.append(
                            {
                                "page_number": page_idx + 1,
                                "text": ocr_text or "(No text extracted)",
                                "char_count": len(ocr_text),
                                "extraction_method": "ocr" if ocr_text else "none",
                                "confidence": ocr_conf,
                            }
                        )
            except Exception as e:
                logger.error("Failed to parse PDF with PyMuPDF: %s", e)
                pages_data.append(
                    {
                        "page_number": 1,
                        "text": f"Error parsing PDF: {e}",
                        "char_count": 0,
                        "extraction_method": "none",
                        "confidence": None,
                    }
                )
        elif doc_type == "image":
            ocr_text, ocr_conf = self._run_ocr_image(content)
            pages_data.append(
                {
                    "page_number": 1,
                    "text": ocr_text or "(No text detected)",
                    "char_count": len(ocr_text),
                    "extraction_method": "ocr" if ocr_text else "none",
                    "confidence": ocr_conf,
                }
            )
        else:
            text = content.decode("utf-8", errors="replace")
            pages_data.append(
                {
                    "page_number": 1,
                    "text": text,
                    "char_count": len(text),
                    "extraction_method": "text",
                    "confidence": None,
                }
            )

        full_text = "\n\n".join(p["text"] for p in pages_data)

        # Field extraction
        fields_data: list[dict[str, Any]] = []
        # Look for dates
        date_match = re.search(r"\b(\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4})\b", full_text)
        if date_match:
            fields_data.append(
                {
                    "id": f"fld_{uuid.uuid4().hex[:8]}",
                    "document_id": doc_id,
                    "field_name": "Date",
                    "original_value": date_match.group(1),
                    "normalized_value": date_match.group(1),
                    "value_type": "date",
                    "currency": None,
                    "page_number": 1,
                    "text_anchor": date_match.group(0),
                }
            )

        # Look for currency / amounts
        amt_match = re.search(r"(\$|€|TND|USD|EUR)\s?([\d,]+\.?\d*)", full_text)
        if not amt_match:
            amt_match = re.search(r"([\d,]+\.?\d*)\s?(TND|DT|USD|EUR|\$)", full_text)
        if amt_match:
            val = amt_match.group(1) if amt_match.group(1).replace(".", "").isdigit() else amt_match.group(2)
            cur = amt_match.group(2) if val == amt_match.group(1) else amt_match.group(1)
            fields_data.append(
                {
                    "id": f"fld_{uuid.uuid4().hex[:8]}",
                    "document_id": doc_id,
                    "field_name": "Amount",
                    "original_value": amt_match.group(0),
                    "normalized_value": val.replace(",", ""),
                    "value_type": "currency",
                    "currency": cur,
                    "page_number": 1,
                    "text_anchor": amt_match.group(0),
                }
            )

        # Look for Reference or ID
        ref_match = re.search(r"\b([A-Z]{2,4}[-_]\d{4,8})\b", full_text)
        if ref_match:
            fields_data.append(
                {
                    "id": f"fld_{uuid.uuid4().hex[:8]}",
                    "document_id": doc_id,
                    "field_name": "Reference ID",
                    "original_value": ref_match.group(1),
                    "normalized_value": ref_match.group(1),
                    "value_type": "reference",
                    "currency": None,
                    "page_number": 1,
                    "text_anchor": ref_match.group(0),
                }
            )

        # Generate summary
        sentences = [s.strip() for s in re.split(r"[.\n]+", full_text) if len(s.strip()) > 15]
        summary_text = " ".join(sentences[:3]) if sentences else full_text[:200]

        record = {
            "id": doc_id,
            "workspace_id": workspace_id,
            "display_name": filename,
            "document_type": doc_type,
            "mime_type": mime_type,
            "file_size_bytes": file_size,
            "sha256": sha256,
            "storage_id": f"storage_{doc_id}",
            "processing_status": "ready",
            "page_count": len(pages_data),
            "summary_mode": "extractive",
            "summary_text": summary_text,
            "knowledge_approved": False,
            "created_at": now,
            "updated_at": now,
        }

        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                """
                INSERT INTO documents (
                    id, workspace_id, display_name, document_type, mime_type,
                    file_size_bytes, sha256, storage_id, processing_status, page_count,
                    summary_mode, summary_text, knowledge_approved, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record["id"],
                    record["workspace_id"],
                    record["display_name"],
                    record["document_type"],
                    record["mime_type"],
                    record["file_size_bytes"],
                    record["sha256"],
                    record["storage_id"],
                    record["processing_status"],
                    record["page_count"],
                    record["summary_mode"],
                    record["summary_text"],
                    0,
                    record["created_at"],
                    record["updated_at"],
                ),
            )
            for page in pages_data:
                conn.execute(
                    """
                    INSERT INTO pages (document_id, page_number, text, char_count, extraction_method, confidence)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        doc_id,
                        page["page_number"],
                        page["text"],
                        page["char_count"],
                        page["extraction_method"],
                        page["confidence"],
                    ),
                )
            for fld in fields_data:
                conn.execute(
                    """
                    INSERT INTO fields (
                        id, document_id, field_name, original_value, normalized_value,
                        value_type, currency, page_number, text_anchor
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        fld["id"],
                        fld["document_id"],
                        fld["field_name"],
                        fld["original_value"],
                        fld["normalized_value"],
                        fld["value_type"],
                        fld["currency"],
                        fld["page_number"],
                        fld["text_anchor"],
                    ),
                )
            conn.commit()

        return record

    def list_documents(self) -> list[dict[str, Any]]:
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute("SELECT * FROM documents ORDER BY created_at DESC").fetchall()
            return [
                {
                    "id": r["id"],
                    "workspace_id": r["workspace_id"],
                    "display_name": r["display_name"],
                    "document_type": r["document_type"],
                    "mime_type": r["mime_type"],
                    "file_size_bytes": r["file_size_bytes"],
                    "sha256": r["sha256"],
                    "storage_id": r["storage_id"],
                    "processing_status": r["processing_status"],
                    "page_count": r["page_count"],
                    "summary_mode": r["summary_mode"],
                    "summary_text": r["summary_text"],
                    "knowledge_approved": bool(r["knowledge_approved"]),
                    "created_at": r["created_at"],
                    "updated_at": r["updated_at"],
                }
                for r in rows
            ]

    def get_document(self, doc_id: str) -> dict[str, Any] | None:
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
            if not row:
                return None
            return {
                "id": row["id"],
                "workspace_id": row["workspace_id"],
                "display_name": row["display_name"],
                "document_type": row["document_type"],
                "mime_type": row["mime_type"],
                "file_size_bytes": row["file_size_bytes"],
                "sha256": row["sha256"],
                "storage_id": row["storage_id"],
                "processing_status": row["processing_status"],
                "page_count": row["page_count"],
                "summary_mode": row["summary_mode"],
                "summary_text": row["summary_text"],
                "knowledge_approved": bool(row["knowledge_approved"]),
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
            }

    def get_pages(self, doc_id: str) -> list[dict[str, Any]]:
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute("SELECT * FROM pages WHERE document_id = ? ORDER BY page_number ASC", (doc_id,)).fetchall()
            return [
                {
                    "document_id": r["document_id"],
                    "page_number": r["page_number"],
                    "text": r["text"],
                    "char_count": r["char_count"],
                    "extraction_method": r["extraction_method"],
                    "confidence": r["confidence"],
                }
                for r in rows
            ]

    def get_fields(self, doc_id: str) -> list[dict[str, Any]]:
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute("SELECT * FROM fields WHERE document_id = ?", (doc_id,)).fetchall()
            return [
                {
                    "id": r["id"],
                    "document_id": r["document_id"],
                    "field_name": r["field_name"],
                    "original_value": r["original_value"],
                    "normalized_value": r["normalized_value"],
                    "value_type": r["value_type"],
                    "currency": r["currency"],
                    "page_number": r["page_number"],
                    "text_anchor": r["text_anchor"],
                }
                for r in rows
            ]

    def delete_document(self, doc_id: str) -> bool:
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
            conn.execute("DELETE FROM pages WHERE document_id = ?", (doc_id,))
            conn.execute("DELETE FROM fields WHERE document_id = ?", (doc_id,))
            conn.commit()
            return cursor.rowcount > 0
