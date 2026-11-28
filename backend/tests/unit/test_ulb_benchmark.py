import pandas as pd

from app.benchmarks.ulb import ULBBenchmarkConfig, ULBFeatureTransformer, chronological_split


def _ulb_frame(rows: int = 100) -> pd.DataFrame:
    data: dict[str, object] = {
        "Time": list(range(rows)),
        "Amount": [float(index + 1) for index in range(rows)],
        "Class": [1 if index % 25 == 0 else 0 for index in range(rows)],
    }
    data.update({f"V{index}": [float(index)] * rows for index in range(1, 29)})
    return pd.DataFrame(data)


def test_ulb_features_and_chronological_split() -> None:
    frame = _ulb_frame()
    split = chronological_split(frame, ULBBenchmarkConfig())
    assert len(split.train) == 60
    assert len(split.validation) == 20
    assert len(split.test) == 20
    assert split.train["Time"].max() < split.validation["Time"].min()
    assert split.validation["Time"].max() < split.test["Time"].min()
    transformed = ULBFeatureTransformer().fit_transform(frame.drop(columns="Class"))
    assert transformed.shape == (100, 32)
    assert transformed.isna().sum().sum() == 0


def test_ulb_feature_transformer_can_select_anomaly_features() -> None:
    transformed = ULBFeatureTransformer(selected_features=("V17", "V14", "log_amount")).fit_transform(_ulb_frame().drop(columns="Class"))
    assert transformed.columns.tolist() == ["V17", "V14", "log_amount"]


def test_default_ulb_anomaly_configuration_is_efficiency_tuned() -> None:
    config = ULBBenchmarkConfig()
    assert config.anomaly_feature_count == 4
    assert config.anomaly_estimators == 150
    assert config.anomaly_max_samples == 2_048
