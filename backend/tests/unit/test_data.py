import pandas as pd
import pytest

from app.data.generator import GeneratorConfig, generate_dataset
from app.data.validation import DataValidationError, validate_dataset


def test_generation_is_reproducible() -> None:
    first = generate_dataset(GeneratorConfig(rows=300, seed=7, customers=30))
    second = generate_dataset(GeneratorConfig(rows=300, seed=7, customers=30))
    pd.testing.assert_frame_equal(first, second)
    assert set(first["sector"]) == {"banking", "insurance"}
    assert set(first["label"]) == {0, 1}


@pytest.mark.parametrize(
    ("mutation", "code"),
    [
        (lambda frame: frame.__setitem__("amount", -1), "invalid_amount"),
        (lambda frame: frame.__setitem__("transaction_timestamp", "bad"), "invalid_timestamp"),
        (lambda frame: frame.__setitem__("label", 4), "invalid_label"),
    ],
)
def test_validation_rejects_invalid_data(mutation: object, code: str) -> None:
    frame = generate_dataset(GeneratorConfig(rows=100, seed=9, customers=15))
    mutation(frame)  # type: ignore[operator]
    with pytest.raises(DataValidationError) as error:
        validate_dataset(frame)
    assert code in {issue.code for issue in error.value.report.issues}


def test_validation_rejects_duplicates_and_missing_values() -> None:
    frame = generate_dataset(GeneratorConfig(rows=100, seed=10, customers=15))
    frame.loc[1, "transaction_id"] = frame.loc[0, "transaction_id"]
    frame.loc[2, "customer_id"] = None
    report = validate_dataset(frame, raise_on_error=False)
    assert {issue.code for issue in report.issues} >= {"duplicate_id", "missing_required"}
