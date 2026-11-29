# MIRAGE AI Backend

MIRAGE is a cross-sector financial risk research platform. This repository now implements the first three AI phases: deterministic synthetic banking/insurance data, Isolation Forest anomaly ranking, and XGBoost suspicious-event classification behind FastAPI.

The implementation lives in [`backend/`](backend/README.md). The original broader product specification is preserved in [`MIRAGE_README.md`](MIRAGE_README.md); graph intelligence, independent temporal intelligence, risk fusion, SHAP, OCR, and an LLM copilot remain future work.

## Quick start

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m scripts.generate_data
python -m scripts.train_anomaly
python -m scripts.train_fraud
python -m scripts.evaluate_models
python -m scripts.quality
uvicorn app.main:app --reload
```

Open the real-data model lab at <http://localhost:8000/demo/> or Swagger at <http://localhost:8000/docs>.

The primary API model metrics are measurements on synthetic held-out data. They are not evidence of real-world fraud-detection performance or calibrated financial risk.

An additional, isolated benchmark now evaluates both model families on the real anonymized ULB credit-card dataset. See [`backend/docs/REAL_DATA_BENCHMARK.md`](backend/docs/REAL_DATA_BENCHMARK.md); it does not replace the production MIRAGE schema or artifacts.

