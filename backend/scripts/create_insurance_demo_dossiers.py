from __future__ import annotations

import json
import shutil
import zipfile
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageFont

from app.core.config import BACKEND_DIR

OUTPUT_DIR = BACKEND_DIR / "datasets" / "demo_insurance_dossiers"
ARCHIVE_PATH = BACKEND_DIR / "datasets" / "demo_insurance_dossiers.zip"

DOSSIERS: dict[str, dict[str, object]] = {
    "01_clean_claim": {
        "scenario": "normal_claim",
        "claim_id": "CLM-DEMO-0001",
        "claim_amount": 1_200.0,
        "currency": "TND",
        "account_age_days": 2_400,
        "customer_age_days": 3_100,
        "previous_transaction_count": 42,
        "average_transaction_amount": 1_300.0,
        "transaction_frequency_24h": 1,
        "transaction_velocity_1h": 0,
        "recipient_is_new": False,
        "is_weekend": False,
        "hour_of_day": 11,
        "claim_history_count": 1,
        "scan_as_pdf": False,
    },
    "02_high_amount_claim": {
        "scenario": "high_claim",
        "claim_id": "CLM-DEMO-0002",
        "claim_amount": 28_000.0,
        "currency": "TND",
        "account_age_days": 900,
        "customer_age_days": 1_400,
        "previous_transaction_count": 17,
        "average_transaction_amount": 1_250.0,
        "transaction_frequency_24h": 1,
        "transaction_velocity_1h": 0,
        "recipient_is_new": False,
        "is_weekend": False,
        "hour_of_day": 10,
        "claim_history_count": 1,
        "scan_as_pdf": True,
    },
    "03_repeated_claims": {
        "scenario": "repeated_claims",
        "claim_id": "CLM-DEMO-0003",
        "claim_amount": 9_500.0,
        "currency": "TND",
        "account_age_days": 1_200,
        "customer_age_days": 1_700,
        "previous_transaction_count": 58,
        "average_transaction_amount": 1_100.0,
        "transaction_frequency_24h": 8,
        "transaction_velocity_1h": 4,
        "recipient_is_new": False,
        "is_weekend": True,
        "hour_of_day": 2,
        "claim_history_count": 9,
        "scan_as_pdf": False,
    },
    "04_new_provider_claim": {
        "scenario": "suspicious_provider",
        "claim_id": "CLM-DEMO-0004",
        "claim_amount": 16_000.0,
        "currency": "TND",
        "account_age_days": 420,
        "customer_age_days": 650,
        "previous_transaction_count": 11,
        "average_transaction_amount": 1_200.0,
        "transaction_frequency_24h": 4,
        "transaction_velocity_1h": 2,
        "recipient_is_new": True,
        "is_weekend": True,
        "hour_of_day": 23,
        "claim_history_count": 3,
        "scan_as_pdf": True,
    },
}


def _font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        Path("C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"),
        Path("C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf"),
    ]
    for candidate in candidates:
        if candidate.is_file():
            return ImageFont.truetype(str(candidate), size=size)
    return ImageFont.load_default()


def _display_lines(values: dict[str, object]) -> list[tuple[str, str]]:
    return [
        ("CLAIM ID", str(values["claim_id"])),
        ("CLAIM AMOUNT", f"{float(values['claim_amount']):.2f}"),
        ("CURRENCY", str(values["currency"])),
        ("POLICY AGE DAYS", str(values["account_age_days"])),
        ("CUSTOMER TENURE DAYS", str(values["customer_age_days"])),
        ("PREVIOUS EVENT COUNT", str(values["previous_transaction_count"])),
        ("AVERAGE CLAIM AMOUNT", f"{float(values['average_transaction_amount']):.2f}"),
        ("CLAIMS LAST 24H", str(values["transaction_frequency_24h"])),
        ("CLAIMS LAST 1H", str(values["transaction_velocity_1h"])),
        ("NEW PROVIDER", "YES" if values["recipient_is_new"] else "NO"),
        ("WEEKEND CLAIM", "YES" if values["is_weekend"] else "NO"),
        ("SUBMISSION HOUR", str(values["hour_of_day"])),
        ("PREVIOUS CLAIMS", str(values["claim_history_count"])),
    ]


def _claim_image(values: dict[str, object]) -> Image.Image:
    image = Image.new("RGB", (1800, 2200), "#f5f7fb")
    draw = ImageDraw.Draw(image)
    title_font = _font(76, bold=True)
    label_font = _font(39, bold=True)
    value_font = _font(44)
    small_font = _font(30)
    draw.rounded_rectangle((90, 70, 1710, 300), radius=35, fill="#14213d")
    draw.text((145, 115), "MIRAGE INSURANCE", font=title_font, fill="white")
    draw.text((150, 220), "CLAIM INTAKE FORM - SYNTHETIC DEMO", font=small_font, fill="#c7d5f2")
    y = 365
    for index, (label, value) in enumerate(_display_lines(values)):
        fill = "#ffffff" if index % 2 == 0 else "#eaf0f8"
        draw.rounded_rectangle((95, y, 1705, y + 115), radius=18, fill=fill, outline="#ccd5e3", width=2)
        draw.text((140, y + 33), f"{label}:", font=label_font, fill="#27334a")
        draw.text((950, y + 29), value, font=value_font, fill="#101827")
        y += 127
    draw.text((110, 2080), "Synthetic document - no real person or policy data", font=small_font, fill="#697386")
    return image


def _image_only_pdf(image_path: Path, output_path: Path) -> None:
    document = pymupdf.open()
    page = document.new_page(width=595, height=842)
    page.insert_image(page.rect, filename=str(image_path), keep_proportion=True)
    document.save(output_path)
    document.close()


def _supporting_pdf(values: dict[str, object], output_path: Path) -> None:
    document = pymupdf.open()
    page = document.new_page(width=595, height=842)
    page.insert_text((55, 75), "MIRAGE - Supporting Claim Note", fontsize=20, fontname="hebo")
    lines = [
        "Synthetic supporting document for OCR and PDF extraction testing.",
        f"Dossier reference: {values['claim_id']}",
        f"Scenario used for test coverage: {values['scenario']}",
        "No personally identifiable information is included.",
        "This document must not be used for an actual claim decision.",
    ]
    y = 125
    for line in lines:
        page.insert_text((55, y), line, fontsize=11)
        y += 24
    document.save(output_path)
    document.close()


def main() -> None:
    if OUTPUT_DIR.exists():
        shutil.rmtree(OUTPUT_DIR)
    OUTPUT_DIR.mkdir(parents=True)
    manifest: dict[str, object] = {"synthetic": True, "dossiers": {}}
    for dossier_name, values in DOSSIERS.items():
        dossier_dir = OUTPUT_DIR / dossier_name
        dossier_dir.mkdir()
        image_path = dossier_dir / "claim_form.png"
        _claim_image(values).save(image_path, format="PNG", optimize=True)
        if bool(values["scan_as_pdf"]):
            pdf_scan = dossier_dir / "claim_scan.pdf"
            _image_only_pdf(image_path, pdf_scan)
            image_path.unlink()
        _supporting_pdf(values, dossier_dir / "supporting_note.pdf")
        (dossier_dir / "context.json").write_text(
            json.dumps(
                {
                    "document_type": "synthetic_demo_context",
                    "scenario": values["scenario"],
                    "contains_real_personal_data": False,
                },
                indent=2,
            ),
            encoding="utf-8",
        )
        manifest["dossiers"][dossier_name] = {
            "scenario": values["scenario"],
            "claim_id": values["claim_id"],
        }
    (OUTPUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    if ARCHIVE_PATH.exists():
        ARCHIVE_PATH.unlink()
    with zipfile.ZipFile(ARCHIVE_PATH, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(OUTPUT_DIR.rglob("*")):
            if path.is_file() and path.name != "manifest.json":
                archive.write(path, path.relative_to(OUTPUT_DIR).as_posix())
    print(f"Created 4 demo dossiers: {OUTPUT_DIR}")
    print(f"Created combined upload archive: {ARCHIVE_PATH}")


if __name__ == "__main__":
    main()
