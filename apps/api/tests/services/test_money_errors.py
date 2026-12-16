"""Money errors found before production: payout destination, dispute splits, refunds in reports,
status overrides, revenue dating, per-size discounts and clearing category fields."""
import uuid
from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from core.exceptions import AppError, ValidationException
from services.admin.drilldown import DrilldownService
from services.admin.finance import FinanceService
from services.admin.router import _listed_gain_kobo
from services.admin.schemas import ApproveProductRequest
from services.admin.service import AdminService
from services.analytics.models import AuditLog
from services.analytics.service import LAGOS, AnalyticsService
from services.categories.models import Category
from services.categories.schemas import CategoryUpdate
from services.categories.service import CategoryService
from services.dispute.models import Dispute
from services.dispute.schemas import ResolveDisputeRequest
from services.dispute.service import DisputeService
from services.orders.models import OrderEvent
from services.payment.models import EscrowStatus, EscrowTransaction
from services.payment.service import PaymentService
from services.vendor.models import Product
from services.wallet.models import PayoutRequest, PayoutStatus
from services.wallet.service import WalletService
from tests.services.test_wallet import _seed, run


class Provider:
    def __init__(self, fail: bool = False) -> None:
        self.fail = fail
        self.refunds: list[int] = []
        self.transfers: list[str] = []

    async def list_refunds(self, ref: str):  # type: ignore[no-untyped-def]
        return []

    async def refund(self, ref: str, amount: int, note: str):  # type: ignore[no-untyped-def]
        if self.fail:
            raise AppError(502, "REFUND_FAILED", "no")
        self.refunds.append(amount)
        return SimpleNamespace(refund_ref="rf_1")

    async def transfer_to_vendor(self, recipient: str, amount: int, ref: str):  # type: ignore[no-untyped-def]
        self.transfers.append(recipient)
        return SimpleNamespace(status="pending", transfer_ref=ref)


@pytest.fixture
def provider(monkeypatch):  # type: ignore[no-untyped-def]
    fake = Provider()
    monkeypatch.setattr("services.payment.providers.registry.get_provider", lambda _n: fake)
    monkeypatch.setattr("services.payment.service.get_provider", lambda _n: fake)
    return fake


def test_listed_gain_takes_both_figures_from_the_same_size() -> None:
    # S is the cheapest to customers; M costs us less. 700 - 100 would be wrong.
    product = SimpleNamespace(price_kobo=700, vendor_price_kobo=100, size_prices={
        "S": {"vendor": 500, "shown": 700, "price": 700},
        "M": {"vendor": 100, "shown": 900, "price": 900},
    })
    assert _listed_gain_kobo(product) == 200


# ── Payout destination ────────────────────────────────────────────────────────

async def _withdrawal(db):  # type: ignore[no-untyped-def]
    s = await _seed(db)
    svc = WalletService(db)
    await svc.credit_vendor_for_order(s.order)
    req = await svc.request_withdrawal("vendor", str(s.vendor_user.id), 500_000)
    await db.refresh(req)
    return s, svc, req


def test_approval_refused_when_the_account_changed(provider) -> None:  # type: ignore[no-untyped-def]
    async def body(db):  # type: ignore[no-untyped-def]
        s, svc, req = await _withdrawal(db)
        assert req.recipient_code == "RCP_v"
        s.vendor.paystack_recipient_code = "RCP_other"  # even if the last four digits match
        await db.flush()
        with pytest.raises(AppError) as err:
            await svc.approve(str(req.id), str(s.admin.id), 500_000, None)
        assert err.value.code == "PAYOUT_DESTINATION_CHANGED"
        assert provider.transfers == [] and req.status == PayoutStatus.REQUESTED
        await svc.reject(str(req.id), str(s.admin.id), "account changed")  # the way out still works

    run(body)


@pytest.mark.parametrize("change", ["none", "snapshot", "audit"])
def test_requests_from_before_the_recipient_was_stored(provider, change: str) -> None:  # type: ignore[no-untyped-def]
    async def body(db):  # type: ignore[no-untyped-def]
        s, svc, req = await _withdrawal(db)
        req.recipient_code = None
        if change == "snapshot":
            s.vendor.payout_account_number = "0000000000"
        if change == "audit":  # a different account with the same last four digits
            db.add(AuditLog(actor_id=s.vendor_user.id, action="payout.account_change",
                            target_type="vendor", target_id=str(s.vendor.id)))
        await db.flush()
        if change == "none":
            assert (await svc.approve(str(req.id), str(s.admin.id), 500_000, None)).status == "PROCESSING"
        else:
            with pytest.raises(AppError) as err:
                await svc.approve(str(req.id), str(s.admin.id), 500_000, None)
            assert err.value.code == "PAYOUT_DESTINATION_CHANGED" and provider.transfers == []
        assert (await db.get(PayoutRequest, req.id)) is not None

    run(body)


# ── Disputes, refunds and the figures ─────────────────────────────────────────

async def _disputed(db):  # type: ignore[no-untyped-def]
    s = await _seed(db, delivered_kobo=1_000_000)  # delivery fee 80,000
    s.order.status = "DISPUTED"
    s.order.vendor_total_kobo = 900_000
    escrow = EscrowTransaction(order_id=s.order.id, provider="paystack", provider_ref=uuid.uuid4().hex,
                               amount_kobo=1_080_000, status=EscrowStatus.HELD)
    dispute = Dispute(order_id=s.order.id, raised_by=s.order.customer_id, reason="r",
                      description="d" * 10, status="open")
    db.add_all([escrow, dispute, OrderEvent(order_id=s.order.id, to_state="PAID", actor_role="system")])
    await db.flush()
    return s, escrow, dispute


def _split(vendor: int, refund: int) -> ResolveDisputeRequest:
    return ResolveDisputeRequest(resolution="split", notes="n", vendor_amount_kobo=vendor,
                                 refund_amount_kobo=refund)


async def _resolve(db, s, dispute, data):  # type: ignore[no-untyped-def]
    return await DisputeService(db).resolve_dispute(str(dispute.id), str(s.admin.id), data)


def test_split_is_capped_recorded_and_deducted_everywhere(provider) -> None:  # type: ignore[no-untyped-def]
    async def body(db):  # type: ignore[no-untyped-def]
        analytics = AnalyticsService(db)
        before = await analytics.get_overview()
        s, escrow, dispute = await _disputed(db)

        with pytest.raises(ValidationException):  # one kobo into the delivery fee
            await _resolve(db, s, dispute, _split(600_000, 400_001))
        assert provider.refunds == [] and s.order.status == "DISPUTED"

        await _resolve(db, s, dispute, _split(600_000, 300_000))
        assert provider.refunds == [300_000]
        assert (escrow.status, escrow.refunded_amount_kobo, s.order.status) == ("RELEASED", 300_000, "COMPLETED")

        # Kept: 1,080,000 - 300,000 - 600,000 (vendor) - 80,000 (rider, legacy full fee).
        after = await analytics.get_overview()
        assert after["released_revenue_today_kobo"] - before["released_revenue_today_kobo"] == 100_000
        assert after["revenue_today_kobo"] == after["released_revenue_today_kobo"]
        detail = await FinanceService(db).person(
            "customer", str(s.order.customer_id),
            datetime(2026, 1, 1, tzinfo=UTC), datetime(2028, 1, 1, tzinfo=UTC))
        assert detail["released_kobo"] == 780_000
        drill = await DrilldownService(db).revenue(datetime.now(LAGOS).date())
        row = next(r for r in drill.rows if r.order_id == str(s.order.id))
        assert row.revenue_kobo == 100_000 and drill.released_kobo == drill.released_revenue_kobo
        assert (await analytics.get_vendor_analytics(str(s.vendor.id)))["total_revenue_kobo"] == 600_000

        with pytest.raises(AppError) as again:
            await _resolve(db, s, dispute, _split(1, 1))
        assert again.value.code == "ALREADY_RESOLVED" and provider.refunds == [300_000]

    run(body)


def test_dispute_cannot_pay_out_money_that_is_no_longer_held(provider) -> None:  # type: ignore[no-untyped-def]
    async def body(db):  # type: ignore[no-untyped-def]
        s, escrow, dispute = await _disputed(db)
        escrow.status = EscrowStatus.RELEASED
        await db.flush()
        for data in (_split(1, 1), ResolveDisputeRequest(resolution="refund_to_customer", notes="n")):
            with pytest.raises(AppError) as err:
                await _resolve(db, s, dispute, data)
            assert err.value.code == "ESCROW_NOT_HELD"
        assert provider.refunds == []

    run(body)


def test_full_refund_to_customer_is_unchanged(provider) -> None:  # type: ignore[no-untyped-def]
    async def body(db):  # type: ignore[no-untyped-def]
        s, escrow, dispute = await _disputed(db)
        await _resolve(db, s, dispute, ResolveDisputeRequest(resolution="refund_to_customer", notes="n"))
        assert provider.refunds == [1_080_000]
        assert (escrow.status, escrow.refunded_amount_kobo) == ("REFUNDED", 1_080_000)
        assert s.order.status == "REFUND_INITIATED"

    run(body)


def test_partial_refund_is_not_recorded_as_a_full_one(provider) -> None:  # type: ignore[no-untyped-def]
    async def body(db):  # type: ignore[no-untyped-def]
        s, escrow, _ = await _disputed(db)
        s.order.status = "CANCELLED"
        await db.flush()
        await PaymentService(db).process_refund(str(s.order.id), 500_000, str(s.admin.id), "partial")
        assert (escrow.status, escrow.refunded_amount_kobo) == ("PARTIALLY_REFUNDED", 500_000)
        with pytest.raises(AppError):
            await PaymentService(db).process_refund(str(s.order.id), 1, str(s.admin.id), "again")
        assert provider.refunds == [500_000]
        assert await PaymentService(db).refunded_kobo(s.order.id) == 500_000
        # Refunds made before the amount had its own column.
        escrow.refunded_amount_kobo = None
        await db.flush()
        assert await PaymentService(db).refunded_kobo(s.order.id) == 500_000

    run(body)


def test_redelivered_payment_webhook_after_release_refunds_nothing(provider) -> None:  # type: ignore[no-untyped-def]
    async def body(db):  # type: ignore[no-untyped-def]
        s, escrow, _ = await _disputed(db)
        s.order.status = "COMPLETED"
        escrow.status = EscrowStatus.RELEASED
        await db.flush()
        await PaymentService(db).handle_charge_success(escrow.provider_ref, {"amount": 1_080_000})
        assert escrow.status == EscrowStatus.RELEASED

    run(body)


# ── Status override ───────────────────────────────────────────────────────────

def test_override_cannot_record_or_undo_money() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _seed(db)
        svc = AdminService(db)
        refused = ("PAID", "PAYMENT_RELEASE_PENDING", "PAYMENT_RELEASED", "COMPLETED",
                   "DISPUTE_RESOLVED", "REFUND_INITIATED")
        for target in refused:
            with pytest.raises(AppError) as err:
                await svc.override_order_status(str(s.order.id), target, "r", str(s.admin.id))
            assert err.value.code == "OVERRIDE_MOVES_MONEY"
        with pytest.raises(ValidationException):
            await svc.override_order_status(str(s.order.id), "REFUNDED", "r", str(s.admin.id))
        s.order.status = "COMPLETED"
        await db.flush()
        with pytest.raises(AppError):
            await svc.override_order_status(str(s.order.id), "DELIVERED", "r", str(s.admin.id))
        assert s.order.status == "COMPLETED"

    run(body)


# ── Catalog ───────────────────────────────────────────────────────────────────

def test_discount_is_checked_per_size_when_sizes_have_their_own_prices() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _seed(db)
        product = Product(
            vendor_id=s.vendor.id, name="P", price_kobo=1_000, vendor_price_kobo=1_000,
            size_prices={"S": {"vendor": 1_000, "shown": 1_000, "price": 1_000},
                         "L": {"vendor": 2_000, "shown": 2_000, "price": 2_000}},
        )
        db.add(product)
        await db.flush()
        svc = AdminService(db)
        # 300 off the base price of 1,000 would be below the vendor's 1,000; off each size's own
        # shown price (1,500 and 2,500) it is not.
        done = await svc.approve_product(str(product.id), 1_000, "FIXED", 300,
                                         option_prices={"S": 1_500, "L": 2_500})
        assert done.price_kobo == 1_200 and done.size_prices["L"]["price"] == 2_200
        with pytest.raises(ValidationException):
            await svc.approve_product(str(product.id), 1_000, "FIXED", 600,
                                      option_prices={"S": 1_500, "L": 2_500})

    run(body)


def test_fractional_percent_discount_is_rejected_not_truncated() -> None:
    with pytest.raises(ValueError):
        ApproveProductRequest(price_kobo=100, discount_type="PERCENT", discount_value=7.5)


def test_category_description_and_icon_can_be_cleared() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        uid = uuid.uuid4().hex[:8]
        cat = Category(name=f"C{uid}", slug=f"c-{uid}", description="d", icon="i")
        db.add(cat)
        await db.flush()
        svc = CategoryService(db)
        await svc.update(str(cat.id), CategoryUpdate(sort_order=1))
        assert (cat.description, cat.icon) == ("d", "i")
        await svc.update(str(cat.id), CategoryUpdate(description=None, icon=None))
        assert (cat.description, cat.icon) == (None, None)

    run(body)
