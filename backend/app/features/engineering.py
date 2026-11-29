from __future__ import annotations

import numpy as np
import pandas as pd

IDENTIFIER_COLUMNS = {
    "transaction_id",
    "customer_id",
    "account_id",
    "company_id",
    "merchant_id",
    "claim_id",
}
TARGET_COLUMNS = {"label"}
METADATA_COLUMNS = {"transaction_timestamp", "scenario_type", "scenario_group"}
FORBIDDEN_MODEL_COLUMNS = IDENTIFIER_COLUMNS | TARGET_COLUMNS | METADATA_COLUMNS

NUMERIC_FEATURES = [
    "amount",
    "account_age_days",
    "customer_age_days",
    "previous_transaction_count",
    "average_transaction_amount",
    "transaction_frequency_24h",
    "transaction_velocity_1h",
    "recipient_is_new",
    "is_weekend",
    "hour_of_day",
    "claim_amount",
    "claim_history_count",
    "amount_deviation_ratio",
    "claim_amount_deviation_ratio",
]
CATEGORICAL_FEATURES = ["sector", "transaction_type", "currency"]
MODEL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES


def engineer_features(frame: pd.DataFrame) -> pd.DataFrame:
    """Derive safe ratios using only values available at prediction time."""

    engineered = frame.copy()
    average = pd.to_numeric(engineered["average_transaction_amount"], errors="coerce").clip(lower=1.0)
    amount = pd.to_numeric(engineered["amount"], errors="coerce")
    engineered["amount_deviation_ratio"] = (amount - average).abs() / average
    claim = pd.to_numeric(engineered["claim_amount"], errors="coerce")
    engineered["claim_amount_deviation_ratio"] = np.where(
        engineered["sector"].eq("insurance"),
        (claim - average).abs() / average,
        np.nan,
    )
    return engineered[MODEL_FEATURES]


def build_processed_dataset(frame: pd.DataFrame) -> pd.DataFrame:
    """Return the validated canonical data plus auditable derived ratio columns."""

    processed = frame.copy()
    engineered = engineer_features(frame)
    processed["amount_deviation_ratio"] = engineered["amount_deviation_ratio"]
    processed["claim_amount_deviation_ratio"] = engineered["claim_amount_deviation_ratio"]
    return processed


def assert_no_leakage(feature_columns: list[str]) -> None:
    leaked = sorted(set(feature_columns) & FORBIDDEN_MODEL_COLUMNS)
    if leaked:
        raise ValueError(f"Forbidden leakage columns selected: {leaked}")
