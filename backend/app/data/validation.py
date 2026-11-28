from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import pandas as pd

SECTORS = {"banking", "insurance"}
TRANSACTION_TYPES = {
    "salary",
    "purchase",
    "transfer",
    "recurring_payment",
    "insurance_claim",
}
REQUIRED_COLUMNS = {
    "transaction_id",
    "customer_id",
    "account_id",
    "sector",
    "transaction_type",
    "amount",
    "currency",
    "transaction_timestamp",
    "account_age_days",
    "customer_age_days",
    "previous_transaction_count",
    "average_transaction_amount",
    "transaction_frequency_24h",
    "transaction_velocity_1h",
    "recipient_is_new",
    "is_weekend",
    "hour_of_day",
    "claim_history_count",
    "label",
    "scenario_type",
    "scenario_group",
}


@dataclass(frozen=True)
class ValidationIssue:
    code: str
    message: str
    rows: list[int] = field(default_factory=list)

    def as_dict(self) -> dict[str, Any]:
        return {"code": self.code, "message": self.message, "rows": self.rows[:20]}


@dataclass(frozen=True)
class ValidationReport:
    row_count: int
    issues: list[ValidationIssue]

    @property
    def is_valid(self) -> bool:
        return not self.issues

    def as_dict(self) -> dict[str, Any]:
        return {
            "is_valid": self.is_valid,
            "row_count": self.row_count,
            "issues": [issue.as_dict() for issue in self.issues],
        }


class DataValidationError(ValueError):
    def __init__(self, report: ValidationReport) -> None:
        self.report = report
        details = "; ".join(issue.message for issue in report.issues)
        super().__init__(f"Dataset validation failed: {details}")


def _rows(mask: pd.Series) -> list[int]:
    return [int(value) for value in mask[mask].index[:20]]


def validate_dataset(frame: pd.DataFrame, *, raise_on_error: bool = True) -> ValidationReport:
    """Validate the canonical event dataset without silently changing records."""

    issues: list[ValidationIssue] = []
    missing_columns = sorted(REQUIRED_COLUMNS - set(frame.columns))
    if missing_columns:
        issues.append(ValidationIssue("missing_columns", f"Missing columns: {missing_columns}"))
        report = ValidationReport(len(frame), issues)
        if raise_on_error:
            raise DataValidationError(report)
        return report

    required_values = ["transaction_id", "customer_id", "account_id", "sector", "amount", "transaction_timestamp", "label"]
    missing = frame[required_values].isna().any(axis=1)
    if missing.any():
        issues.append(ValidationIssue("missing_required", "Required values are missing", _rows(missing)))

    duplicate = frame["transaction_id"].duplicated(keep=False)
    if duplicate.any():
        issues.append(ValidationIssue("duplicate_id", "Duplicate transaction IDs found", _rows(duplicate)))

    numeric_amount = pd.to_numeric(frame["amount"], errors="coerce")
    invalid_amount = numeric_amount.isna() | (numeric_amount < 0)
    if invalid_amount.any():
        issues.append(ValidationIssue("invalid_amount", "Amounts must be finite non-negative numbers", _rows(invalid_amount)))

    invalid_timestamp = pd.to_datetime(frame["transaction_timestamp"], errors="coerce", utc=True).isna()
    if invalid_timestamp.any():
        issues.append(ValidationIssue("invalid_timestamp", "Invalid timestamps found", _rows(invalid_timestamp)))

    invalid_sector = ~frame["sector"].isin(SECTORS)
    if invalid_sector.any():
        issues.append(ValidationIssue("invalid_sector", f"Sector must be one of {sorted(SECTORS)}", _rows(invalid_sector)))

    invalid_type = ~frame["transaction_type"].isin(TRANSACTION_TYPES)
    if invalid_type.any():
        issues.append(ValidationIssue("invalid_category", "Unsupported transaction type", _rows(invalid_type)))

    invalid_label = ~frame["label"].isin([0, 1])
    if invalid_label.any():
        issues.append(ValidationIssue("invalid_label", "Labels must be 0 or 1", _rows(invalid_label)))

    range_rules = {
        "account_age_days": (0, None),
        "customer_age_days": (0, None),
        "previous_transaction_count": (0, None),
        "average_transaction_amount": (0, None),
        "transaction_frequency_24h": (0, None),
        "transaction_velocity_1h": (0, None),
        "hour_of_day": (0, 23),
        "claim_history_count": (0, None),
    }
    for column, (minimum, maximum) in range_rules.items():
        values = pd.to_numeric(frame[column], errors="coerce")
        invalid = values.isna() | (values < minimum)
        if maximum is not None:
            invalid |= values > maximum
        if invalid.any():
            issues.append(ValidationIssue("invalid_range", f"Invalid numeric range in {column}", _rows(invalid)))

    insurance = frame["sector"].eq("insurance")
    banking = frame["sector"].eq("banking")
    bad_claim = insurance & (frame["claim_id"].isna() | frame["claim_amount"].isna())
    if bad_claim.any():
        issues.append(ValidationIssue("missing_claim", "Insurance events require claim fields", _rows(bad_claim)))
    contradictory = banking & (frame["claim_id"].notna() | frame["claim_amount"].notna())
    if contradictory.any():
        issues.append(ValidationIssue("banking_claim_fields", "Banking events cannot contain claim fields", _rows(contradictory)))

    report = ValidationReport(len(frame), issues)
    if raise_on_error and not report.is_valid:
        raise DataValidationError(report)
    return report
