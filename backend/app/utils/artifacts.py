from __future__ import annotations

import hashlib
import json
import platform
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn


@dataclass(frozen=True)
class LoadedArtifact:
    pipeline: Any
    metadata: dict[str, Any]


def dataset_fingerprint(frame: pd.DataFrame) -> str:
    hashed = np.asarray(pd.util.hash_pandas_object(frame, index=True)).tobytes()
    return hashlib.sha256(hashed).hexdigest()


def dependency_versions() -> dict[str, str]:
    versions = {"python": platform.python_version(), "scikit-learn": sklearn.__version__}
    try:
        import xgboost

        versions["xgboost"] = xgboost.__version__
    except ImportError:
        versions["xgboost"] = "not-installed"
    return versions


def save_artifact(directory: Path, pipeline: Any, metadata: dict[str, Any]) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    enriched = {
        **metadata,
        "trained_at": datetime.now(UTC).isoformat(),
        "dependencies": dependency_versions(),
    }
    joblib.dump({"pipeline": pipeline, "metadata": enriched}, directory / "model.joblib")
    (directory / "metadata.json").write_text(json.dumps(enriched, indent=2, default=str), encoding="utf-8")
    metrics = enriched.get("metrics", {})
    (directory / "metrics.json").write_text(json.dumps(metrics, indent=2, default=str), encoding="utf-8")
    report_lines = [
        f"# {enriched.get('model', 'model')} evaluation",
        "",
        f"Model version: {enriched.get('model_version', 'unknown')}",
        f"Training timestamp: {enriched['trained_at']}",
        f"Dataset fingerprint: {enriched.get('dataset_fingerprint', 'unknown')}",
        "",
        "## Held-out metrics",
        "",
    ]
    report_lines.extend(f"- {name}: {value}" for name, value in metrics.items())
    evaluation_note = enriched.get(
        "evaluation_note",
        "These measurements use synthetic ground truth and do not establish real-world fraud performance.",
    )
    report_lines.extend(["", str(evaluation_note)])
    (directory / "evaluation_report.md").write_text("\n".join(report_lines), encoding="utf-8")


def load_artifact(directory: Path) -> LoadedArtifact:
    path = directory / "model.joblib"
    if not path.is_file():
        raise FileNotFoundError(f"Model artifact not found: {path}. Run the corresponding training script.")
    payload = joblib.load(path)
    if not isinstance(payload, dict) or set(payload) != {"pipeline", "metadata"}:
        raise ValueError("Invalid model artifact structure")
    return LoadedArtifact(pipeline=payload["pipeline"], metadata=payload["metadata"])
