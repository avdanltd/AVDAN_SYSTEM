"""Dispatch service — rider assignment, availability, GPS tracking."""
from __future__ import annotations

import json
import logging
import math
import uuid
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import redis.asyncio as aioredis
from sqlalchemy import Select, func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import in_thread_after_commit
from core.exceptions import AppError, NotFoundException, ValidationException
from services.dispatch.models import Rider, RiderLocation
from services.orders.models import Order
from services.orders.service import OrderService
from services.orders.state_machine import OrderStatus

if TYPE_CHECKING:
    from services.qa.models import AgentHub

logger = logging.getLogger(__name__)

# Redis TTL for live rider location (seconds)
_LOCATION_TTL = 60
_MAX_CODE_ATTEMPTS = 5


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in kilometres."""
    R = 6371.0  # noqa: N806 — standard symbol for Earth's radius
    lat1, lon1, lat2, lon2 = map(math.radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return R * 2 * math.asin(math.sqrt(a))


def calculate_eta_seconds(
    rider_lat: float, rider_lng: float, dest_lat: float, dest_lng: float,
    *, speed_kmh: float = 30.0, road_factor: float = 1.0,
) -> int:
    """Straight-line distance, scaled to road distance by `road_factor`, over an average speed."""
    distance_km = _haversine_km(rider_lat, rider_lng, dest_lat, dest_lng) * road_factor
    return int((distance_km / speed_kmh) * 3600)


# Order states in which the rider is on the move and their position is shared. Once an order is
# delivered (or otherwise leaves this set) the rider's location stops being published or sent.
TRACKED_STATUSES = [
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.PICKED_UP,
    OrderStatus.IN_TRANSIT_TO_HUB,
    OrderStatus.ARRIVED_AT_HUB,
    OrderStatus.AT_HUB,
    OrderStatus.QA_PASSED,
    OrderStatus.OUT_FOR_DELIVERY,
]

# Where the rider is heading in each state. States not listed (waiting at the hub for QA, etc.)
# have no ETA — the rider isn't travelling.
_ROUTE_STAGE = {
    OrderStatus.READY_FOR_PICKUP: "to_vendor",
    OrderStatus.PICKED_UP: "to_hub",
    OrderStatus.IN_TRANSIT_TO_HUB: "to_hub",
    OrderStatus.OUT_FOR_DELIVERY: "to_customer",
}


async def load_eta_context(db: AsyncSession, order: Order) -> dict:
    """Everything needed to turn a rider position into an ETA for this order, loaded once so a
    stream of location pushes doesn't re-query the database each time. Refresh when status changes."""
    from services.analytics.service import AnalyticsService
    from services.qa.models import AgentHub
    from services.vendor.models import Vendor

    config = await AnalyticsService(db).get_config()
    vendor = (await db.execute(select(Vendor).where(Vendor.id == order.vendor_id))).scalar_one_or_none()
    hub = None
    if order.hub_id:
        hub = (await db.execute(select(AgentHub).where(AgentHub.id == order.hub_id))).scalar_one_or_none()
    addr = order.delivery_address or {}

    def point(lat: object, lng: object) -> tuple[float, float] | None:
        return (float(lat), float(lng)) if lat is not None and lng is not None else None  # type: ignore[arg-type]

    return {
        "status": order.status,
        "speed_kmh": float(config.get("eta_avg_speed_kmh", 25)),
        "road_factor": float(config.get("delivery_fee_structure", {}).get("road_factor", 1.0)),
        "destinations": {
            "to_vendor": point(vendor.lat, vendor.lng) if vendor else None,
            "to_hub": point(hub.lat, hub.lng) if hub else None,
            "to_customer": point(addr.get("lat"), addr.get("lng")),
        },
    }


def eta_for(ctx: dict, lat: float, lng: float) -> tuple[str, int | None]:
    """(stage, eta_seconds) for a rider at (lat, lng). stage is "to_vendor" | "to_hub" |
    "to_customer", or "at_hub" when the rider isn't travelling; eta is None when unknown."""
    stage = _ROUTE_STAGE.get(ctx["status"], "at_hub")
    dest = ctx["destinations"].get(stage)
    if dest is None:
        return stage, None
    return stage, calculate_eta_seconds(
        lat, lng, dest[0], dest[1], speed_kmh=ctx["speed_kmh"], road_factor=ctx["road_factor"]
    )


async def pick_hub(db: AsyncSession, vendor: object | None) -> AgentHub | None:
    """Picks the active hub nearest to the vendor, preferring hubs under capacity. Falls
    back to the vendor's zone, then to the least-loaded active hub, when coordinates are
    unavailable. Returns None only when there are no active hubs at all — in that case the
    order keeps hub_id unset and a hub agent can still self-claim it once it arrives, same
    as before this existed."""
    from services.qa.models import AgentHub
    from services.vendor.models import Vendor

    v: Vendor | None = vendor  # type: ignore[assignment]

    hubs_result = await db.execute(select(AgentHub).where(AgentHub.active.is_(True)))
    hubs = list(hubs_result.scalars().all())
    if not hubs:
        return None

    # Current load = orders already routed to this hub that haven't left it yet.
    load_result = await db.execute(
        select(Order.hub_id, func.count())
        .where(
            Order.hub_id.isnot(None),
            Order.status.in_([
                OrderStatus.IN_TRANSIT_TO_HUB,
                OrderStatus.ARRIVED_AT_HUB,
                OrderStatus.AT_HUB,
                OrderStatus.QA_IN_PROGRESS,
                OrderStatus.QA_FAILED,
                OrderStatus.VENDOR_REMEDIATION,
            ]),
        )
        .group_by(Order.hub_id)
    )
    load_by_hub = dict(load_result.all())

    under_capacity = [h for h in hubs if load_by_hub.get(h.id, 0) < h.capacity]
    pool = under_capacity or hubs  # every hub is at capacity — pick the least-loaded anyway

    if v and v.lat is not None and v.lng is not None:
        with_coords = [h for h in pool if h.lat is not None and h.lng is not None]
        if with_coords:
            return min(
                with_coords,
                key=lambda h: _haversine_km(
                    float(v.lat), float(v.lng), float(h.lat), float(h.lng)  # type: ignore[arg-type]
                ),
            )

    if v and v.zone_id:
        in_zone = [h for h in pool if h.zone_id == v.zone_id]
        if in_zone:
            return min(in_zone, key=lambda h: load_by_hub.get(h.id, 0))

    return min(pool, key=lambda h: load_by_hub.get(h.id, 0))


class DispatchService:
    def __init__(self, db: AsyncSession, redis: aioredis.Redis) -> None:  # type: ignore[type-arg]
        self.db = db
        self.redis = redis

    # ── Rider-facing ──────────────────────────────────────────────────────────

    async def get_or_create_rider(self, user_id: str) -> Rider:
        result = await self.db.execute(
            select(Rider).where(Rider.user_id == uuid.UUID(user_id))
        )
        rider = result.scalar_one_or_none()
        if not rider:
            # Being a rider is the account's role; nothing else records it (the old check for a
            # `rider_profiles` row could never pass, because no code ever creates one, so every
            # admin-created rider got "Rider profile not found" on first load).
            from services.auth.models import User
            role = (await self.db.execute(
                select(User.role).where(User.id == uuid.UUID(user_id))
            )).scalar_one_or_none()
            if role != "rider":
                raise NotFoundException("Rider profile not found")
            # The rider app's first screen makes several calls at once, and each may reach here:
            # whichever loses the insert reads the winner's row (ON CONFLICT waits for its commit).
            await self.db.execute(
                insert(Rider).values(user_id=uuid.UUID(user_id))
                .on_conflict_do_nothing(index_elements=["user_id"])
            )
            rider = (await self.db.execute(
                select(Rider).where(Rider.user_id == uuid.UUID(user_id))
            )).scalar_one()
        return rider

    async def set_availability(self, user_id: str, online: bool) -> Rider:
        rider = await self.get_or_create_rider(user_id)
        rider.online = online
        if not online:
            await self.redis.delete(f"rider:location:{rider.id}")
        return rider

    async def update_location(self, user_id: str, lat: float, lng: float) -> Rider:
        rider = await self.get_or_create_rider(user_id)

        # Write live state to Redis with TTL
        location_data = json.dumps(
            {"lat": lat, "lng": lng, "updated_at": datetime.now(UTC).isoformat()}
        )
        await self.redis.setex(f"rider:location:{rider.id}", _LOCATION_TTL, location_data)

        # Update rider's last known position
        rider.lat = lat  # type: ignore[assignment]
        rider.lng = lng  # type: ignore[assignment]

        await self.db.flush()
        await self._record_location(rider.id, lat, lng)

        # Publish to any order channels this rider is active on
        await self._publish_rider_location(rider, lat, lng)

        return rider

    # ── Admin/Dispatch-facing ─────────────────────────────────────────────────

    async def assign_rider(
        self, order_id: str, rider_id: str | None = None, reassign: bool = False
    ) -> Rider:
        from services.auth.models import User

        # Locked, so two admins assigning at once can't silently overwrite each other.
        order = (await self.db.execute(
            select(Order).where(Order.id == uuid.UUID(order_id)).with_for_update()
        )).scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        if order.status != OrderStatus.READY_FOR_PICKUP:
            raise AppError(400, "INVALID_STATE", "Order must be READY_FOR_PICKUP to assign a rider")

        previous_id = order.rider_id
        if previous_id and not reassign:
            current = await self.db.get(Rider, previous_id)
            if current and rider_id and current.id == uuid.UUID(rider_id):
                return current  # a repeated request: already done, don't notify again
            raise AppError(
                409, "RIDER_ALREADY_ASSIGNED",
                "Someone has already assigned a rider to this order, so nothing was changed.",
            )

        from services.vendor.models import Vendor
        vendor_result = await self.db.execute(select(Vendor).where(Vendor.id == order.vendor_id))
        vendor = vendor_result.scalar_one_or_none()

        if rider_id:
            # Admin specified a rider explicitly — no online check required: this is how an
            # order is handed to someone reached by phone, or when nobody shows as online.
            result = await self.db.execute(select(Rider).where(Rider.id == uuid.UUID(rider_id)))
            nearest = result.scalar_one_or_none()
            if not nearest:
                raise NotFoundException("Rider not found")
            account = await self.db.get(User, nearest.user_id)
            if not account or account.status != "active":
                raise AppError(400, "RIDER_NOT_ELIGIBLE", "This rider's account is not active.")
        else:
            zone_id = vendor.zone_id if vendor else None

            # Find online riders in zone
            query = self._online_active_riders()
            if zone_id:
                query = query.where(Rider.zone_id == zone_id)
            if previous_id:
                query = query.where(Rider.id != previous_id)

            result = await self.db.execute(query)
            candidates = list(result.scalars().all())

            if not candidates:
                raise AppError(404, "NO_RIDERS_AVAILABLE", "No online riders available in this zone")

            nearest = self._nearest_by_distance(candidates, vendor)

        # Assign the rider and STOP. Assignment is not a state transition: the order stays
        # READY_FOR_PICKUP until the rider physically collects it and taps Confirm Pickup
        # (READY_FOR_PICKUP → PICKED_UP, actor_role="rider" — see state_machine.py:54).
        # Previously this auto-transitioned to PICKED_UP on behalf of the rider, which
        # fabricated a pickup that had not happened and made the rider's own Confirm Pickup
        # action unreachable. get_db() commits, so the rider_id write persists on its own.
        order.rider_id = nearest.id

        # Pick the hub for this order at the same moment, rather than leaving it for whichever
        # hub agent happens to claim it first once the rider is already en route. Only set if
        # not already assigned — an admin re-assigning the rider on an order that already has a
        # hub (e.g. after a rejected/failed match) shouldn't silently move the hub underneath it.
        if not order.hub_id:
            # Route through the hub the delivery fee was quoted against, so what the customer
            # paid for (and what the rider is credited) matches the route actually driven.
            hub = await self._quoted_hub(order) or await self.pick_hub(vendor)
            if hub:
                order.hub_id = hub.id

        await self.db.flush()

        # Push a notification to the rider — see notify_rider_assigned's docstring for why this
        # can't reuse send_order_notification's state-transition trigger map.
        try:
            from workers.tasks.notifications import notify_rider_assigned, notify_user_notice

            rider_user_id = str(nearest.user_id)
            in_thread_after_commit(self.db, lambda: notify_rider_assigned.apply_async(
                args=[order_id, rider_user_id], countdown=2,
            ))
            previous = await self.db.get(Rider, previous_id) if previous_id and previous_id != nearest.id else None
            if previous:
                previous_user_id = str(previous.user_id)
                in_thread_after_commit(self.db, lambda: notify_user_notice.apply_async(
                    args=[previous_user_id, "Delivery reassigned",
                          "A delivery you were assigned has been given to another rider. Do not collect it."],
                    countdown=2,
                ))
        except Exception:
            pass  # notification failure must never break the assignment

        return nearest

    def _nearest_by_distance(self, candidates: list[Rider], vendor: object | None) -> Rider:
        """Ranks online riders by great-circle distance to the vendor. Falls back to the first
        candidate (existing zone-only behaviour) when either side is missing coordinates."""
        from services.vendor.models import Vendor
        v: Vendor | None = vendor  # type: ignore[assignment]
        if not v or v.lat is None or v.lng is None:
            return candidates[0]

        with_coords = [r for r in candidates if r.lat is not None and r.lng is not None]
        if not with_coords:
            return candidates[0]

        return min(
            with_coords,
            key=lambda r: _haversine_km(float(v.lat), float(v.lng), float(r.lat), float(r.lng)),  # type: ignore[arg-type]
        )

    async def _quoted_hub(self, order: Order) -> AgentHub | None:
        from services.qa.models import AgentHub

        hub_id = (order.delivery_quote or {}).get("hub_id")
        if not hub_id:
            return None
        return (await self.db.execute(
            select(AgentHub).where(AgentHub.id == uuid.UUID(hub_id), AgentHub.active.is_(True))
        )).scalar_one_or_none()

    async def pick_hub(self, vendor: object | None) -> AgentHub | None:
        return await pick_hub(self.db, vendor)

    async def get_rider_orders(self, user_id: str) -> list[Order]:
        from sqlalchemy.orm import selectinload
        rider = await self.get_or_create_rider(user_id)
        result = await self.db.execute(
            select(Order)
            .where(
                Order.rider_id == rider.id,
                Order.status.in_([
                    # READY_FOR_PICKUP, ARRIVED_AT_HUB and QA_PASSED must be included: they are
                    # the states where the rider is the actor for the next transition
                    # (READY_FOR_PICKUP → PICKED_UP, IN_TRANSIT_TO_HUB → ARRIVED_AT_HUB,
                    # QA_PASSED → OUT_FOR_DELIVERY). Omitting them made an assigned order
                    # invisible to the rider who alone could advance it — a deadlock.
                    OrderStatus.READY_FOR_PICKUP,
                    OrderStatus.PICKED_UP,
                    OrderStatus.IN_TRANSIT_TO_HUB,
                    OrderStatus.ARRIVED_AT_HUB,
                    OrderStatus.AT_HUB,
                    # Inspection states: nothing for the rider to do, but the job is still theirs
                    # and comes back to them for delivery once QA passes.
                    OrderStatus.QA_IN_PROGRESS,
                    OrderStatus.QA_FAILED,
                    OrderStatus.VENDOR_REMEDIATION,
                    OrderStatus.QA_PASSED,
                    OrderStatus.OUT_FOR_DELIVERY,
                    OrderStatus.RESCHEDULED,
                ]),
            )
            .options(selectinload(Order.items))
        )
        return list(result.scalars().all())

    async def get_rider_order_history(
        self, user_id: str, limit: int = 50, offset: int = 0
    ) -> list[Order]:
        """Terminal-state orders this rider handled. Separate from the active list so a
        completed delivery leaves the working queue without vanishing from the app entirely."""
        from sqlalchemy.orm import selectinload
        rider = await self.get_or_create_rider(user_id)
        result = await self.db.execute(
            select(Order)
            .where(
                Order.rider_id == rider.id,
                Order.status.in_([
                    OrderStatus.DELIVERED,
                    OrderStatus.FAILED_DELIVERY,
                    OrderStatus.PAYMENT_RELEASE_PENDING,
                    OrderStatus.PAYMENT_RELEASED,
                    OrderStatus.COMPLETED,
                    OrderStatus.DISPUTED,
                    OrderStatus.DISPUTE_RESOLVED,
                    OrderStatus.CANCELLED,
                ]),
            )
            .options(selectinload(Order.items))
            .order_by(Order.updated_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars().all())

    async def get_rider_order(self, user_id: str, order_id: str) -> Order:
        """A single order scoped to this rider, in ANY status. The app's order-detail screen
        used to filter the active list client-side, so a just-delivered order rendered
        'Order not found' the instant it left that list."""
        from sqlalchemy.orm import selectinload
        rider = await self.get_or_create_rider(user_id)
        result = await self.db.execute(
            select(Order)
            .where(Order.id == uuid.UUID(order_id), Order.rider_id == rider.id)
            .options(selectinload(Order.items))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found or not assigned to this rider")
        return order

    async def rider_transition(
        self, user_id: str, order_id: str, to_state: str, delivery_code: str | None = None,
        metadata: dict | None = None,
    ) -> Order:
        rider = await self.get_or_create_rider(user_id)
        result = await self.db.execute(
            select(Order).where(
                Order.id == uuid.UUID(order_id),
                Order.rider_id == rider.id,
            )
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found or not assigned to this rider")
        if to_state == OrderStatus.DELIVERED:
            await self._check_delivery_code(order, delivery_code)
        order_svc = OrderService(self.db)
        order = await order_svc.transition(
            order_id=order_id,
            to_state=to_state,
            actor_id=user_id,
            actor_role="rider",
            metadata=metadata or {},
        )

        # Delivery starts the escrow hold. Nothing else in the codebase moved an order out of
        # DELIVERED, so every delivered order used to sit there forever and the vendor was never
        # paid — `workers/tasks/escrow.py` only ever polled for orders ALREADY in
        # PAYMENT_RELEASE_PENDING. Chaining here (same pattern the hub QA flow uses for
        # QA_PASSED -> OUT_FOR_DELIVERY) closes the lifecycle: entering the state stamps
        # `updated_at`, which is the timestamp the 24h release cutoff is measured from.
        if to_state == OrderStatus.DELIVERED:
            # The rider is NOT paid yet: like the vendor, their money is released after the hold
            # (PaymentService.release_escrow), so it is only withdrawable once it has surely
            # settled with us from Paystack.
            order = await order_svc.transition(
                order_id=order_id,
                to_state=OrderStatus.PAYMENT_RELEASE_PENDING,
                actor_id=None,
                actor_role="system",
                metadata={"trigger": "rider_delivered", "rider_id": str(rider.id)},
            )

        return order

    async def _check_delivery_code(self, order: Order, supplied: str | None) -> None:
        """The customer reads their code to the rider at the door; delivery only counts if it
        matches. Orders placed before codes existed have none and are let through. Wrong guesses
        are capped per order so a rider cannot walk the 10,000 possibilities."""
        import hmac

        if not order.delivery_code:
            return
        key = f"delivery_code_attempts:{order.id}"
        # Count the attempt FIRST, atomically, then judge it. Reading the counter, comparing and
        # incrementing afterwards lets many parallel guesses all see "0 attempts so far".
        attempts = int(await self.redis.incr(key))
        if attempts == 1:
            await self.redis.expire(key, 24 * 3600)
        if attempts > _MAX_CODE_ATTEMPTS:
            raise ValidationException(
                "Too many wrong codes. Contact AVDAN support to complete this delivery."
            )
        if not supplied or not hmac.compare_digest(supplied.strip(), order.delivery_code):
            raise ValidationException(
                "Enter the 4-digit delivery code the customer received."
                if not supplied else "That delivery code is not correct."
            )
        await self.redis.delete(key)

    @staticmethod
    def _online_active_riders() -> Select:
        from services.auth.models import User

        return (
            select(Rider)
            .join(User, User.id == Rider.user_id)
            .where(Rider.online.is_(True), User.status == "active")
        )

    async def get_available_riders(self, zone_id: str | None) -> list[Rider]:
        query = self._online_active_riders()
        if zone_id:
            query = query.where(Rider.zone_id == uuid.UUID(zone_id))
        result = await self.db.execute(query)
        return list(result.scalars().all())

    # ── Payout account (mirrors services/vendor/service.py's payout methods exactly —
    # riders had no payout mechanism at all before this) ────────────────────────────

    async def list_banks(self) -> list:
        from services.payment.providers.registry import get_provider
        provider = get_provider("paystack")
        return await provider.get_banks()

    async def verify_payout_account(self, account_number: str, bank_code: str) -> object:
        from services.payment.providers.registry import get_provider
        provider = get_provider("paystack")
        return await provider.resolve_account(account_number, bank_code)

    async def save_payout_account(
        self,
        user_id: str,
        account_number: str,
        bank_code: str,
        bank_name: str,
        account_name: str,
    ) -> Rider:
        from services.payment.providers.registry import get_provider
        rider = await self.get_or_create_rider(user_id)
        provider = get_provider("paystack")
        try:
            verified = await provider.resolve_account(account_number, bank_code)
        except Exception as exc:  # noqa: BLE001
            raise ValidationException("We could not confirm that bank account. Check the number and the bank.") from exc
        account_name = verified.account_name  # the bank's name for the holder, not the client's
        result = await provider.create_transfer_recipient(account_name, account_number, bank_code)
        previous = rider.payout_account_number
        rider.paystack_recipient_code = result.recipient_code
        rider.payout_account_number = account_number
        rider.payout_bank_name = bank_name
        rider.payout_account_name = account_name
        if previous and previous != account_number:
            await self._announce_payout_change(user_id, "rider", rider.id, f"••••{previous[-4:]}", f"••••{account_number[-4:]}")
        return rider

    async def _announce_payout_change(self, user_id: str, kind: str, owner_id: object, before: str | None, after: str) -> None:
        """Tell the owner their payout account was replaced, and leave the entry the withdrawal
        cooling-off period reads. Someone who has hijacked a session can swap the account, so the
        real owner must hear about it, and the money cannot leave for 24 hours."""
        from datetime import UTC, datetime

        from services.analytics.audit import record_audit
        from services.notification.models import Notification

        record_audit(self.db, user_id, "payout.account_change", kind, str(owner_id), {"account": before}, {"account": after})
        self.db.add(Notification(
            user_id=uuid.UUID(user_id), type="payout_account_changed", channel="in_app", sent_at=datetime.now(UTC),
            content={"title": "Payout account changed",
                     "body": "Your payout bank account was changed. If this was not you, change your password and contact AVDAN now. "
                             "For your security, withdrawals are paused for 24 hours after a change."},
        ))
        try:
            from workers.tasks.notifications import notify_user_notice

            notify_user_notice.apply_async(
                args=[user_id, "Your payout account was changed",
                      "Your AVDAN payout bank account was just changed. If this was not you, reset your password and contact AVDAN "
                      "immediately. Withdrawals are paused for 24 hours after a change."],
                countdown=3,
            )
        except Exception:  # noqa: BLE001 - the in-app notice and the cooling-off are already recorded
            pass

    async def get_payout_account(self, user_id: str) -> Rider:
        return await self.get_or_create_rider(user_id)

    # ── Private ───────────────────────────────────────────────────────────────

    async def _get_order(self, order_id: str) -> Order:
        result = await self.db.execute(
            select(Order).where(Order.id == uuid.UUID(order_id))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        return order

    async def _record_location(self, rider_id: uuid.UUID, lat: float, lng: float) -> None:
        """Audit row in rider_locations, which is partitioned by day. The daily cleanup job makes
        the partitions ahead of time; if it hasn't run, make today's here. The history is never
        worth failing the rider's update over."""
        async def insert() -> None:
            async with self.db.begin_nested():
                self.db.add(RiderLocation(rider_id=rider_id, lat=lat, lng=lng))  # type: ignore[arg-type]

        try:
            await insert()
            return
        except DBAPIError as exc:
            if "no partition" not in str(exc.orig):
                logger.warning("Could not record rider location", exc_info=True)
                return
        try:
            # The database's own date, so the bounds are read in the same time zone as now().
            day = (await self.db.execute(text("SELECT CURRENT_DATE"))).scalar_one()
            async with self.db.begin_nested():
                await self.db.execute(text(
                    f"CREATE TABLE IF NOT EXISTS rider_locations_{day:%Y%m%d} PARTITION OF rider_locations "
                    f"FOR VALUES FROM ('{day}') TO ('{day + timedelta(days=1)}')"
                ))
        except DBAPIError:
            logger.warning("Could not create today's rider_locations partition", exc_info=True)
        try:  # even if creating failed: another request may have just made it
            await insert()
        except DBAPIError:
            logger.warning("Could not record rider location", exc_info=True)

    async def _publish_rider_location(
        self, rider: Rider, lat: float, lng: float
    ) -> None:
        """Publish location to all orders this rider is currently serving."""
        result = await self.db.execute(
            select(Order).where(
                Order.rider_id == rider.id,
                Order.status.in_(TRACKED_STATUSES),
            )
        )
        active_orders = result.scalars().all()
        for order in active_orders:
            # "location" matches the WS contract in services/tracking/router.py — the tracking
            # router enriches this with eta_seconds before forwarding to the browser.
            message = json.dumps({
                "type": "location",
                "rider_id": str(rider.id),
                "lat": lat,
                "lng": lng,
                "updated_at": datetime.now(UTC).isoformat(),
            })
            await self.redis.publish(f"order:{order.id}", message)
