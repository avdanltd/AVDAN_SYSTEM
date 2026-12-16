"""QA / Agent Hub service."""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.exceptions import AppError, ForbiddenException, NotFoundException, ValidationException
from services.orders.models import Order, OrderEvent
from services.orders.service import OrderService
from services.orders.state_machine import OrderStatus
from services.qa.models import AgentHub, QAInspection
from services.qa.schemas import QAFailRequest


class QAService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def update_my_hub(self, agent_user_id: str, data) -> AgentHub:  # type: ignore[no-untyped-def]
        """A hub agent fills in their own hub's address, description and map position."""
        from core.address import apply_structured_address
        from core.geocoding import geocode_address

        hub = await self.get_hub_for_agent(agent_user_id)
        geocode_query = apply_structured_address(hub, data)
        if geocode_query is None and data.address is not None:
            hub.address = data.address.strip() or None
            geocode_query = hub.address
        if data.description is not None:
            hub.description = data.description.strip() or None
        if data.lat is not None and data.lng is not None:
            hub.lat, hub.lng = data.lat, data.lng
        elif geocode_query:
            # No coordinates sent: place the hub from its address (best effort).
            found = await geocode_address(geocode_query)
            if found:
                hub.lat, hub.lng = found
        await self.db.flush()
        return hub

    # ── Hub resolution ────────────────────────────────────────────────────────

    async def get_hub_for_agent(self, agent_user_id: str) -> AgentHub:
        from services.auth.models import User
        result = await self.db.execute(
            select(User).where(User.id == uuid.UUID(agent_user_id))
        )
        user = result.scalar_one_or_none()
        if not user or not user.hub_id:
            raise AppError(422, "HUB_NOT_ASSIGNED", "This agent is not assigned to a hub")

        hub_result = await self.db.execute(
            select(AgentHub).where(AgentHub.id == user.hub_id, AgentHub.active.is_(True))
        )
        hub = hub_result.scalar_one_or_none()
        if not hub:
            raise NotFoundException("Agent hub not found or inactive")
        return hub

    # ── Order operations ──────────────────────────────────────────────────────

    async def attention_count(self, agent_user_id: str) -> int:
        from core.exceptions import AppError

        try:
            hub = await self.get_hub_for_agent(agent_user_id)
        except AppError:
            return 0  # No hub assigned yet: nothing can be waiting here.
        waiting = [OrderStatus.ARRIVED_AT_HUB, OrderStatus.AT_HUB, OrderStatus.QA_IN_PROGRESS]
        return int((await self.db.execute(
            select(func.count()).select_from(Order).where(Order.hub_id == hub.id, Order.status.in_(waiting))
        )).scalar_one())

    async def list_inbound_orders(
        self,
        agent_user_id: str,
        page: int,
        page_size: int,
        status_filter: list[str] | None = None,
        newest_first: bool = False,
    ) -> tuple[list[Order], int]:
        from sqlalchemy import or_
        hub = await self.get_hub_for_agent(agent_user_id)

        # Dispatch now pre-assigns hub_id the moment a rider is assigned (READY_FOR_PICKUP),
        # so a hub sees an order as "incoming" well before it physically arrives. The
        # hub_id IS NULL branch is a safety net only — it covers orders that reached
        # IN_TRANSIT_TO_HUB without ever getting a hub (no active hub existed at assignment
        # time), which any hub can still self-claim, same as the original behaviour.
        hub_filter = or_(
            (Order.status.in_([OrderStatus.IN_TRANSIT_TO_HUB, OrderStatus.ARRIVED_AT_HUB]))
            & Order.hub_id.is_(None),
            Order.hub_id == hub.id,
        )
        active_statuses = status_filter or [
            OrderStatus.READY_FOR_PICKUP,
            OrderStatus.PICKED_UP,
            OrderStatus.IN_TRANSIT_TO_HUB,
            OrderStatus.ARRIVED_AT_HUB,
            OrderStatus.AT_HUB,
            OrderStatus.QA_IN_PROGRESS,
            OrderStatus.QA_PASSED,
            OrderStatus.QA_FAILED,
            OrderStatus.VENDOR_REMEDIATION,
        ]
        base_filter = hub_filter & Order.status.in_(active_statuses)

        count_result = await self.db.execute(
            select(func.count()).select_from(Order).where(base_filter)
        )
        total = count_result.scalar_one()

        offset = (page - 1) * page_size
        result = await self.db.execute(
            select(Order)
            .where(base_filter)
            .options(selectinload(Order.items))
            # Oldest first by default: page 1 of a work queue is what has waited longest.
            .order_by(
                *(
                    (Order.created_at.desc(), Order.id.desc())
                    if newest_first
                    else (Order.created_at.asc(), Order.id.asc())
                )
            )
            .offset(offset)
            .limit(page_size)
        )
        return list(result.scalars().all()), total

    async def get_order_for_agent(self, agent_user_id: str, order_id: str) -> Order:
        hub = await self.get_hub_for_agent(agent_user_id)
        result = await self.db.execute(
            select(Order)
            .where(Order.id == uuid.UUID(order_id))
            .options(selectinload(Order.items))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        # An agent may open orders already at their hub, or orders still on their way to a hub
        # (hub_id not set until arrival). Any other order, e.g. one that is only PAID, carries the
        # customer's address and is none of a hub's business.
        if order.hub_id:
            if order.hub_id != hub.id:
                raise ForbiddenException("Order belongs to a different hub")
        elif order.status not in ("PICKED_UP", "IN_TRANSIT_TO_HUB", "ARRIVED_AT_HUB"):
            raise ForbiddenException("This order is not on its way to a hub")
        return order

    async def receive_order(self, agent_user_id: str, order_id: str) -> Order:
        """ARRIVED_AT_HUB → AT_HUB → QA_IN_PROGRESS (two transitions, one request).

        Requires the rider to have already marked ARRIVED_AT_HUB — the state machine no longer
        permits IN_TRANSIT_TO_HUB → AT_HUB directly, so `order_svc.transition` below raises
        INVALID_TRANSITION on its own if the rider hasn't confirmed arrival yet."""
        hub = await self.get_hub_for_agent(agent_user_id)
        order = await self._get_order(order_id, lock=True)

        # Dispatch pre-assigns hub_id when the rider is assigned (see DispatchService.pick_hub).
        # Reject the receive if this order was routed to a different hub — without this check any
        # agent could silently steal/misroute a pre-assigned order. A null hub_id is still
        # allowed to be claimed here: the safety-net path for when no active hub existed yet.
        if order.hub_id and order.hub_id != hub.id:
            raise ForbiddenException("Order belongs to a different hub")

        order_svc = OrderService(self.db)
        await order_svc.transition(order_id, OrderStatus.AT_HUB, agent_user_id, "agent")

        # Stamp hub on order (no-op if already pre-assigned to this hub)
        order.hub_id = hub.id

        await order_svc.transition(order_id, OrderStatus.QA_IN_PROGRESS, agent_user_id, "agent")

        await self._open_inspection(order_id, agent_user_id, hub.id)
        return await self._reload(order_id)

    async def qa_pass(self, agent_user_id: str, order_id: str, notes: str | None = None) -> Order:
        """QA_IN_PROGRESS → QA_PASSED. Stops here — the rider must independently confirm
        they've picked the parcel back up (QA_PASSED → OUT_FOR_DELIVERY, actor "rider", already
        permitted by the state machine) before it's actually out for delivery. Previously this
        auto-chained straight to OUT_FOR_DELIVERY, which meant the system recorded a delivery
        leg starting before any rider had actually taken the parcel back from the hub."""
        hub = await self.get_hub_for_agent(agent_user_id)
        await self._assert_agent_hub_owns_order(hub, order_id, lock=True)

        order_svc = OrderService(self.db)
        await order_svc.transition(order_id, OrderStatus.QA_PASSED, agent_user_id, "agent")

        inspection = await self._open_inspection(order_id, agent_user_id, hub.id)
        inspection.result = "pass"
        inspection.notes = (notes or "").strip() or None
        inspection.evidence_urls = []  # photos are for failures; a pass keeps none
        await self.db.flush()
        return await self._reload(order_id)

    async def qa_fail(
        self, agent_user_id: str, order_id: str, data: QAFailRequest
    ) -> Order:
        hub = await self.get_hub_for_agent(agent_user_id)
        await self._assert_agent_hub_owns_order(hub, order_id, lock=True)

        # Only this order's own photos may be recorded as its evidence.
        own = (f"/uploads/qa-evidence/{order_id}/", f"qa-evidence/{order_id}/")
        if any(not u.startswith(own) or ".." in u for u in data.evidence_urls):
            raise ValidationException("Evidence must be photos uploaded for this order")

        order_svc = OrderService(self.db)
        await order_svc.transition(
            order_id,
            OrderStatus.QA_FAILED,
            agent_user_id,
            "agent",
            metadata={"notes": data.notes},
        )
        inspection = await self._open_inspection(order_id, agent_user_id, hub.id)
        inspection.result = "fail"
        inspection.notes = data.notes
        if data.evidence_urls:
            inspection.evidence_urls = data.evidence_urls
        await self.db.flush()
        return await self._reload(order_id)

    async def send_back_to_vendor(self, agent_user_id: str, order_id: str) -> Order:
        """QA_FAILED → VENDOR_REMEDIATION: the failed parcel has left for the vendor."""
        return await self._remediation_step(
            agent_user_id, order_id, OrderStatus.QA_FAILED, OrderStatus.VENDOR_REMEDIATION
        )

    async def replacement_received(self, agent_user_id: str, order_id: str) -> Order:
        """VENDOR_REMEDIATION → QA_IN_PROGRESS: a new inspection round starts. The earlier rounds
        and their evidence are kept."""
        await self._remediation_step(
            agent_user_id, order_id, OrderStatus.VENDOR_REMEDIATION, OrderStatus.QA_IN_PROGRESS
        )
        hub = await self.get_hub_for_agent(agent_user_id)
        await self._open_inspection(order_id, agent_user_id, hub.id)
        # Opening the round flushes the status change, which expires `updated_at`: read it again.
        return await self._reload(order_id)

    async def _remediation_step(
        self, agent_user_id: str, order_id: str, expected: str, to_state: str
    ) -> Order:
        hub = await self.get_hub_for_agent(agent_user_id)
        order = await self._assert_agent_hub_owns_order(hub, order_id, lock=True)
        # The state machine also allows other routes into these states (AT_HUB → QA_IN_PROGRESS).
        if order.status != expected:
            raise AppError(409, "INVALID_STATE", "This order has moved on. Refresh and try again.")
        await OrderService(self.db).transition(order_id, to_state, agent_user_id, "agent")
        return await self._reload(order_id)

    async def assert_can_add_evidence(self, agent_user_id: str, order_id: str) -> None:
        hub = await self.get_hub_for_agent(agent_user_id)
        order = await self._assert_agent_hub_owns_order(hub, order_id)
        if order.status != OrderStatus.QA_IN_PROGRESS:
            raise AppError(409, "NOT_IN_QA", "This order is not being inspected")

    async def add_evidence_url(
        self, agent_user_id: str, order_id: str, url: str
    ) -> None:
        hub = await self.get_hub_for_agent(agent_user_id)
        # Several photos upload at once; without the lock each would overwrite the others' URL.
        inspection = await self._pending_inspection(order_id, hub.id, lock=True)
        if inspection:
            inspection.evidence_urls = [*(inspection.evidence_urls or []), url]

    async def remove_evidence(self, agent_user_id: str, order_id: str, filename: str) -> None:
        """Take a photo off the inspection in progress. The stored object is left alone, and
        finished rounds are never edited."""
        await self.assert_can_add_evidence(agent_user_id, order_id)
        hub = await self.get_hub_for_agent(agent_user_id)
        inspection = await self._pending_inspection(order_id, hub.id, lock=True)
        if inspection:
            inspection.evidence_urls = [
                u for u in (inspection.evidence_urls or []) if u.rsplit("/", 1)[-1] != filename
            ]

    async def arrival_times(self, order_ids: list[uuid.UUID]) -> dict[uuid.UUID, datetime]:
        if not order_ids:
            return {}
        rows = await self.db.execute(
            select(OrderEvent.order_id, func.max(OrderEvent.created_at))
            .where(
                OrderEvent.order_id.in_(order_ids),
                OrderEvent.to_state == OrderStatus.ARRIVED_AT_HUB,
            )
            .group_by(OrderEvent.order_id)
        )
        return dict(rows.all())

    # ── Analytics ─────────────────────────────────────────────────────────────

    async def get_hub_analytics(
        self, agent_user_id: str, period_days: int = 7
    ) -> dict:
        hub = await self.get_hub_for_agent(agent_user_id)
        # Whole calendar days in Lagos, today included: 1 means "today", not "the last 24 hours".
        midnight = datetime.now(ZoneInfo("Africa/Lagos")).replace(hour=0, minute=0, second=0, microsecond=0)
        in_period = (
            QAInspection.hub_id == hub.id,
            QAInspection.created_at >= midnight - timedelta(days=period_days - 1),
        )

        total_result = await self.db.execute(
            select(func.count(func.distinct(QAInspection.order_id))).where(*in_period)
        )
        total = total_result.scalar_one()

        pass_result = await self.db.execute(
            select(func.count()).select_from(QAInspection).where(
                *in_period,
                QAInspection.result == "pass",
            )
        )
        pass_count = pass_result.scalar_one()

        fail_result = await self.db.execute(
            select(func.count()).select_from(QAInspection).where(
                *in_period,
                QAInspection.result == "fail",
            )
        )
        fail_count = fail_result.scalar_one()

        # Of the inspections that reached a decision; one still open is neither a pass nor a fail.
        decided = pass_count + fail_count
        pass_rate = round((pass_count / decided * 100), 2) if decided else 0.0

        # Average dwell time: time between AT_HUB and OUT_FOR_DELIVERY events.
        # Postgres rejects an aggregate (avg) built directly over another aggregate expression
        # (max/min) in the same SELECT — "aggregate function calls cannot be nested" — so the
        # per-order dwell has to be computed in a subquery (one row per order, via GROUP BY) and
        # then averaged in the outer query. The previous single-query version also called
        # `.scalar_one_or_none()` on a GROUP BY'd query, which returns one row per order — that
        # raises `MultipleResultsFound` the moment more than one order has dwell events, on top of
        # the SQL itself failing outright with a 500 on every call.
        per_order_dwell = (
            select(
                func.extract(
                    "epoch",
                    func.max(OrderEvent.created_at) - func.min(OrderEvent.created_at),
                ).label("dwell_seconds")
            )
            .select_from(OrderEvent)
            .join(Order, Order.id == OrderEvent.order_id)
            .where(
                Order.hub_id == hub.id,
                Order.id.in_(select(QAInspection.order_id).where(*in_period)),
                OrderEvent.to_state.in_([OrderStatus.AT_HUB, OrderStatus.OUT_FOR_DELIVERY]),
            )
            .group_by(OrderEvent.order_id)
            # An order still at the hub has no dwell time yet; counted as 0 it dragged the average down.
            .having(func.count(func.distinct(OrderEvent.to_state)) == 2)
            .subquery()
        )
        dwell_result = await self.db.execute(select(func.avg(per_order_dwell.c.dwell_seconds)))
        avg_seconds = dwell_result.scalar_one_or_none()
        avg_dwell_minutes = round(float(avg_seconds) / 60, 1) if avg_seconds else None

        return {
            "hub_id": str(hub.id),
            "hub_name": hub.name,
            "period_days": period_days,
            "orders_processed": total,
            "qa_pass_count": pass_count,
            "qa_fail_count": fail_count,
            "qa_pass_rate_pct": pass_rate,
            "avg_dwell_minutes": avg_dwell_minutes,
        }

    # ── Private helpers ───────────────────────────────────────────────────────

    async def _get_order(self, order_id: str, lock: bool = False) -> Order:
        query = select(Order).where(Order.id == uuid.UUID(order_id))
        if lock:  # two taps on a decision button must not both act on the old status
            query = query.with_for_update()
        result = await self.db.execute(query)
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        return order

    async def _reload(self, order_id: str) -> Order:
        result = await self.db.execute(
            select(Order)
            .where(Order.id == uuid.UUID(order_id))
            .options(selectinload(Order.items))
        )
        return result.scalar_one()

    async def _assert_agent_hub_owns_order(
        self, hub: AgentHub, order_id: str, lock: bool = False
    ) -> Order:
        order = await self._get_order(order_id, lock=lock)
        # Receiving stamps hub_id, so anything being inspected has one; no hub means not yours.
        if order.hub_id != hub.id:
            raise ForbiddenException("This order is not at your hub")
        return order

    async def _pending_inspection(
        self, order_id: str, hub_id: uuid.UUID, lock: bool = False
    ) -> QAInspection | None:
        """The round in progress. An order has one inspection row per round."""
        query = (
            select(QAInspection)
            .where(
                QAInspection.order_id == uuid.UUID(order_id),
                QAInspection.hub_id == hub_id,
                QAInspection.result == "pending",
            )
            .order_by(QAInspection.created_at.desc(), QAInspection.id)
            .limit(1)
        )
        if lock:
            query = query.with_for_update()
        return (await self.db.execute(query)).scalar_one_or_none()

    async def _open_inspection(
        self, order_id: str, agent_id: str, hub_id: uuid.UUID
    ) -> QAInspection:
        inspection = await self._pending_inspection(order_id, hub_id)
        if not inspection:
            inspection = QAInspection(
                order_id=uuid.UUID(order_id), agent_id=uuid.UUID(agent_id), hub_id=hub_id,
                result="pending", evidence_urls=[],
            )
            self.db.add(inspection)
            await self.db.flush()
        return inspection

    async def list_incoming(self, agent_user_id: str, redis: object) -> list[dict]:
        """Riders heading to this hub, soonest first. Position and ETA come from the rider's live
        location in Redis (the same feed customers see); a rider with no recent position still
        appears, just without an ETA."""
        import json

        from services.auth.models import User
        from services.dispatch.models import Rider
        from services.dispatch.service import eta_for, load_eta_context
        from services.vendor.models import Vendor

        hub = await self.get_hub_for_agent(agent_user_id)
        orders = list((await self.db.execute(
            select(Order).where(
                Order.hub_id == hub.id,
                Order.rider_id.isnot(None),
                Order.status.in_([
                    OrderStatus.READY_FOR_PICKUP,
                    OrderStatus.PICKED_UP,
                    OrderStatus.IN_TRANSIT_TO_HUB,
                    OrderStatus.ARRIVED_AT_HUB,
                ]),
            ).options(selectinload(Order.items))
        )).scalars().all())

        riders = {
            r.id: (r, u) for r, u in (await self.db.execute(
                select(Rider, User).join(User, User.id == Rider.user_id)
                .where(Rider.id.in_({o.rider_id for o in orders}))
            )).all()
        } if orders else {}
        vendors = {
            v.id: v.name for v in (await self.db.execute(
                select(Vendor).where(Vendor.id.in_({o.vendor_id for o in orders}))
            )).scalars().all()
        } if orders else {}

        rows: list[dict] = []
        for order in orders:
            rider, user = riders.get(order.rider_id, (None, None))
            loc = None
            raw = await redis.get(f"rider:location:{order.rider_id}")  # type: ignore[attr-defined]
            if raw:
                loc = json.loads(raw)
            stage, eta = ("to_hub", None)
            if loc:
                stage, eta = eta_for(await load_eta_context(self.db, order), loc["lat"], loc["lng"])
            else:
                stage = "at_hub" if order.status == OrderStatus.ARRIVED_AT_HUB else (
                    "to_vendor" if order.status == OrderStatus.READY_FOR_PICKUP else "to_hub"
                )
            rows.append({
                "order_id": str(order.id),
                "status": order.status,
                "stage": stage,
                "vendor_name": vendors.get(order.vendor_id),
                "item_count": sum(i.quantity for i in (order.items or [])),
                "rider_name": user.name if user else None,
                "rider_phone": user.phone if user else None,
                "eta_seconds": eta,
                "rider_lat": loc["lat"] if loc else None,
                "rider_lng": loc["lng"] if loc else None,
                "location_updated_at": loc.get("updated_at") if loc else None,
            })
        rows.sort(key=lambda r: (r["eta_seconds"] is None, r["eta_seconds"] or 0))
        return rows
