# MIRAGE XGBoost Investigation Engine — Integration Handoff

> **Current Status:** Simulated. All investigation runs in the hackathon MVP are currently produced by `DemoInvestigationEngine` (`engine_mode: "demo"`, `simulated: true`). The real XGBoost service is not connected.

---

## 1. Adapter Boundary

MIRAGE routes all investigation requests through `InvestigationEngine` (`backend/app/services/investigation_engine.py`):

- `health() -> ComponentHealth`
- `run(request: InvestigationRequest) -> InvestigationResult`
- `get_result(investigation_id: string) -> InvestigationResult | null`

The Next.js frontend depends strictly on `InvestigationResult` (`frontend/src/types/contracts.ts`) and renders graph, timeline, findings, and evidence identically regardless of which backend adapter produced the result.

---

## 2. Expected HTTP Endpoints on the XGBoost Service

When `INVESTIGATION_ENGINE_MODE=xgboost` and `XGBOOST_SERVICE_URL=http://127.0.0.1:8010`:

| Method | Path | Purpose | Timeout |
|---|---|---|---|
| `GET` | `/health` | Returns HTTP `200` when model weights & feature pipeline are loaded | `2.5s` |
| `POST` | `/v1/investigate` | Accepts `InvestigationRequest` JSON, returns `InvestigationResult` JSON | `15.0s` |
| `GET` | `/v1/investigations/{investigation_id}` | Returns persisted `InvestigationResult` or `404` | `5.0s` |

See `data/fixtures/investigation_contract_example.json` for a complete valid payload example.

---

## 3. Required Response Rules

1. Set `"engine_mode": "xgboost"` and `"simulated": false`.
2. Populate `"model_version"` (e.g., `"xgboost-cross-sector-v1.0.0"`) and `"rule_set_version"`.
3. Every `finding.evidence[]` entry must reference a real `document_id`, `field`, `value`, and `page_number`.
4. Every `graph.edges[]` `source`/`target` and `timeline[].entity_id` must match an ID in `graph.nodes[]`.
5. Never describe `risk_index` as an automated fraud verdict; preserve `risk_label` as prioritization guidance.

---

## 4. Failure & Health Behavior

- If `INVESTIGATION_ENGINE_MODE=xgboost` and `XGBOOST_SERVICE_URL` is unset or unreachable, MIRAGE returns HTTP `503` with `ErrorEnvelope` (`code: "XGBOOST_UNAVAILABLE"` or `"XGBOOST_UNREACHABLE"`).
- MIRAGE **never** falls back silently to demo data when `xgboost` mode is selected.

---

## 5. How to Activate Real Mode

1. Start the XGBoost service bound to loopback (`127.0.0.1:8010`).
2. Set in `.env`:
   ```env
   INVESTIGATION_ENGINE_MODE=xgboost
   XGBOOST_SERVICE_URL=http://127.0.0.1:8010
   ```
3. Restart `mirage-core.service` (FastAPI).

---

## 6. Integration Test Checklist

- [ ] `GET $XGBOOST_SERVICE_URL/health` returns `200`.
- [ ] `GET /api/v1/health` reports `investigation_engine.status == "ready"` and `mode == "xgboost"`.
- [ ] `POST /api/v1/investigations/inv-hero-001/analyze` returns `engine_mode == "xgboost"` and `simulated == false`.
- [ ] All finding evidence, graph edges, and timeline entities resolve cleanly.
- [ ] Stopping the XGBoost service causes `503 XGBOOST_UNREACHABLE` instead of fake demo output.
