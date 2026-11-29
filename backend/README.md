# MIRAGE Phases 1–3

Production-oriented Python 3.11+ backend implementing data preparation, anomaly detection, supervised fraud-risk scoring, artifact traceability, and versioned HTTP inference.

## Architecture

- `app/data`: deterministic generation, loading, and explicit validation reports.
- `app/features`: one leakage-safe feature contract and scikit-learn preprocessing.
- `app/models`: group-aware splitting, real Isolation Forest/XGBoost training, evaluation, and prediction.
- `app/services`: trusted local artifact loading and inference boundaries.
- `app/api`: Pydantic contracts and `/api/v1` routes.
- `scripts`: reproducible generation, training, evaluation, and quality workflows.
- `tests`: unit, model-behavior, persistence, and HTTP integration tests.

No database is introduced: this milestone needs immutable CSV inputs and versioned model files, not transactional persistence.

## Install and execute

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m scripts.generate_data
python -m scripts.train_anomaly
python -m scripts.train_fraud
python -m scripts.evaluate_models
uvicorn app.main:app --reload --port 8000
```

Interactive ULB model lab: <http://localhost:8000/demo/>. Swagger: <http://localhost:8000/docs>. Models are loaded once during application startup. If an artifact is absent, its endpoint returns 503 with the exact training command.

The same model lab now includes a local insurance dossier workflow: upload a ZIP containing scanned/digital PDFs, images, JSON, CSV, or TXT; RapidOCR extracts a strict claim feature contract; the persisted synthetic XGBoost and Isolation Forest models return per-dossier review scores. Install `requirements-ocr.txt`, then see [`docs/INSURANCE_OCR.md`](docs/INSURANCE_OCR.md). These scores are a hackathon research demonstration, not an automatic claim decision.

## Quality

```powershell
python -m scripts.quality
pytest --cov=app --cov-report=term-missing
```

Equivalent individual commands are documented in [`docs/TESTING.md`](docs/TESTING.md).

## Current measured synthetic-data results

Default seed 42 produced 10,000 rows: 9,429 normal and 571 suspicious; 7,516 banking and 2,484 insurance events.

- Isolation Forest held-out: precision 0.4512, recall 0.8151, F1 0.5808, ROC-AUC 0.9573, PR-AUC 0.4532.
- XGBoost held-out: precision 0.9917, recall 1.0000, F1 0.9958, ROC-AUC 1.0000 (rounded), PR-AUC 0.9999.

The XGBoost result is unusually high because the synthetic suspicious rules deliberately create separable scenarios. It must not be generalized to institutional data. The output field `fraud_probability` is an uncalibrated model score retained for the requested API contract.

## Real-data ULB benchmark

The separate ULB benchmark uses 283,726 deduplicated, chronologically ordered real anonymized credit-card transactions. On its future test partition, XGBoost achieved 99.9489% accuracy, 88.14% precision, 70.27% recall, 78.20% F1, and 79.28% PR-AUC. The efficiency-tuned semi-supervised Isolation Forest achieved 99.8855% accuracy, 56.16% precision, 55.41% recall, 55.78% F1, and 55.84% PR-AUC. It uses four features and 150 trees; its original v1 F1 was only 17.84%. The always-normal baseline was already 99.8696% accurate, demonstrating why accuracy alone is misleading.

Reproduce it with:

```powershell
python -m pip install -r requirements-kaggle.txt
kaggle datasets download mlg-ulb/creditcardfraud -f creditcard.csv -p datasets/external/ulb_creditcard --unzip
python -m scripts.train_ulb_benchmark
```

Full methodology and limitations: [`docs/REAL_DATA_BENCHMARK.md`](docs/REAL_DATA_BENCHMARK.md).

The model lab samples only the chronological test partition. It displays both exact scores and thresholds, ground truth revealed after scoring, TP/FP/TN/FN outcomes, transformed feature values, the pipeline sequence, and global XGBoost importance. It never uses the displayed row's label as a model input. The test partition was reported for v1 before the validation-only v2 upgrade, so a new external time period is still required for an unbiased deployment check.

## Limitations

Production MIRAGE models still use the synthetic cross-sector schema. The external real-data benchmark is banking-only, anonymized, old, and spans two days. No probability calibration, live registry, drift monitoring, graph analytics, SHAP, temporal engine, or automated retraining is included. Joblib artifacts must only be loaded from this trusted local training workflow.

