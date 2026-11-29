# Synthetic dataset

The default deterministic seed creates 10,000 fictional records across banking and insurance. Suspicious scenarios are rule-defined ground truth for software/model evaluation, not estimates of real fraud prevalence.

## Columns

| Column | Type/role | Meaning |
|---|---|---|
| `transaction_id` | string identifier | Unique event key. |
| `customer_id`, `account_id` | string identifier | Fictional ownership keys. |
| `company_id`, `merchant_id` | nullable identifiers | Insurer/provider/company or counterparty. |
| `sector` | feature | `banking` or `insurance`. |
| `transaction_type` | feature | Salary, purchase, transfer, recurring payment, or claim. |
| `amount`, `currency` | features | Event amount and TND/EUR/USD code. |
| `transaction_timestamp` | metadata | UTC event time; not a direct model input. |
| `account_age_days`, `customer_age_days` | features | Ages known at event time. |
| `previous_transaction_count` | feature | Customer events strictly before this event. |
| `average_transaction_amount` | feature | Mean of that customer's prior events; 250 cold-start prior. |
| `transaction_frequency_24h`, `transaction_velocity_1h` | features | Prior-event counts in trailing windows. |
| `recipient_is_new`, `is_weekend`, `hour_of_day` | features | Point-in-time context. |
| `claim_id`, `claim_amount` | nullable identifier/feature | Required only for insurance; forbidden for banking. |
| `claim_history_count` | feature | Claims known before the event. |
| `label` | target | 0 normal, 1 suspicious. |
| `scenario_type`, `scenario_group` | metadata | Ground-truth audit and split controls; never features. |
| deviation ratios | processed features | Absolute deviation divided by prior average. |

Required values are never imputed during validation. Invalid/missing required fields, duplicate IDs, negative amounts, timestamps, sectors, categories, labels, ranges, and contradictory claim fields produce explicit issues. Optional model values use median/mode imputation inside a train-fitted pipeline.

Generate with `python -m scripts.generate_data`. Change row count/seed through `GeneratorConfig` or `POST /api/v1/data/generate` (server limit applies).

## External ULB benchmark

The Git-ignored `datasets/external/ulb_creditcard/creditcard.csv` is downloaded from Kaggle and is never mixed into the production MIRAGE dataset. It contains 284,807 anonymized European card transactions, 492 labeled frauds, `Time`, `Amount`, and PCA components `V1`–`V28`. The benchmark removes 1,081 exact duplicates before chronological splitting, leaving 283,726 rows and 473 frauds. See `REAL_DATA_BENCHMARK.md` for the source, checksum, split, and results.

