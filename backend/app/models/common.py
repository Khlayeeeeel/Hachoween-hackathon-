from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit


@dataclass(frozen=True)
class DataSplit:
    train: pd.DataFrame
    validation: pd.DataFrame
    test: pd.DataFrame


def group_aware_split(frame: pd.DataFrame, seed: int = 42) -> DataSplit:
    """Split by customer, guaranteeing no customer/scenario group crosses partitions."""

    groups = frame["customer_id"].astype(str)
    outer = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=seed)
    train_val_idx, test_idx = next(outer.split(frame, frame["label"], groups))
    train_val = frame.iloc[train_val_idx].reset_index(drop=True)
    test = frame.iloc[test_idx].reset_index(drop=True)
    inner_groups = train_val["customer_id"].astype(str)
    inner = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=seed + 1)
    train_idx, val_idx = next(inner.split(train_val, train_val["label"], inner_groups))
    split = DataSplit(
        train=train_val.iloc[train_idx].reset_index(drop=True),
        validation=train_val.iloc[val_idx].reset_index(drop=True),
        test=test,
    )
    partitions = [set(part["customer_id"]) for part in (split.train, split.validation, split.test)]
    if partitions[0] & partitions[1] or partitions[0] & partitions[2] or partitions[1] & partitions[2]:
        raise RuntimeError("Customer leakage detected during splitting")
    return split


def precision_recall_at_k(labels: np.ndarray, scores: np.ndarray, fraction: float = 0.05) -> tuple[float, float]:
    k = max(1, int(len(labels) * fraction))
    top = np.argsort(scores)[::-1][:k]
    positives = int(labels.sum())
    true_positives = int(labels[top].sum())
    return true_positives / k, true_positives / positives if positives else 0.0


def json_safe_metrics(metrics: dict[str, object]) -> dict[str, object]:
    def convert(value: object) -> object:
        if isinstance(value, np.generic):
            return value.item()
        if isinstance(value, np.ndarray):
            return value.tolist()
        if isinstance(value, dict):
            return {str(key): convert(item) for key, item in value.items()}
        return value

    return {key: convert(value) for key, value in metrics.items()}
