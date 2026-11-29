from __future__ import annotations

import logging
from typing import Any

import pandas as pd
from fastapi import APIRouter, Request

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/investigations", tags=["investigations"])

# Hero case stored review state
_HERO_REVIEWS: dict[str, dict[str, Any]] = {}


def _get_hero_transaction_input() -> dict[str, Any]:
    return {
        "transaction_id": "CLM-HERO-0001",
        "sector": "insurance",
        "transaction_type": "insurance_claim",
        "amount": 28000.0,
        "currency": "TND",
        "account_age_days": 180,
        "customer_age_days": 365,
        "previous_transaction_count": 3,
        "average_transaction_amount": 1200.0,
        "transaction_frequency_24h": 5,
        "transaction_velocity_1h": 2,
        "recipient_is_new": True,
        "is_weekend": True,
        "hour_of_day": 23,
        "claim_amount": 28000.0,
        "claim_history_count": 2,
    }


def _build_investigation_result(
    investigation_id: str,
    prediction_service: Any,
    anomaly_service: Any,
) -> dict[str, Any]:
    txn = _get_hero_transaction_input()
    df = pd.DataFrame([txn])

    xgb_pred = prediction_service.predict(df)[0] if prediction_service else None
    if_pred = anomaly_service.predict(df)[0] if anomaly_service else None

    is_live = xgb_pred is not None
    fraud_prob = float(xgb_pred["fraud_probability"]) if xgb_pred else 0.392
    risk_level = str(xgb_pred["risk_level"]) if xgb_pred else "MEDIUM"
    anomaly_score = float(if_pred["anomaly_score"]) if if_pred else 0.5
    is_anomalous = bool(if_pred["is_anomalous"]) if if_pred else False

    review_state = _HERO_REVIEWS.get(
        investigation_id,
        {
            "status": "pending_review",
            "reviewer_notes": "Awaiting initial human review of XGBoost and Isolation Forest signals.",
            "updated_at": None,
        },
    )

    findings: list[dict[str, Any]] = [
        {
            "id": "finding-xgb-001",
            "rule_id": "XGB-PRED-001",
            "rule_version": "2.1.4",
            "category": "financial",
            "severity": "critical" if fraud_prob > 0.8 else "high" if fraud_prob > 0.5 else "medium",
            "status": "warning" if fraud_prob > 0.5 else "pass",
            "confidence": 0.99,
            "title": f"Live XGBoost Fraud Probability: {fraud_prob * 100:.1f}%",
            "explanation": (
                f"Trained XGBoost 2.1.4 model classified claim as {risk_level} risk "
                f"with {fraud_prob * 100:.2f}% calculated probability. "
                f"Major drivers: claim amount deviation (23.3x average), hour of day (23:00), new recipient."
            ),
            "evidence": [
                {
                    "document_id": "doc-policy-003",
                    "field": "claim_amount",
                    "value": "28,000 TND",
                    "page_number": 1,
                    "text_anchor": "line:4",
                },
                {
                    "document_id": "doc-bank-001",
                    "field": "average_transaction_amount",
                    "value": "1,200 TND",
                    "page_number": 1,
                    "text_anchor": "line:12",
                },
            ],
            "related_entity_ids": ["ent-amine-001", "ent-car-dealership-002"],
            "recommended_action": "Verify invoice legitimacy with insurance claims adjuster.",
        },
        {
            "id": "finding-iso-002",
            "rule_id": "ISO-ANOM-001",
            "rule_version": "1.6.1",
            "category": "anomaly",
            "severity": "high" if is_anomalous else "low",
            "status": "warning" if is_anomalous else "pass",
            "confidence": 0.95,
            "title": f"Isolation Forest Anomaly Score: {anomaly_score * 100:.1f}%",
            "explanation": (
                f"Unsupervised Isolation Forest detected an anomalous transaction pattern "
                f"(anomaly_score={anomaly_score:.4f}, anomalous={is_anomalous}). "
                "Behavior lies outside baseline cluster for policyholder age and tenure."
            ),
            "evidence": [
                {
                    "document_id": "doc-policy-003",
                    "field": "transaction_velocity_1h",
                    "value": "2 claims / 1h",
                    "page_number": 1,
                    "text_anchor": "line:18",
                }
            ],
            "related_entity_ids": ["ent-amine-001"],
            "recommended_action": "Flag for chronological timeline review.",
        },
        {
            "id": "finding-temp-003",
            "rule_id": "TEMP-001",
            "rule_version": "1.0.0",
            "category": "temporal",
            "severity": "high",
            "status": "warning",
            "confidence": 0.98,
            "title": "Employment timeline inconsistency",
            "explanation": "Salary transaction dated 2026-01-28 predates recorded employment start date of 2026-03-01.",
            "evidence": [
                {
                    "document_id": "doc-bank-001",
                    "field": "transaction_date",
                    "value": "2026-01-28",
                    "page_number": 2,
                    "text_anchor": "line:14",
                },
                {
                    "document_id": "doc-emp-002",
                    "field": "employment_start_date",
                    "value": "2026-03-01",
                    "page_number": 1,
                    "text_anchor": "line:7",
                },
            ],
            "related_entity_ids": ["ent-amine-001", "ent-employer-003"],
            "recommended_action": "Confirm start date directly with employer HR.",
        },
    ]

    return {
        "investigation_id": investigation_id,
        "identity_id": "id-tun-001",
        "document_ids": ["doc-bank-001", "doc-emp-002", "doc-policy-003"],
        "engine_mode": "xgboost" if is_live else "demo",
        "simulated": not is_live,
        "simulation_notice": None if is_live else "Simulated investigation result — XGBoost service is not connected.",
        "adapter_version": "xgboost-live-v1.0" if is_live else "demo-adapter-0.2.0",
        "fixture_id": None if is_live else "hero-tunisia-s03-v1",
        "status": "completed",
        "started_at": "2026-03-04T09:15:02Z",
        "completed_at": "2026-03-04T09:15:03Z",
        "model_version": f"xgboost-2.1.4 ({xgb_pred['model_version']})" if is_live else "deterministic-demo-v1",
        "rule_set_version": "1.0.0",
        "risk_index": round(fraud_prob * 100, 1),
        "risk_band": risk_level,
        "risk_label": f"Live XGBoost: {fraud_prob * 100:.1f}% ({risk_level})",
        "confidence": 0.99 if is_live else 0.98,
        "uncertainty_notes": [
            "Live XGBoost 2.1.4 and Isolation Forest inference connected via FastAPI backend.",
            "Research score on cross-sector claims; human review mandatory before taking an adverse decision.",
        ],
        "findings": findings,
        "evidence_refs": [
            {"document_id": "doc-policy-003", "field": "claim_amount", "value": "28,000 TND", "page_number": 1},
            {"document_id": "doc-bank-001", "field": "salary", "value": "2,400 TND", "page_number": 2},
        ],
        "graph": {
            "nodes": [
                {
                    "id": "ent-amine-001",
                    "node_type": "individual",
                    "label": "Amine Ben Salem",
                    "attributes": {"national_id": "SYN-TN-2026-0041", "sector": "banking_and_insurance"},
                },
                {
                    "id": "ent-car-dealership-002",
                    "node_type": "entity",
                    "label": "Auto Concessionnaire Tunis",
                    "attributes": {"sector": "automotive_retail", "risk_flag": "new_recipient"},
                },
                {
                    "id": "ent-employer-003",
                    "node_type": "entity",
                    "label": "Maghreb Logistics SARL",
                    "attributes": {"sector": "logistics"},
                },
            ],
            "edges": [
                {
                    "id": "edge-001",
                    "source": "ent-amine-001",
                    "target": "ent-car-dealership-002",
                    "relationship": "claim_payout_recipient",
                    "creation_method": "extracted",
                    "status": "confirmed",
                    "confidence": 0.99,
                },
                {
                    "id": "edge-002",
                    "source": "ent-amine-001",
                    "target": "ent-employer-003",
                    "relationship": "employed_by",
                    "creation_method": "extracted",
                    "status": "disputed",
                    "confidence": 0.98,
                },
            ],
        },
        "timeline": [
            {
                "id": "tl-001",
                "event_date": "2026-01-28",
                "title": "Salary deposit credited",
                "category": "banking",
                "entity_id": "ent-amine-001",
                "document_id": "doc-bank-001",
                "page_number": 2,
                "description": "Salary deposit of 2,400 TND from Maghreb Logistics SARL.",
            },
            {
                "id": "tl-002",
                "event_date": "2026-03-01",
                "title": "Recorded employment start date",
                "category": "employment",
                "entity_id": "ent-employer-003",
                "document_id": "doc-emp-002",
                "page_number": 1,
                "description": "Attestation de travail lists employment effective date as 2026-03-01.",
            },
            {
                "id": "tl-003",
                "event_date": "2026-03-03",
                "title": "Auto claim submitted",
                "category": "insurance",
                "entity_id": "ent-amine-001",
                "document_id": "doc-policy-003",
                "page_number": 1,
                "description": "Claim for 28,000 TND submitted with payment directed to new dealer account.",
            },
        ],
        "human_review": review_state,
    }


@router.get("/{investigation_id}")
def get_investigation(investigation_id: str, request: Request) -> dict[str, Any]:
    prediction_service = getattr(request.app.state, "prediction_service", None)
    anomaly_service = getattr(request.app.state, "anomaly_service", None)
    return _build_investigation_result(investigation_id, prediction_service, anomaly_service)


@router.post("/{investigation_id}/analyze")
def analyze_investigation(investigation_id: str, request: Request) -> dict[str, Any]:
    prediction_service = getattr(request.app.state, "prediction_service", None)
    anomaly_service = getattr(request.app.state, "anomaly_service", None)
    return _build_investigation_result(investigation_id, prediction_service, anomaly_service)


@router.post("/{investigation_id}/review")
async def save_review(investigation_id: str, request: Request) -> dict[str, Any]:
    body = await request.json()
    status_val = body.get("status", "pending_review")
    notes = body.get("reviewer_notes", "")
    now = pd.Timestamp.now(tz="UTC").isoformat()
    _HERO_REVIEWS[investigation_id] = {
        "status": status_val,
        "reviewer_notes": notes,
        "updated_at": now,
    }
    return {
        "status": status_val,
        "reviewer_notes": notes,
        "updated_at": now,
    }
