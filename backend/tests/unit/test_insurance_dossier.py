from __future__ import annotations

import io
import json
import zipfile
from typing import Any

from app.services.insurance_dossier_service import InsuranceDossierService, parse_claim_fields


def _claim() -> dict[str, object]:
    return {
        "claim_id": "CLM-TEST-1",
        "claim_amount": 1200,
        "currency": "TND",
        "policy_age_days": 900,
        "customer_tenure_days": 1200,
        "previous_event_count": 15,
        "average_claim_amount": 1100,
        "claims_last_24h": 1,
        "claims_last_1h": 0,
        "new_provider": False,
        "weekend_claim": False,
        "submission_hour": 10,
        "previous_claims": 1,
    }


class _PredictionStub:
    def predict(self, _frame: Any) -> list[dict[str, object]]:
        return [{"predicted_class": 0, "fraud_probability": 0.01, "risk_level": "LOW"}]


class _AnomalyStub:
    def predict(self, _frame: Any) -> list[dict[str, object]]:
        return [{"is_anomalous": False, "anomaly_score": 0.2}]


def _service() -> InsuranceDossierService:
    return InsuranceDossierService(anomaly=_AnomalyStub(), prediction=_PredictionStub())  # type: ignore[arg-type]


def test_parse_claim_fields_accepts_document_labels() -> None:
    text = "\n".join(f"{key}: {value}" for key, value in _claim().items())
    parsed, missing = parse_claim_fields(text)
    assert not missing
    assert parsed["transaction_id"] == "CLM-TEST-1"
    assert parsed["amount"] == 1200
    assert parsed["sector"] == "insurance"


def test_json_dossier_scores_without_ocr() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("claim/context.json", json.dumps(_claim()))
    report = _service().analyze_zip(buffer.getvalue())
    assert report["folder_verdict"] == "CLEAN"
    dossier = report["dossiers"][0]
    assert dossier["status"] == "SCORED"
    assert dossier["documents"][0]["method"] == "json"


def test_zip_path_traversal_is_rejected() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("../claim.json", json.dumps(_claim()))
    try:
        _service().analyze_zip(buffer.getvalue())
    except ValueError as error:
        assert "Unsafe" in str(error)
    else:
        raise AssertionError("Unsafe ZIP path was accepted")
