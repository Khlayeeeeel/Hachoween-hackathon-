# Architecture

## Data and training flow

`GeneratorConfig` → ordered point-in-time event generation → validation → raw CSV → auditable processed CSV → customer-group split → train-only preprocessing → model fitting → held-out evaluation → Joblib pipeline + JSON metadata/metrics.

Normal-only training is used for Isolation Forest. XGBoost selects `max_depth` on a customer-disjoint validation partition, refits on train+validation, then evaluates once on the untouched customer-disjoint test set. Customer isolation also keeps every synthetic suspicious scenario out of opposing partitions because each scenario belongs to one customer.

## Prediction flow

FastAPI validates a request → dependency retrieves the startup-loaded service → shared feature engineering runs → the persisted preprocessing/model pipeline scores → a typed response is returned. Prediction requests never train models.

## Responsibilities

- `core`: paths, limits, CORS, logging.
- `data`: source generation and validation policy.
- `features`: permitted model columns and preprocessing.
- `models`: estimator-specific training, evaluation, inference.
- `utils/artifacts.py`: fingerprints, dependency versions, trusted persistence.
- `services`: future model-registry seam.
- `api`: HTTP concerns only.

Future graph, temporal, fusion, explanation, and copilot engines can consume the canonical transaction contract or add services without changing the model APIs.

