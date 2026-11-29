from __future__ import annotations

from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler

from app.features.engineering import CATEGORICAL_FEATURES, NUMERIC_FEATURES, assert_no_leakage


def build_preprocessor() -> ColumnTransformer:
    """Build the single preprocessing contract shared by both model families."""

    assert_no_leakage(NUMERIC_FEATURES + CATEGORICAL_FEATURES)
    numeric = Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", RobustScaler())])
    categorical = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        [("numeric", numeric, NUMERIC_FEATURES), ("categorical", categorical, CATEGORICAL_FEATURES)],
        remainder="drop",
    )
