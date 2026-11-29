from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class TransactionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    transaction_id: str = Field(min_length=1, max_length=100)
    sector: Literal["banking", "insurance"]
    transaction_type: Literal["salary", "purchase", "transfer", "recurring_payment", "insurance_claim"]
    amount: float = Field(ge=0, le=1_000_000_000)
    currency: Literal["TND", "EUR", "USD"] = "TND"
    account_age_days: int = Field(ge=0, le=100_000)
    customer_age_days: int = Field(ge=0, le=100_000)
    previous_transaction_count: int = Field(ge=0)
    average_transaction_amount: float = Field(ge=0, le=1_000_000_000)
    transaction_frequency_24h: int = Field(ge=0, le=100_000)
    transaction_velocity_1h: int = Field(ge=0, le=100_000)
    recipient_is_new: bool
    is_weekend: bool
    hour_of_day: int = Field(ge=0, le=23)
    claim_amount: float | None = Field(default=None, ge=0, le=1_000_000_000)
    claim_history_count: int = Field(default=0, ge=0)

    @model_validator(mode="after")
    def validate_sector_fields(self) -> TransactionInput:
        if self.sector == "insurance" and (self.transaction_type != "insurance_claim" or self.claim_amount is None):
            raise ValueError("Insurance events require insurance_claim type and claim_amount")
        if self.sector == "banking" and (self.transaction_type == "insurance_claim" or self.claim_amount is not None):
            raise ValueError("Banking events cannot contain insurance claim fields")
        return self


class TransactionBatchInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    transactions: list[TransactionInput] = Field(min_length=1)
