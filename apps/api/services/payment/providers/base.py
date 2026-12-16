"""Abstract payment provider — all providers must implement this interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class ChargeResult:
    payment_url: str
    reference: str


@dataclass
class PaymentStatus:
    paid: bool
    amount_kobo: int
    reference: str
    raw_data: dict


@dataclass
class TransferResult:
    transfer_ref: str
    status: str  # Paystack's raw transfer status: "success", "pending", "otp", "failed", ...


@dataclass
class RefundResult:
    refund_ref: str
    success: bool


@dataclass
class RefundRecord:
    """A refund the provider already holds for a payment."""

    refund_ref: str
    amount_kobo: int
    status: str  # Paystack: "pending", "processing", "processed", "failed", "needs-attention"
    note: str  # the merchant note sent with it


@dataclass
class BankInfo:
    name: str
    code: str


@dataclass
class AccountVerifyResult:
    account_name: str
    account_number: str


@dataclass
class RecipientResult:
    recipient_code: str


@dataclass
class WebhookEvent:
    event_type: str       # "charge.success", "transfer.success", etc.
    reference: str        # transaction reference
    amount_kobo: int
    success: bool
    raw_data: dict


class PaymentProvider(ABC):
    @abstractmethod
    async def initiate_charge(
        self, order_id: str, amount_kobo: int, customer_email: str, callback_url: str = "",
        reference_suffix: str | None = None,
    ) -> ChargeResult: ...

    @abstractmethod
    async def verify_payment(self, reference: str) -> PaymentStatus: ...

    @abstractmethod
    async def transfer_to_vendor(
        self, recipient_code: str, amount_kobo: int, reference: str
    ) -> TransferResult: ...

    @abstractmethod
    async def verify_transfer(self, reference: str) -> TransferResult | None:
        """Ask the provider for a transfer's current status by the reference we sent. Returns None
        when the provider has no transfer with that reference."""

    @abstractmethod
    async def refund(self, payment_ref: str, amount_kobo: int, note: str) -> RefundResult:
        """Send money back. Raises AppError "REFUND_FAILED" only when the provider definitely
        refused; any other exception means the refund may or may not have been accepted."""

    @abstractmethod
    async def list_refunds(self, payment_ref: str) -> list[RefundRecord]:
        """Every refund the provider holds for this payment. Raises if it cannot say for sure."""

    @abstractmethod
    async def verify_webhook(
        self, payload: bytes, signature: str, header_name: str = ""
    ) -> WebhookEvent: ...

    @abstractmethod
    async def get_banks(self) -> list[BankInfo]: ...

    @abstractmethod
    async def resolve_account(
        self, account_number: str, bank_code: str
    ) -> AccountVerifyResult: ...

    @abstractmethod
    async def create_transfer_recipient(
        self, account_name: str, account_number: str, bank_code: str
    ) -> RecipientResult: ...
