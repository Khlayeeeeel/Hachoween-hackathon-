# XGBoost fraud model

The primary supervised estimator is `XGBClassifier` with 180 trees, learning rate 0.07, depth candidates 3/5, 0.9 row/column sampling, histogram trees, and seed 42. `scale_pos_weight` is calculated from training labels. Depth is selected by validation PR-AUC; the final train+validation fit is evaluated once on a customer-disjoint test set.

Default held-out synthetic metrics: accuracy 0.9995, precision 0.9917, recall 1.0000, F1 0.9958, ROC-AUC 1.0000 rounded, PR-AUC 0.9999; confusion matrix `[[1906, 1], [0, 119]]`. The extreme score reflects intentionally separable synthetic rules and is not a real-world claim.

Scores are not calibrated. Risk bands are configurable metadata thresholds: LOW <0.30, MEDIUM <0.60, HIGH <0.80, CRITICAL otherwise. Class threshold defaults to 0.50.

Retrain with `python -m scripts.train_fraud`. If XGBoost is absent, training raises an explicit installation error; no silent fallback is used.

