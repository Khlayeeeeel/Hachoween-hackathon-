# Feature engineering

All rolling fields are updated online: a record's features are calculated before that record is appended to customer history. Future events therefore cannot contribute.

- `amount_deviation_ratio = abs(amount - prior_mean) / max(prior_mean, 1)`; both sectors.
- `claim_amount_deviation_ratio` uses the same definition for insurance and is missing for banking.
- `transaction_frequency_24h` counts earlier customer events in the preceding 24 hours.
- `transaction_velocity_1h` counts earlier events in the preceding hour.
- account/customer age, recipient novelty, weekend/hour, claim history, sector, type, and currency are passed through the shared contract.

Numeric values receive median imputation and robust scaling. Categories receive most-frequent imputation and one-hot encoding with unknown-category tolerance. The preprocessor is fitted only on training data and persisted in the same pipeline as the estimator.

Identifiers, timestamps, `label`, `scenario_type`, and `scenario_group` are in `FORBIDDEN_MODEL_COLUMNS`; an executable guard and tests prevent accidental selection.

