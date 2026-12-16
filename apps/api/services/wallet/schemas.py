from pydantic import BaseModel, ConfigDict, Field


class WalletPeriodSummary(BaseModel):
    """The same cards, but only for activity inside the chosen date range. Balances and
    withdrawal limits always use the all-time fields, never these."""

    ongoing_kobo: int  # orders placed in the range that are still in progress
    clearing_kobo: int  # orders delivered in the range, still inside the dispute window (incl. disputed)
    available_kobo: int  # net wallet movement in the range
    requested_kobo: int  # withdrawal requests made in the range that are pending / in flight
    paid_out_kobo: int  # withdrawals paid in the range


class WalletSummaryResponse(BaseModel):
    # Money states, in the order a naira travels through them.
    ongoing_kobo: int  # orders still in progress (paid, not yet delivered)
    clearing_kobo: int  # delivered, inside the dispute window — not withdrawable yet (vendors only)
    on_hold_kobo: int  # orders under dispute
    available_kobo: int  # withdrawable now
    requested_kobo: int  # in a payout request awaiting admin / transfer in flight
    paid_out_kobo: int  # collected: admin approved and Paystack confirmed
    lifetime_earned_kobo: int
    min_withdrawal_kobo: int
    has_payout_account: bool
    period: WalletPeriodSummary | None = None


class WalletEntryResponse(BaseModel):
    id: str
    kind: str
    amount_kobo: int
    order_id: str | None
    payout_request_id: str | None
    metadata: dict | None
    created_at: str


class PaginatedWalletEntriesResponse(BaseModel):
    items: list[WalletEntryResponse]
    total: int
    page: int
    page_size: int


class CreatePayoutRequest(BaseModel):
    amount_kobo: int = Field(gt=0)


class ApprovePayoutRequest(BaseModel):
    approved_kobo: int = Field(gt=0)
    pin: str = Field(pattern=r"^\d{4}$")  # the approving admin's own payout PIN
    note: str | None = Field(default=None, max_length=500)


class RejectPayoutRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    note: str = Field(min_length=3, max_length=500)


class SetPayoutPinRequest(BaseModel):
    pin: str = Field(pattern=r"^\d{4}$")
    current_password: str = Field(min_length=1)


class PayoutPinStatusResponse(BaseModel):
    is_set: bool


class PayoutEventResponse(BaseModel):
    id: str
    event: str
    actor_id: str | None
    actor_name: str | None = None  # admin portal only
    actor_role: str
    amount_kobo: int | None
    note: str | None
    created_at: str


class PayoutRequestResponse(BaseModel):
    id: str
    owner_type: str
    owner_id: str
    owner_name: str | None
    requested_kobo: int
    approved_kobo: int | None
    status: str
    destination: dict | None
    decided_by: str | None  # admin portal only — always None for vendors and riders
    decided_by_name: str | None = None  # admin portal only
    decided_at: str | None
    decision_note: str | None
    paid_at: str | None
    failure_reason: str | None
    created_at: str
    events: list[PayoutEventResponse] | None = None
    # Admin detail view only: the owner's balances at the moment of review.
    owner_available_kobo: int | None = None
    owner_lifetime_earned_kobo: int | None = None


class PaginatedPayoutRequestsResponse(BaseModel):
    items: list[PayoutRequestResponse]
    total: int
    page: int
    page_size: int
    pending_count: int
    pending_kobo: int
