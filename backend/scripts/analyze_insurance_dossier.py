from __future__ import annotations

import argparse
import io
import json
import zipfile
from pathlib import Path

from app.core.config import BACKEND_DIR
from app.services.anomaly_service import AnomalyService
from app.services.insurance_dossier_service import InsuranceDossierService
from app.services.prediction_service import PredictionService


def _directory_zip(directory: Path) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(directory.rglob("*")):
            if path.is_file():
                archive.write(path, f"{directory.name}/{path.relative_to(directory).as_posix()}")
    return buffer.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(description="OCR and score an insurance dossier directory or ZIP archive")
    parser.add_argument("path", type=Path, help="Path to a dossier directory or ZIP archive")
    parser.add_argument("--output", type=Path, help="Optional JSON report path")
    arguments = parser.parse_args()
    source = arguments.path.resolve()
    if source.is_dir():
        content = _directory_zip(source)
    elif source.is_file() and source.suffix.lower() == ".zip":
        content = source.read_bytes()
    else:
        raise SystemExit("Input must be an existing directory or .zip archive")

    service = InsuranceDossierService(
        anomaly=AnomalyService.from_directory(BACKEND_DIR / "artifacts" / "anomaly"),
        prediction=PredictionService.from_directory(BACKEND_DIR / "artifacts" / "fraud"),
    )
    report = service.analyze_zip(content)
    rendered = json.dumps(report, indent=2)
    if arguments.output:
        arguments.output.write_text(rendered, encoding="utf-8")
        print(f"Saved: {arguments.output.resolve()}")
    print(rendered)


if __name__ == "__main__":
    main()
