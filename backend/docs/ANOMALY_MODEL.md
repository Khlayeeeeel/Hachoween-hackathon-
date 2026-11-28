# Isolation Forest anomaly model

The default model uses 200 trees, contamination 0.06, automatic maximum samples, and seed 42. It trains only on normal rows from the customer-disjoint training partition and never consumes `label` as a feature.

Scikit-learn's decision score is negated so larger means more anomalous. The value is then clipped after min-max mapping between the normal-training 5th and 95th percentile anchors. The learned threshold is the contamination quantile mapped through the same anchors. The resulting 0–1 number is a ranking-oriented anomaly score, not a fraud probability.

Default held-out synthetic metrics: precision 0.4512, recall 0.8151, F1 0.5808, precision@top-5% 0.4554, recall@top-5% 0.3866, ROC-AUC 0.9573, PR-AUC 0.4532. Evaluation is only meaningful because external synthetic labels exist.

Retrain with `python -m scripts.train_anomaly`; inspect `artifacts/anomaly/metadata.json`; test inference through Swagger or `POST /api/v1/anomaly/predict`.

