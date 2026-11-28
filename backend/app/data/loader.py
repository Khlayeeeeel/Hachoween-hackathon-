from pathlib import Path

import pandas as pd

from app.data.validation import validate_dataset


def load_dataset(path: Path) -> pd.DataFrame:
    if not path.is_file():
        raise FileNotFoundError(f"Dataset not found: {path}")
    frame = pd.read_csv(path)
    validate_dataset(frame)
    return frame
