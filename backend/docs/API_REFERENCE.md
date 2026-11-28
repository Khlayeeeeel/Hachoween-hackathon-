# API reference

Swagger/OpenAPI is served at `/docs`. All routes use prefix `/api/v1`.

| Method | URL | Purpose |
|---|---|---|
| GET | `/health` | API/model availability. |
| POST | `/data/generate` | Generate 100–100,000 rows by default configuration. |
| GET | `/data/statistics` | Current dataset distributions. |
| POST | `/anomaly/predict` | Single Isolation Forest score. |
| POST | `/anomaly/predict/batch` | Limited batch anomaly scores. |
| GET | `/anomaly/model-info` | Traceable model metadata. |
| POST | `/prediction/fraud` | Single XGBoost score and band. |
| POST | `/prediction/fraud/batch` | Limited batch fraud scores. |
| GET | `/prediction/model-info` | Traceable model metadata. |
| GET | `/models/metrics` | Both saved evaluation objects. |
| GET | `/benchmark/ulb/info` | Real-data methodology, metrics, thresholds, and global importance. |
| GET | `/benchmark/ulb/samples` | Browse untouched test records by actual class. |
| GET | `/benchmark/ulb/predict/{row_index}` | Run both persisted models on one untouched test record. |

Generation request: `{"rows":10000,"seed":42,"suspicious_rate":0.06}`. Prediction bodies are documented interactively because every historical field is validated. Example output: `{"transaction_id":"TXN-1","predicted_class":1,"fraud_probability":0.87,"risk_level":"CRITICAL","model":"xgboost","model_version":"1.0.0"}`.

Invalid bodies return 422 with `error=validation_error`; oversized generation/batches return 413; missing data returns 404; missing model artifacts return 503 with a training command. Unhandled exceptions return a generic 500 without filesystem details.

The static evaluation console at `/demo/` consumes only the three ULB benchmark routes. Ground truth is retrieved for evaluation display but is removed before the stored row is passed into either pipeline.

