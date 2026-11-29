from __future__ import annotations

from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

from app.data.validation import validate_dataset


@dataclass(frozen=True)
class GeneratorConfig:
    rows: int = 10_000
    seed: int = 42
    suspicious_rate: float = 0.06
    customers: int = 500

    def __post_init__(self) -> None:
        if self.rows < 100:
            raise ValueError("rows must be at least 100")
        if not 0.001 <= self.suspicious_rate <= 0.5:
            raise ValueError("suspicious_rate must be between 0.001 and 0.5")
        if self.customers < 10:
            raise ValueError("customers must be at least 10")


def generate_dataset(config: GeneratorConfig | None = None) -> pd.DataFrame:
    """Generate deterministic cross-sector events with point-in-time history features."""

    config = config or GeneratorConfig()
    rng = np.random.default_rng(config.seed)
    start = datetime(2024, 1, 1, tzinfo=UTC)
    offsets = np.sort(rng.integers(0, 365 * 24 * 60, size=config.rows))
    timestamps = [start + timedelta(minutes=int(value)) for value in offsets]
    customer_ids = [f"CUS-{i:05d}" for i in range(config.customers)]
    account_created = {customer: int(rng.integers(30, 3000)) for customer in customer_ids}
    customer_created = {customer: int(rng.integers(365, 8000)) for customer in customer_ids}
    histories: dict[str, list[tuple[datetime, float, str]]] = defaultdict(list)
    recent: dict[str, deque[datetime]] = defaultdict(deque)
    claim_counts: dict[str, int] = defaultdict(int)
    suspicious_counter = 0
    records: list[dict[str, object]] = []

    for index, timestamp in enumerate(timestamps):
        customer = str(rng.choice(customer_ids))
        history = histories[customer]
        sector = "insurance" if rng.random() < 0.25 else "banking"
        suspicious = bool(rng.random() < config.suspicious_rate)
        average = float(np.mean([amount for _, amount, _ in history])) if history else 250.0

        while recent[customer] and timestamp - recent[customer][0] > timedelta(hours=24):
            recent[customer].popleft()
        frequency_24h = len(recent[customer])
        velocity_1h = sum(timestamp - value <= timedelta(hours=1) for value in recent[customer])
        recipient_new = bool(rng.random() < (0.08 if not suspicious else 0.7))

        claim_id: str | None = None
        claim_amount: float | None = None
        company_id: str | None = None
        if sector == "banking":
            normal_type = str(rng.choice(["purchase", "transfer", "recurring_payment", "salary"], p=[0.55, 0.22, 0.13, 0.10]))
            transaction_type = normal_type
            base = {"purchase": 90.0, "transfer": 600.0, "recurring_payment": 150.0, "salary": 2500.0}[normal_type]
            amount = float(rng.lognormal(np.log(base), 0.55))
            scenario = "normal_banking"
            if suspicious:
                suspicious_counter += 1
                scenario = str(rng.choice(["large_transfer", "rapid_funds", "new_account_transfer", "amount_deviation"]))
                transaction_type = "transfer"
                multiplier = {"large_transfer": 18, "rapid_funds": 10, "new_account_transfer": 12, "amount_deviation": 15}[scenario]
                amount = max(float(rng.lognormal(np.log(max(average, 200.0) * multiplier), 0.25)), 5_000.0)
                if scenario == "rapid_funds":
                    velocity_1h += int(rng.integers(5, 12))
            merchant_id = f"MER-{int(rng.integers(1, 151)):04d}"
        else:
            transaction_type = "insurance_claim"
            company_id = f"COM-{int(rng.integers(1, 31)):03d}"
            merchant_id = f"PRO-{int(rng.integers(1, 81)):04d}"
            claim_id = f"CLM-{index:08d}"
            normal_claim = float(rng.lognormal(np.log(1400), 0.65))
            amount = normal_claim
            claim_amount = normal_claim
            scenario = "normal_claim"
            if suspicious:
                suspicious_counter += 1
                scenario = str(rng.choice(["high_claim", "repeated_claims", "suspicious_provider", "claim_deviation"]))
                factor = {"high_claim": 14, "repeated_claims": 8, "suspicious_provider": 10, "claim_deviation": 12}[scenario]
                amount = max(float(rng.lognormal(np.log(max(average, 400.0) * factor), 0.3)), 10_000.0)
                claim_amount = amount
                if scenario == "repeated_claims":
                    claim_counts[customer] += int(rng.integers(3, 7))
            claim_counts[customer] += 1

        group = f"SCN-{suspicious_counter:06d}" if suspicious else f"NORMAL-{customer}"
        record: dict[str, object] = {
            "transaction_id": f"TXN-{index:08d}",
            "customer_id": customer,
            "account_id": f"ACC-{int(customer.split('-')[1]):05d}-{int(rng.integers(1, 4))}",
            "company_id": company_id,
            "merchant_id": merchant_id,
            "sector": sector,
            "transaction_type": transaction_type,
            "amount": round(amount, 2),
            "currency": str(rng.choice(["TND", "EUR", "USD"], p=[0.86, 0.09, 0.05])),
            "transaction_timestamp": timestamp.isoformat(),
            "account_age_days": account_created[customer] + int((timestamp - start).days),
            "customer_age_days": customer_created[customer] + int((timestamp - start).days),
            "previous_transaction_count": len(history),
            "average_transaction_amount": round(average, 2),
            "transaction_frequency_24h": frequency_24h,
            "transaction_velocity_1h": velocity_1h,
            "recipient_is_new": recipient_new,
            "is_weekend": timestamp.weekday() >= 5,
            "hour_of_day": timestamp.hour,
            "claim_id": claim_id,
            "claim_amount": round(claim_amount, 2) if claim_amount is not None else None,
            "claim_history_count": claim_counts[customer] - (1 if sector == "insurance" else 0),
            "label": int(suspicious),
            "scenario_type": scenario,
            "scenario_group": group,
        }
        records.append(record)
        history.append((timestamp, amount, sector))
        recent[customer].append(timestamp)

    frame = pd.DataFrame.from_records(records)
    validate_dataset(frame)
    return frame


def save_dataset(frame: pd.DataFrame, path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(path, index=False)
    return path
