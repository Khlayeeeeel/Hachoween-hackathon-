# Real-data benchmark: ULB credit-card fraud

## Dataset search and selection

Four serious Kaggle candidates were compared:

| Candidate | Strength | Reason selected/rejected |
|---|---|---|
| ULB Credit Card Fraud Detection | 284,807 real anonymized transactions; 492 frauds; open DbCL 1.0 data license | Selected as the best accessible, reproducible rare-event benchmark for both Isolation Forest and XGBoost. |
| IEEE-CIS Fraud Detection | Rich transaction and identity tables; 1.35 GB | Strong future benchmark, but governed by competition rules, requires account consent, and has 871 columns with substantial missingness and preprocessing scope. |
| PaySim | More than six million mobile-money events and useful temporal fields | Rejected for measuring “real accuracy” because it is simulator-generated synthetic data. Its balance fields also have documented leakage risk. |
| Vehicle Insurance Claim Fraud | 15,420 claims and 33 interpretable insurance fields | Useful supplemental insurance benchmark, but older, smaller, and weaker for testing the transaction anomaly model. It should be the next sector-specific experiment, not the primary benchmark. |

Selected source: <https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud>

- License reported by Kaggle CLI: Database Contents License 1.0 (`DbCL-1.0`).
- Downloaded file: `creditcard.csv`, 150,828,752 bytes.
- Raw SHA-256: `76274b691b16a6c49d3f159c883398e03ccd6d1ee12d9d8ee38f4b4b98551a89`.
- Raw shape: 284,807 rows × 31 columns.
- Raw labels: 284,315 normal and 492 fraud (0.1727%).
- Missing required values: zero.
- Exact duplicate rows removed before splitting: 1,081.
- Clean benchmark: 283,726 rows and 473 frauds (0.1667%).

The raw CSV is excluded from Git and must be obtained from Kaggle under its license.

## Leakage controls and evaluation design

The data is sorted by `Time` and split without shuffling:

| Partition | Rows | Frauds | Time range |
|---|---:|---:|---:|
| Train | 170,235 | 342 | 0–120,392 seconds |
| Validation | 56,745 | 57 | 120,393–145,233 seconds |
| Test | 56,746 | 74 | 145,234–172,792 seconds |

The first 60% trains models, the next 20% selects features/hyperparameters/decision thresholds, and the final 20% measures the locked configuration. Exact duplicates are removed before the split. `Class` is never an inference input feature. The final partition had already been reported for v1 before this v2 upgrade, a limitation disclosed below.

Features are PCA components `V1`–`V28`, log-transformed amount, elapsed days, and cyclical hour-of-day. Identifiers are unavailable in this anonymized dataset, so customer-group separation cannot be tested. This limitation is one reason the result is a benchmark rather than production validation.

Isolation Forest v2.1 is a **semi-supervised novelty detector**, not a purely unsupervised model. Mutual Information computed on a deterministic sample of 100,000 training rows selected `V17`, `V14`, `V12`, and `V10`. The forest then fits 150 trees only on the 169,893 known-normal training rows, with 2,048 samples per tree, `max_features=1.0`, automatic contamination offset, and seed 42.

The efficiency search evaluated 41 configurations on validation data and measured PR-AUC, F1, fit time, scoring latency, and serialized size. The finalists were then compared across seeds 17, 29, 42, 71, and 101. The selected configuration averaged 58.17% validation PR-AUC and 61.11% F1. In the final same-run comparison with the previous six-feature/300-tree baseline, mean scoring latency fell from 136.7 to 63.5 milliseconds per 10,000 rows, mean fit time from 1.80 to 0.88 seconds, and the serialized forest from 13.14 to 4.34 MB. Absolute timings vary by machine and system load; the report preserves the measured run. Test labels were not used for selection. The alert threshold is selected on validation F1.

XGBoost uses 300 trees, learning rate 0.05, class weighting 496.76, seed 42, and validation PR-AUC to choose depth 5 over depth 3. Its F1 decision threshold is also selected only on validation data.

## Held-out results

The test set contains 56,746 transactions and 74 frauds. Predicting every transaction as normal would achieve **99.8696% accuracy** while detecting no fraud.

| Metric | Isolation Forest | XGBoost |
|---|---:|---:|
| Accuracy | 99.8855% | 99.9489% |
| Always-normal accuracy | 99.8696% | 99.8696% |
| Balanced accuracy | 77.67% | 85.13% |
| Precision | 56.16% | 88.14% |
| Recall | 55.41% | 70.27% |
| F1 | 55.78% | 78.20% |
| ROC-AUC | 97.90% | 97.25% |
| PR-AUC | 55.84% | 79.28% |
| False-positive rate | 0.0565% | 0.0124% |
| Alerts | 73 | 59 |

Isolation Forest confusion matrix: `[[56640, 32], [33, 41]]`. It detected 41 of 74 frauds and generated 32 false alerts. Relative to the six-feature v2 model, v2.1 increased precision from 48.94% to 56.16%, increased F1 from 54.76% to 55.78%, and reduced false positives from 48 to 32. The efficiency trade-off is lower recall (62.16% to 55.41%) and slightly lower PR-AUC (57.73% to 55.84%). Relative to the original v1, F1 remains far higher than 17.84% and false positives remain far below 314.

XGBoost confusion matrix: `[[56665, 7], [22, 52]]`. It detected 52 of 74 frauds with seven false alerts.

XGBoost remains the stronger operational model on this benchmark. Isolation Forest v2 is now a credible secondary novelty signal, but it is not label-free and should not be presented as a calibrated fraud probability or an automatic rejection system.

The final 20% was not consulted during v2 candidate selection, but it had already been reported for the v1 baseline. Therefore this comparison is a controlled benchmark iteration, not a pristine never-before-observed external test. A new institution/time period is required for unbiased deployment validation.

## Reproduction

```powershell
python -m pip install -r requirements-kaggle.txt
kaggle datasets download mlg-ulb/creditcardfraud -f creditcard.csv -p datasets/external/ulb_creditcard --unzip
python -m scripts.train_ulb_benchmark
```

Outputs are stored under `artifacts/benchmarks/ulb/` with complete pipelines, metadata, JSON metrics, human-readable reports, dataset fingerprints, and selected thresholds.

Start the API with `uvicorn app.main:app --reload`, then open <http://localhost:8000/demo/>. The interface lets you filter untouched test rows, score them with both persisted models, reveal the actual label, inspect the exact threshold comparison, and view every transformed input. The displayed XGBoost importance is explicitly global model importance—not a per-row explanation.

## Limitations

This is a much stronger check than synthetic evaluation, but it is not the system's universal “real accuracy.” The data is from September 2013, spans only two days, contains anonymized PCA features, has no customer/account groups, and covers banking card transactions rather than insurance. Performance can change materially across institutions, countries, products, time periods, fraud strategies, and label-review policies. An authorized institutional pilot with forward-time evaluation and drift monitoring is still required.

