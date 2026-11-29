# Troubleshooting

- `ModuleNotFoundError`: activate `.venv` and reinstall `requirements.txt`.
- XGBoost missing: install pinned requirements; training intentionally refuses to substitute a different estimator.
- dataset not found: run `python -m scripts.generate_data`.
- model 503/degraded health: run both training scripts, then restart Uvicorn.
- artifact load error: delete only the affected locally generated artifact directory and retrain; never load downloaded Joblib files.
- 422 response: compare the request with Swagger; insurance needs claim type/amount, banking forbids them.
- 413 response: reduce rows/batch size or deliberately change the configured safe limit.
- unknown category: the encoder tolerates unknown values internally, but the public API deliberately restricts categories to the documented contract.
- unexpectedly high synthetic metrics: expected for rule-separated scenarios; validate on authorized, representative, time-split data before any operational claim.
- port 8000 occupied: run `uvicorn app.main:app --port 8001`.

