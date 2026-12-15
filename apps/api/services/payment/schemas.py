from __future__ import annotations

from pydantic import BaseModel, Field


class InitiatePaymentResponse(BaseModel):
    payment_url: str
    reference: str
    escrow_id: str


class InitiateGroupPaymentRequest(BaseModel):
    order_ids: list[str] = Field(min_length=2, max_length=20)


class InitiateGroupPaymentResponse(BaseModel):
    payment_url: str
    reference: str
    order_ids: list[str]


class VerifyPaymentResponse(BaseModel):
    paid: bool
    order_id: str
    # Every order the payment covered (several when one cart spanned stores).
    order_ids: list[str] = []
    status: str = Field(description="The order's status after verification")


class EscrowStatusResponse(BaseModel):
    id: str
    order_id: str
    provider: str
    provider_ref: str
    amount_kobo: int
    status: str
    created_at: str

    model_config = {"from_attributes": True}


class RefundRequest(BaseModel):
    amount_kobo: int = Field(gt=0, description="Amount to refund in kobo")
    reason: str = Field(min_length=1)
