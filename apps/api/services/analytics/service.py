"""Analytics and platform config service."""
from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import case, func, literal_column, select
from sqlalchemy.ext.asyncio import AsyncSession

from services.analytics.models import DEFAULT_PLATFORM_CONFIG, AuditLog, PlatformConfig
from services.dispatch.models import Rider
from services.dispute.models import Dispute
from services.orders.models import Order
from services.orders.state_machine import OrderStatus
from services.payment.models import EscrowStatus, EscrowTransaction

_TERMINAL_STATES = {
    OrderStatus.COMPLETED,
    OrderStatus.REFUND_INITIATED,
    OrderStatus.FAILED_DELIVERY,
    OrderStatus.CANCELLED,
    OrderStatus.VENDOR_REJECTED,
}


def _split_sums() -> tuple:
    """(markup gain on vendor-priced orders, gross total of older orders) as SUM columns. Older
    orders have no vendor-price snapshot and earn the commission rate instead of a markup."""
    return (
        func.coalesce(func.sum(case(
            (Order.vendor_total_kobo.is_not(None), Order.total_kobo - Order.vendor_total_kobo), else_=0
        )), 0),
        func.coalesce(func.sum(case((Order.vendor_total_kobo.is_(None), Order.total_kobo), else_=0)), 0),
        # AVDAN's cut of the delivery fee (the part not paid to the rider).
        func.coalesce(func.sum(case(
            (Order.rider_fee_kobo.is_not(None), Order.delivery_fee_kobo - Order.rider_fee_kobo), else_=0
        )), 0),
    )


class AnalyticsService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ── Admin analytics ───────────────────────────────────────────────────────

    async def get_overview(self) -> dict:
        today_start = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)

        lagos_midnight = datetime.now(ZoneInfo("Africa/Lagos")).replace(
            hour=0, minute=0, second=0, microsecond=0, tzinfo=None
        )

        active_orders = (await self.db.execute(
            select(func.count()).select_from(Order).where(
                Order.status.not_in(list(_TERMINAL_STATES))
            )
        )).scalar_one()

        riders_online = (await self.db.execute(
            select(func.count()).select_from(Rider).where(Rider.online.is_(True))
        )).scalar_one()

        config = await self.get_config()
        commission_rate = config["commission_rate_percent"] / 100

        # `EscrowTransaction.amount_kobo` is the full customer charge (order.total_kobo +
        # delivery_fee_kobo) — most of that is NOT platform revenue: the vendor's payout (order
        # total minus commission) and the rider's delivery fee are both paid out separately. The
        # platform's actual revenue is only its commission cut. Summing amount_kobo directly (the
        # old code here) overstated "revenue" by the vendor payout + rider fee on every released
        # order. Fixed the same way as `get_vendor_analytics`: sum `Order.total_kobo` for released
        # orders, then apply commission once.
        # Orders priced with a vendor price: the platform's revenue is the markup (customer total
        # minus the vendor's total). Older orders: commission rate on the total.
        markup_today, legacy_gross_today, delivery_cut_today = (await self.db.execute(
            select(*_split_sums())
            .select_from(Order)
            .join(EscrowTransaction, EscrowTransaction.order_id == Order.id)
            .where(
                EscrowTransaction.status == EscrowStatus.RELEASED,
                # Released today by Lagos time: the same day the Revenue drill-down lists.
                func.timezone("Africa/Lagos", EscrowTransaction.updated_at) >= lagos_midnight,
            )
        )).one()
        revenue_today = int(markup_today) + int(int(legacy_gross_today) * commission_rate) + int(delivery_cut_today)

        gmv_today = int((await self.db.execute(
            select(func.coalesce(func.sum(Order.total_kobo), 0)).where(
                Order.created_at >= today_start
            )
        )).scalar_one())

        gmv_total = int((await self.db.execute(
            select(func.coalesce(func.sum(Order.total_kobo), 0)).where(
                Order.status.notin_(["PENDING", "CANCELLED", "VENDOR_REJECTED"])
            )
        )).scalar_one())

        orders_today = (await self.db.execute(
            select(func.count()).select_from(Order).where(Order.created_at >= today_start)
        )).scalar_one()

        pending_disputes = (await self.db.execute(
            select(func.count()).select_from(Dispute).where(
                Dispute.status.in_(["open", "under_review"])
            )
        )).scalar_one()

        return {
            "active_orders": active_orders,
            "riders_online": riders_online,
            "revenue_today_kobo": revenue_today,
            "gmv_today_kobo": gmv_today,
            "gmv_total_kobo": gmv_total,
            "orders_today": orders_today,
            "pending_disputes": pending_disputes,
        }

    async def get_order_volume(self, period: str = "day", range_: str | None = None) -> dict:
        """Orders per time bucket. `range_` (24h / 7d / 30d) picks the window, returns every bucket in
        it (empty ones as zero) and wins over `period`, which only picks the bucket size over a
        fixed longer window. `volume_kobo` leaves out unpaid, cancelled and rejected orders."""
        from services.admin.drilldown import NO_VALUE_STATUSES

        now = datetime.now(UTC)
        buckets: list[datetime] = []
        if range_:
            trunc, step, count = {
                "24h": ("hour", timedelta(hours=1), 24),
                "7d": ("day", timedelta(days=1), 7),
                "30d": ("day", timedelta(days=1), 30),
            }[range_]
            last = now.replace(minute=0, second=0, microsecond=0)
            if trunc == "day":
                last = last.replace(hour=0)
            buckets = [last - step * n for n in range(count - 1, -1, -1)]
            since = buckets[0]
        else:
            trunc = period if period in ("day", "week", "month") else "day"
            if trunc == "week":
                since = now - timedelta(weeks=12)
            elif trunc == "month":
                since = now - timedelta(days=365)
            else:
                since = now - timedelta(days=30)

        # Literals (from the fixed set above), so SELECT and GROUP BY are the same expression.
        period_expr = func.date_trunc(
            literal_column(f"'{trunc}'"), func.timezone(literal_column("'UTC'"), Order.created_at)
        )
        result = await self.db.execute(
            select(
                period_expr.label("period"),
                func.count().label("order_count"),
                func.coalesce(
                    func.sum(case((Order.status.not_in(NO_VALUE_STATUSES), Order.total_kobo), else_=0)), 0
                ).label("volume_kobo"),
            )
            .where(Order.created_at >= since)
            .group_by(period_expr)
            .order_by(period_expr)
        )
        found = {row.period.replace(tzinfo=UTC): row for row in result.all()}
        data = [
            {
                "period": bucket.isoformat(),
                "order_count": found[bucket].order_count if bucket in found else 0,
                "volume_kobo": int(found[bucket].volume_kobo) if bucket in found else 0,
            }
            for bucket in (buckets or sorted(found))
        ]
        return {"period_type": trunc, "data": data}

    async def get_vendor_analytics(self, vendor_id: str) -> dict:
        v_uuid = uuid.UUID(vendor_id)

        total = (await self.db.execute(
            select(func.count()).select_from(Order).where(Order.vendor_id == v_uuid)
        )).scalar_one()

        active = (await self.db.execute(
            select(func.count()).select_from(Order).where(
                Order.vendor_id == v_uuid,
                Order.status.not_in(list(_TERMINAL_STATES)),
            )
        )).scalar_one()

        completed = (await self.db.execute(
            select(func.count()).select_from(Order).where(
                Order.vendor_id == v_uuid, Order.status == OrderStatus.COMPLETED
            )
        )).scalar_one()

        rejected = (await self.db.execute(
            select(func.count()).select_from(Order).where(
                Order.vendor_id == v_uuid, Order.status == OrderStatus.VENDOR_REJECTED
            )
        )).scalar_one()

        config = await self.get_config()
        commission_rate = config["commission_rate_percent"] / 100

        # `EscrowTransaction.amount_kobo` is the full customer charge (order.total_kobo +
        # delivery_fee_kobo) — the delivery-fee portion is the rider's (credited to the rider's
        # wallet separately, see services/wallet/service.py's credit_rider_for_order) and commission is
        # the platform's, so summing amount_kobo directly overstates vendor revenue by both. The
        # vendor's actual take per order is `order.total_kobo - commission` (release_escrow's own
        # formula) — sum `Order.total_kobo` for matching orders, then apply commission once here.
        vendor_priced, legacy_gross = (await self.db.execute(
            select(
                func.coalesce(func.sum(Order.vendor_total_kobo), 0),
                func.coalesce(func.sum(case((Order.vendor_total_kobo.is_(None), Order.total_kobo), else_=0)), 0),
            )
            .select_from(Order)
            .join(EscrowTransaction, EscrowTransaction.order_id == Order.id)
            .where(
                Order.vendor_id == v_uuid,
                EscrowTransaction.status == EscrowStatus.RELEASED,
            )
        )).one()
        revenue = int(vendor_priced) + int(legacy_gross) - int(int(legacy_gross) * commission_rate)

        # Escrow goes HELD the instant payment is confirmed — before the vendor has even
        # accepted. Counting it as "pending" from that moment shows the vendor money that can
        # still vanish (a still-possible VENDOR_REJECTED auto-refunds the customer), so this
        # only counts orders the vendor has actually committed to fulfil.
        pending_priced, pending_legacy = (await self.db.execute(
            select(
                func.coalesce(func.sum(Order.vendor_total_kobo), 0),
                func.coalesce(func.sum(case((Order.vendor_total_kobo.is_(None), Order.total_kobo), else_=0)), 0),
            )
            .select_from(Order)
            .join(EscrowTransaction, EscrowTransaction.order_id == Order.id)
            .where(
                Order.vendor_id == v_uuid,
                EscrowTransaction.status == EscrowStatus.HELD,
                Order.status != OrderStatus.PAID,
            )
        )).one()
        pending_release = int(pending_priced) + int(pending_legacy) - int(int(pending_legacy) * commission_rate)

        return {
            "vendor_id": vendor_id,
            "total_orders": total,
            "active_orders": active,
            "completed_orders": completed,
            "total_revenue_kobo": revenue,
            "pending_release_kobo": pending_release,
            "commission_rate": commission_rate,
            "rejection_count": rejected,
            "rejection_rate_pct": round(rejected / total * 100, 2) if total > 0 else 0.0,
        }

    # ── Platform config ───────────────────────────────────────────────────────

    async def get_config(self) -> dict:
        result = await self.db.execute(
            select(PlatformConfig).where(PlatformConfig.key == "global")
        )
        row = result.scalar_one_or_none()
        if not row:
            return DEFAULT_PLATFORM_CONFIG.copy()
        # Merge over the defaults rather than trusting the stored row alone — a row saved before
        # a new config field existed would otherwise KeyError every reader of that field instead
        # of quietly falling back to its default.
        return {**DEFAULT_PLATFORM_CONFIG, **dict(row.value)}

    async def update_config(self, updates: dict, admin_id: str) -> dict:
        old_config = await self.get_config()
        if "delivery_promo" in updates:
            from core.exceptions import ValidationException

            promo = updates["delivery_promo"] or {}
            try:
                percent = float(promo.get("percent", 0))
            except (TypeError, ValueError) as exc:
                raise ValidationException("Promo percent must be a number") from exc
            if not 0 <= percent <= 100:
                raise ValidationException("Promo percent must be between 0 and 100")
            ends_at = promo.get("ends_at")
            if ends_at:
                from datetime import datetime

                try:
                    datetime.fromisoformat(str(ends_at).replace("Z", "+00:00"))
                except ValueError as exc:
                    raise ValidationException("Promo end date is not valid") from exc
            updates = {**updates, "delivery_promo": {
                "enabled": bool(promo.get("enabled")), "percent": percent,
                "label": str(promo.get("label") or "Delivery discount")[:60], "ends_at": ends_at or None,
            }}
        new_config = {**old_config, **updates}

        result = await self.db.execute(
            select(PlatformConfig).where(PlatformConfig.key == "global")
        )
        row = result.scalar_one_or_none()
        if row:
            row.value = new_config
        else:
            self.db.add(PlatformConfig(key="global", value=new_config))

        self.db.add(
            AuditLog(
                actor_id=uuid.UUID(admin_id),
                action="config.update",
                target_type="platform_config",
                target_id="global",
                before=old_config,
                after=new_config,
            )
        )
        await self.db.flush()
        return new_config

    async def list_audit_log(self, page: int = 1, page_size: int = 20) -> tuple[list[AuditLog], int]:
        total = (await self.db.execute(
            select(func.count()).select_from(AuditLog)
        )).scalar_one()
        offset = (page - 1) * page_size
        result = await self.db.execute(
            select(AuditLog).order_by(AuditLog.created_at.desc()).offset(offset).limit(page_size)
        )
        return list(result.scalars().all()), total
