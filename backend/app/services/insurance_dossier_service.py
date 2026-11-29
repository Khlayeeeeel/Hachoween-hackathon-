from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from collections import defaultdict
from pathlib import PurePosixPath
from typing import Any

import numpy as np
import pandas as pd

from app.api.schemas.transaction import TransactionInput
from app.services.anomaly_service import AnomalyService
from app.services.prediction_service import PredictionService

SUPPORTED_EXTENSIONS = {".csv", ".json", ".jpeg", ".jpg", ".pdf", ".png", ".txt"}
MAX_ARCHIVE_FILES = 50
MAX_ARCHIVE_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
MAX_FILE_BYTES = 12 * 1024 * 1024
MAX_PDF_PAGES = 20

FIELD_ALIASES: dict[str, tuple[str, ...]] = {
    "transaction_id": ("transaction id", "claim id", "dossier id"),
    "claim_amount": ("claim amount", "amount claimed", "requested amount"),
    "currency": ("currency",),
    "account_age_days": ("account age days", "policy age days"),
    "customer_age_days": ("customer age days", "customer tenure days"),
    "previous_transaction_count": ("previous transaction count", "previous event count"),
    "average_transaction_amount": ("average transaction amount", "average claim amount"),
    "transaction_frequency_24h": ("transaction frequency 24h", "claims last 24h"),
    "transaction_velocity_1h": ("transaction velocity 1h", "claims last 1h"),
    "recipient_is_new": ("recipient is new", "new provider", "provider is new"),
    "is_weekend": ("is weekend", "weekend claim"),
    "hour_of_day": ("hour of day", "submission hour"),
    "claim_history_count": ("claim history count", "previous claims"),
}

INTEGER_FIELDS = {
    "account_age_days",
    "customer_age_days",
    "previous_transaction_count",
    "transaction_frequency_24h",
    "transaction_velocity_1h",
    "hour_of_day",
    "claim_history_count",
}
BOOLEAN_FIELDS = {"recipient_is_new", "is_weekend"}


def _label_pattern(label: str) -> str:
    words = [re.escape(word) for word in label.split()]
    return r"[\s_-]+".join(words)


def _field_value(text: str, aliases: tuple[str, ...]) -> str | None:
    for alias in aliases:
        pattern = rf"(?im)^[ \t]*{_label_pattern(alias)}[ \t]*[:=\-][ \t]*([^\r\n]+?)[ \t]*$"
        match = re.search(pattern, text)
        if match:
            return match.group(1).strip()
    return None


def _number(value: str) -> float:
    normalized = re.sub(r"[^0-9.,\-]", "", value).replace(",", "")
    if not normalized:
        raise ValueError(f"Cannot parse numeric value: {value!r}")
    return float(normalized)


def _boolean(value: str) -> bool:
    normalized = value.strip().lower()
    if normalized in {"1", "true", "yes", "y", "oui"}:
        return True
    if normalized in {"0", "false", "no", "n", "non"}:
        return False
    raise ValueError(f"Cannot parse boolean value: {value!r}")


def parse_claim_fields(text: str) -> tuple[dict[str, object], list[str]]:
    """Parse a strict insurance feature contract from extracted dossier text."""

    extracted: dict[str, object] = {}
    missing: list[str] = []
    for field, aliases in FIELD_ALIASES.items():
        raw = _field_value(text, aliases)
        if raw is None:
            missing.append(field)
            continue
        if field in BOOLEAN_FIELDS:
            extracted[field] = _boolean(raw)
        elif field in INTEGER_FIELDS:
            extracted[field] = int(_number(raw))
        elif field == "claim_amount" or field == "average_transaction_amount":
            extracted[field] = _number(raw)
        elif field == "currency":
            extracted[field] = raw.strip().upper()
        else:
            extracted[field] = raw.strip()

    if not missing:
        extracted.update(
            {
                "sector": "insurance",
                "transaction_type": "insurance_claim",
                "amount": extracted["claim_amount"],
            }
        )
    return extracted, missing


class InsuranceDossierService:
    """Extract insurance claim features from documents and score trusted model artifacts."""

    def __init__(self, anomaly: AnomalyService, prediction: PredictionService) -> None:
        self.anomaly = anomaly
        self.prediction = prediction
        self._ocr_engine: Any | None = None

    @staticmethod
    def _ordered_ocr_text(texts: tuple[str, ...], boxes: Any) -> str:
        if boxes is None or len(boxes) != len(texts):
            return "\n".join(texts)
        items: list[tuple[float, float, float, str]] = []
        for text, box in zip(texts, boxes, strict=True):
            points = np.asarray(box, dtype=float)
            items.append(
                (
                    float(points[:, 1].mean()),
                    float(points[:, 0].min()),
                    float(points[:, 1].max() - points[:, 1].min()),
                    text,
                )
            )
        items.sort(key=lambda item: (item[0], item[1]))
        median_height = float(np.median([item[2] for item in items])) if items else 1.0
        tolerance = max(6.0, median_height * 0.65)
        lines: list[list[tuple[float, str]]] = []
        line_centers: list[float] = []
        for center_y, left_x, _height, text in items:
            if not lines or abs(center_y - line_centers[-1]) > tolerance:
                lines.append([(left_x, text)])
                line_centers.append(center_y)
            else:
                lines[-1].append((left_x, text))
                line_centers[-1] = (line_centers[-1] + center_y) / 2.0
        return "\n".join(" ".join(text for _left, text in sorted(line)) for line in lines)

    def _ocr(self, image: bytes) -> tuple[str, float | None]:
        try:
            from rapidocr import RapidOCR
        except ImportError as error:
            raise RuntimeError("OCR dependencies missing. Install: pip install -r requirements-ocr.txt") from error
        if self._ocr_engine is None:
            self._ocr_engine = RapidOCR()
        result = self._ocr_engine(image)
        texts = tuple(result.txts or ())
        scores = tuple(float(score) for score in (result.scores or ()))
        confidence = float(np.mean(scores)) if scores else None
        return self._ordered_ocr_text(texts, result.boxes), confidence

    def _extract_pdf(self, content: bytes) -> tuple[str, str, float | None]:
        try:
            import pymupdf
        except ImportError as error:
            raise RuntimeError("PDF OCR dependencies missing. Install: pip install -r requirements-ocr.txt") from error
        document = pymupdf.open(stream=content, filetype="pdf")
        if len(document) > MAX_PDF_PAGES:
            raise ValueError(f"PDF exceeds the {MAX_PDF_PAGES}-page limit")
        parts: list[str] = []
        confidences: list[float] = []
        used_ocr = False
        for page_index in range(document.page_count):
            page = document.load_page(page_index)
            direct = page.get_text().strip()
            if len(direct) >= 30:
                parts.append(direct)
                continue
            used_ocr = True
            pixmap = page.get_pixmap(matrix=pymupdf.Matrix(2.0, 2.0), alpha=False)
            text, confidence = self._ocr(pixmap.tobytes("png"))
            parts.append(text)
            if confidence is not None:
                confidences.append(confidence)
        method = "pdf_text_and_ocr" if used_ocr and any(part.strip() for part in parts) else "pdf_text"
        confidence = float(np.mean(confidences)) if confidences else None
        return "\n".join(parts), method, confidence

    def extract_document(self, name: str, content: bytes) -> dict[str, object]:
        suffix = PurePosixPath(name).suffix.lower()
        if suffix not in SUPPORTED_EXTENSIONS:
            raise ValueError(f"Unsupported file type: {suffix or 'none'}")
        if len(content) > MAX_FILE_BYTES:
            raise ValueError(f"File exceeds {MAX_FILE_BYTES // (1024 * 1024)} MB: {name}")
        if suffix in {".png", ".jpg", ".jpeg"}:
            text, confidence = self._ocr(content)
            method = "rapidocr"
        elif suffix == ".pdf":
            text, method, confidence = self._extract_pdf(content)
        elif suffix == ".json":
            payload = json.loads(content.decode("utf-8-sig"))
            if isinstance(payload, list):
                payload = payload[0] if payload else {}
            if not isinstance(payload, dict):
                raise ValueError(f"JSON root must be an object: {name}")
            text = "\n".join(f"{key}: {value}" for key, value in payload.items())
            method, confidence = "json", None
        elif suffix == ".csv":
            rows = list(csv.DictReader(io.StringIO(content.decode("utf-8-sig"))))
            if not rows:
                raise ValueError(f"CSV has no data rows: {name}")
            text = "\n".join(f"{key}: {value}" for key, value in rows[0].items())
            method, confidence = "csv", None
        else:
            text = content.decode("utf-8-sig", errors="replace")
            method, confidence = "text", None
        return {
            "name": name,
            "method": method,
            "characters": len(text),
            "ocr_confidence": confidence,
            "text": text,
        }

    @staticmethod
    def _reasons(features: dict[str, object], fraud: dict[str, object], anomaly: dict[str, object]) -> list[str]:
        reasons: list[str] = []
        claim = float(str(features["claim_amount"]))
        average = max(float(str(features["average_transaction_amount"])), 1.0)
        deviation = abs(claim - average) / average
        if deviation >= 5:
            reasons.append(f"Claim amount is {deviation:.1f}x away from the historical average")
        if int(float(str(features["claim_history_count"]))) >= 5:
            reasons.append("High previous-claim count")
        if int(float(str(features["transaction_frequency_24h"]))) >= 5:
            reasons.append("Unusually high 24-hour claim frequency")
        if int(float(str(features["transaction_velocity_1h"]))) >= 3:
            reasons.append("Multiple events within one hour")
        if bool(features["recipient_is_new"]):
            reasons.append("New provider or recipient")
        if bool(fraud["predicted_class"]):
            reasons.append("XGBoost crossed its learned fraud threshold")
        if bool(anomaly["is_anomalous"]):
            reasons.append("Isolation Forest found behaviour outside the normal baseline")
        return reasons or ["No configured high-risk indicators crossed their thresholds"]

    def analyze_documents(self, dossier_name: str, documents: list[tuple[str, bytes]]) -> dict[str, object]:
        extracted = [self.extract_document(name, content) for name, content in documents]
        combined_text = "\n".join(str(document["text"]) for document in extracted)
        features, missing = parse_claim_fields(combined_text)
        public_documents = [{key: value for key, value in document.items() if key != "text"} for document in extracted]
        if missing:
            return {
                "dossier": dossier_name,
                "status": "INVALID",
                "missing_fields": missing,
                "documents": public_documents,
            }

        validated = TransactionInput.model_validate(features)
        frame = pd.DataFrame([validated.model_dump()])
        fraud = self.prediction.predict(frame)[0]
        anomaly = self.anomaly.predict(frame)[0]
        if bool(fraud["predicted_class"]) and bool(anomaly["is_anomalous"]):
            verdict = "HIGH_RISK"
        elif bool(fraud["predicted_class"]) or bool(anomaly["is_anomalous"]):
            verdict = "SUSPICIOUS"
        else:
            verdict = "CLEAN"
        return {
            "dossier": dossier_name,
            "status": "SCORED",
            "verdict": verdict,
            "claim": validated.model_dump(),
            "xgboost": fraud,
            "isolation_forest": anomaly,
            "risk_indicators": self._reasons(features, fraud, anomaly),
            "documents": public_documents,
            "disclaimer": "Research score trained on synthetic insurance scenarios; not an automatic claim-rejection decision.",
        }

    def analyze_zip(self, content: bytes) -> dict[str, object]:
        try:
            archive = zipfile.ZipFile(io.BytesIO(content))
        except zipfile.BadZipFile as error:
            raise ValueError("Upload is not a valid ZIP archive") from error
        entries = [entry for entry in archive.infolist() if not entry.is_dir() and not entry.filename.startswith("__MACOSX/")]
        if not entries:
            raise ValueError("ZIP archive contains no files")
        if len(entries) > MAX_ARCHIVE_FILES:
            raise ValueError(f"ZIP archive exceeds the {MAX_ARCHIVE_FILES}-file limit")
        total_size = sum(entry.file_size for entry in entries)
        if total_size > MAX_ARCHIVE_UNCOMPRESSED_BYTES:
            raise ValueError("ZIP archive expands beyond the 50 MB safety limit")

        grouped: dict[str, list[tuple[str, bytes]]] = defaultdict(list)
        for entry in entries:
            path = PurePosixPath(entry.filename.replace("\\", "/"))
            if path.is_absolute() or ".." in path.parts or entry.flag_bits & 0x1:
                raise ValueError(f"Unsafe or encrypted ZIP entry: {entry.filename}")
            if path.suffix.lower() not in SUPPORTED_EXTENSIONS:
                continue
            dossier = path.parts[0] if len(path.parts) > 1 else "uploaded_dossier"
            grouped[dossier].append((path.name, archive.read(entry)))
        if not grouped:
            raise ValueError("ZIP contains no supported PDF, image, JSON, CSV, or TXT files")

        dossiers = [self.analyze_documents(name, documents) for name, documents in sorted(grouped.items())]
        counts = {status: sum(item.get("verdict") == status for item in dossiers) for status in ("CLEAN", "SUSPICIOUS", "HIGH_RISK")}
        counts["INVALID"] = sum(item["status"] == "INVALID" for item in dossiers)
        folder_verdict = "HIGH_RISK" if counts["HIGH_RISK"] else "SUSPICIOUS" if counts["SUSPICIOUS"] else "CLEAN"
        if counts["INVALID"] and not any(counts[level] for level in ("CLEAN", "SUSPICIOUS", "HIGH_RISK")):
            folder_verdict = "INVALID"
        return {
            "folder_verdict": folder_verdict,
            "dossier_count": len(dossiers),
            "counts": counts,
            "dossiers": dossiers,
        }
