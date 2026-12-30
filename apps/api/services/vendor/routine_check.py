"""The vendor's daily routine check: eight things to confirm once a day.

It is due once per Lagos day, until the vendor confirms all of it. "Remind me later" puts it off
for two hours. `routine_check_confirmed_at` is what an admin warning for vendors who skip it for
days will read.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import ValidationException
from services.vendor.models import Vendor

ITEMS = ("prices", "stock", "photos", "pickup", "availability", "orders", "prohibited", "payout")
SNOOZE = timedelta(hours=2)
SLOW_ORDER = timedelta(minutes=15)  # the vendor response window in the Vendor Agreement
_LAGOS = ZoneInfo("Africa/Lagos")


def _lagos_day(moment: datetime):  # type: ignore[no-untyped-def]
    return moment.astimezone(_LAGOS).date()


def is_due(vendor: Vendor, now: datetime) -> bool:
    if vendor.routine_check_confirmed_at and _lagos_day(vendor.routine_check_confirmed_at) == _lagos_day(now):
        return False
    snoozed = vendor.routine_check_snoozed_until
    return not (snoozed and snoozed > now)


async def slow_orders(db: AsyncSession, vendor: Vendor, now: datetime) -> list[dict]:
    """Paid orders the vendor has not answered for over 15 minutes, longest wait first."""
    from services.orders.models import Order
    from services.orders.state_machine import OrderStatus

    rows = (await db.execute(
        select(Order)
        .where(Order.vendor_id == vendor.id, Order.status == OrderStatus.PAID, Order.updated_at < now - SLOW_ORDER)
        .order_by(Order.updated_at)
    )).scalars().all()
    return [
        {
            "id": str(o.id),
            "ref": str(o.id)[:8].upper(),
            "minutes_waiting": int((now - o.updated_at).total_seconds() // 60),
            "total_kobo": o.total_kobo + o.delivery_fee_kobo,
        }
        for o in rows
    ]


async def status(db: AsyncSession, vendor: Vendor) -> dict:
    now = datetime.now(timezone.utc)
    return {
        "due": is_due(vendor, now),
        "confirmed_at": vendor.routine_check_confirmed_at.isoformat() if vendor.routine_check_confirmed_at else None,
        "slow_orders": await slow_orders(db, vendor, now),
    }


def confirm(vendor: Vendor, items: list[str]) -> None:
    if set(items) != set(ITEMS):
        raise ValidationException("Please confirm every item before continuing.")
    vendor.routine_check_confirmed_at = datetime.now(timezone.utc)
    vendor.routine_check_snoozed_until = None


def snooze(vendor: Vendor) -> None:
    vendor.routine_check_snoozed_until = datetime.now(timezone.utc) + SNOOZE
