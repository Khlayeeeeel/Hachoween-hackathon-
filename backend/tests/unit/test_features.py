from app.features.engineering import FORBIDDEN_MODEL_COLUMNS, MODEL_FEATURES, assert_no_leakage, engineer_features
from app.features.preprocessing import build_preprocessor


def test_feature_contract_excludes_identifiers_and_target(sample_frame: object) -> None:
    assert not set(MODEL_FEATURES) & FORBIDDEN_MODEL_COLUMNS
    engineered = engineer_features(sample_frame)  # type: ignore[arg-type]
    transformed = build_preprocessor().fit_transform(engineered)
    assert transformed.shape[0] == len(engineered)
    assert transformed.shape[1] >= len(MODEL_FEATURES)


def test_leakage_guard() -> None:
    try:
        assert_no_leakage(["amount", "label"])
    except ValueError as error:
        assert "label" in str(error)
    else:
        raise AssertionError("Leakage guard did not reject label")
