"""Order service — the only place that writes orders.status."""
from __future__ import annotations

import math
import secrets
import uuid
from datetime import UTC

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.exceptions import AppError, ForbiddenException, NotFoundException, ValidationException
from services.orders.models import Order, OrderEvent, OrderItem
from services.orders.schemas import CreateOrderRequest, OrderItemRequest, RejectOrderRequest
from services.orders.state_machine import OrderStatus, validate_transition


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in kilometres. Duplicated from services/dispatch/service.py — that
    module imports OrderService, so importing the other way would be circular."""
    R = 6371.0  # noqa: N806 — standard symbol for Earth's radius
    lat1, lon1, lat2, lon2 = map(math.radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return R * 2 * math.asin(math.sqrt(a))


_SIZE_WORDS = {"XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "4XL", "5XL"}


def _line_name(name: str, size: str | None, color: str | None) -> str:
    """The product's name with what was chosen, as shown on every order screen:
    "Shirt (Size XL, Red)", "Rice (5KG)"."""
    parts: list[str] = []
    if size:
        plain = size in _SIZE_WORDS or size.replace(".", "", 1).isdigit()
        parts.append(f"Size {size}" if plain else size)
    if color:
        parts.append(color)
    return f"{name[:240]} ({', '.join(parts)})" if parts else name


class OrderService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def quote_delivery(
        self, vendor: object, delivery_address: dict, items: list[tuple[object, int]] | None = None
    ) -> dict:
        """Delivery fee = base + per_km × road distance of the rider's real route.

        The route is vendor → hub → customer: every parcel goes through a hub for QA, so the
        rider covers both legs and fuel scales with their sum. Straight-line (haversine)
        distances are multiplied by `road_factor` because roads are never straight. Degrades
        gracefully: no hub coordinates → vendor → customer directly; any missing coordinate →
        the flat base fee. The hub quoted here is the one dispatch later routes the order through.

        `items` is [(product, quantity)]. Products with a special delivery fee (bulky or awkward
        goods) add that fee per unit on top; it never changes the distance-based part.
        """
        from services.analytics.service import AnalyticsService
        from services.dispatch.service import pick_hub

        config = await AnalyticsService(self.db).get_config()
        fee_structure = config.get("delivery_fee_structure", {})
        base_fee_kobo = int(fee_structure.get("base_fee_kobo", 0))
        per_km_kobo = int(fee_structure.get("per_km_kobo", 0))
        road_factor = float(fee_structure.get("road_factor", 1.0))

        special_fee_kobo = sum(
            int(getattr(prod, "special_delivery_fee_kobo", 0) or 0) * qty for prod, qty in (items or [])
        )

        quote: dict = {
            "fee_kobo": base_fee_kobo + special_fee_kobo, "method": "flat",
            "special_fee_kobo": special_fee_kobo,
            "vendor_to_hub_km": None, "hub_to_customer_km": None, "total_km": None,
            "base_fee_kobo": base_fee_kobo, "per_km_kobo": per_km_kobo, "road_factor": road_factor,
            "hub_id": None, "hub_name": None,
        }

        v_lat = getattr(vendor, "lat", None)
        v_lng = getattr(vendor, "lng", None)
        c_lat = delivery_address.get("lat")
        c_lng = delivery_address.get("lng")
        if v_lat is None or v_lng is None or c_lat is None or c_lng is None:
            return quote
        v_lat, v_lng, c_lat, c_lng = float(v_lat), float(v_lng), float(c_lat), float(c_lng)

        hub = await pick_hub(self.db, vendor)
        if hub is not None and hub.lat is not None and hub.lng is not None:
            h_lat, h_lng = float(hub.lat), float(hub.lng)
            leg1 = _haversine_km(v_lat, v_lng, h_lat, h_lng) * road_factor
            leg2 = _haversine_km(h_lat, h_lng, c_lat, c_lng) * road_factor
            quote.update(
                method="via_hub", hub_id=str(hub.id), hub_name=hub.name,
                vendor_to_hub_km=round(leg1, 2), hub_to_customer_km=round(leg2, 2),
                total_km=round(leg1 + leg2, 2),
            )
        else:
            direct = _haversine_km(v_lat, v_lng, c_lat, c_lng) * road_factor
            quote.update(method="direct", total_km=round(direct, 2))

        quote["fee_kobo"] = base_fee_kobo + int(per_km_kobo * quote["total_km"]) + special_fee_kobo
        return self._apply_delivery_promo(quote, config)

    @staticmethod
    def _apply_delivery_promo(quote: dict, config: dict) -> dict:
        """Take the active promo (if any) off the distance part of the fee.

        `regular_fee_kobo` is what the fee would be without the promo — the rider's cut is
        computed from it, so a discount never reduces rider pay. Special/bulky charges are
        excluded from the discount.
        """
        from datetime import datetime

        regular = int(quote["fee_kobo"])
        quote["regular_fee_kobo"] = regular
        quote["discount_kobo"] = 0
        quote["promo_label"] = None
        quote["promo_percent"] = 0.0
        promo = config.get("delivery_promo") or {}
        if not promo.get("enabled"):
            return quote
        ends_at = promo.get("ends_at")
        if ends_at:
            try:
                end = datetime.fromisoformat(str(ends_at).replace("Z", "+00:00"))
                if end.tzinfo is None:
                    end = end.replace(tzinfo=UTC)
                if end <= datetime.now(UTC):
                    return quote
            except ValueError:
                return quote
        percent = max(0.0, min(float(promo.get("percent", 0) or 0), 100.0))
        discountable = max(regular - int(quote.get("special_fee_kobo", 0) or 0), 0)
        discount = int(discountable * percent / 100)
        if discount > 0:
            quote["discount_kobo"] = discount
            quote["fee_kobo"] = regular - discount
            quote["promo_label"] = str(promo.get("label") or "Delivery discount")
            quote["promo_percent"] = percent
        return quote

    async def quote_delivery_for_vendor(
        self, vendor_id: str, delivery_address: dict, items: list[tuple[str, int]] | None = None
    ) -> dict:
        from services.vendor.models import Product, Vendor

        vendor = (await self.db.execute(
            select(Vendor).where(Vendor.id == uuid.UUID(vendor_id), Vendor.status == "active")
        )).scalar_one_or_none()
        if not vendor:
            raise NotFoundException("Vendor not found or not active")
        priced: list[tuple[object, int]] = []
        if items:
            qty_by_id = {uuid.UUID(pid): qty for pid, qty in items}
            products = (await self.db.execute(
                select(Product).where(Product.id.in_(list(qty_by_id)), Product.vendor_id == vendor.id)
            )).scalars().all()
            priced = [(p, qty_by_id[p.id]) for p in products]
        return await self.quote_delivery(vendor, delivery_address, priced)

    # ── Customer ──────────────────────────────────────────────────────────────

    async def create_order(self, customer_id: str, data: CreateOrderRequest) -> Order:
        from services.vendor.models import Product, Vendor

        # Validate vendor is active
        vendor_result = await self.db.execute(
            select(Vendor).where(
                Vendor.id == uuid.UUID(data.vendor_id),
                Vendor.status == "active",
            )
        )
        vendor = vendor_result.scalar_one_or_none()
        if not vendor:
            raise NotFoundException("Vendor not found or not active")
        if not vendor.is_open:
            raise ValidationException(f"{vendor.name} is closed right now and isn't taking orders.")

        # The same product (in the same size) listed twice in one order is one line.
        merged: dict[tuple[str, str | None, str | None], OrderItemRequest] = {}
        for item in data.items:
            item.size = " ".join(item.size.split()).upper() if item.size and item.size.strip() else None
            item.color = " ".join(item.color.split()).title() if item.color and item.color.strip() else None
            key = (item.product_id, item.size, item.color)
            if key in merged:
                merged[key].quantity += item.quantity
            else:
                merged[key] = item
        data.items = list(merged.values())

        # Validate all products and snapshot prices. The rows are locked until this transaction
        # ends, so two customers ordering the last unit at the same moment cannot both succeed.
        product_ids = sorted({uuid.UUID(item.product_id) for item in data.items})
        products_result = await self.db.execute(
            select(Product).where(
                Product.id.in_(product_ids),
                Product.vendor_id == vendor.id,
                Product.available.is_(True),
                Product.approval_status == "APPROVED",
            ).order_by(Product.id).with_for_update()
        )
        products_by_id = {str(p.id): p for p in products_result.scalars().all()}

        # Lines are already one per product and size; the total per product matters for products
        # that share one stock figure.
        wanted: dict[str, int] = {}
        for item in data.items:
            wanted[item.product_id] = wanted.get(item.product_id, 0) + item.quantity

        for item in data.items:
            product = products_by_id.get(item.product_id)
            if not product:
                raise ValidationException(
                    f"Product {item.product_id} not found, unavailable, or not from this vendor"
                )
            if product.sizes:
                if not item.size:
                    raise ValidationException(f"Choose a size for '{product.name}'.")
                if item.size not in product.sizes:
                    raise ValidationException(f"'{product.name}' isn't available in {item.size}.")
            else:
                item.size = None
            if product.colors:
                if not item.color:
                    raise ValidationException(f"Choose a colour for '{product.name}'.")
                if item.color not in product.colors:
                    raise ValidationException(f"'{product.name}' isn't available in {item.color}.")
                left = product.stock_for(item.size, item.color) or 0
                if left < item.quantity:
                    which = ", ".join(p for p in (item.size, item.color) if p)
                    raise ValidationException(
                        f"Only {left} left of '{product.name}' ({which}) (you asked for {item.quantity})."
                        if left else f"'{product.name}' ({which}) is sold out."
                    )
            else:
                item.color = None
            if product.colors:
                pass
            elif item.size and product.size_stock:
                left = product.size_stock.get(item.size, 0)
                if left < item.quantity:
                    raise ValidationException(
                        f"Only {left} left of '{product.name}' in size {item.size} (you asked for {item.quantity})."
                        if left else f"'{product.name}' is sold out in size {item.size}."
                    )
            elif product.stock_qty < wanted[item.product_id]:
                raise ValidationException(
                    f"Insufficient stock for '{product.name}' (requested {wanted[item.product_id]}, available {product.stock_qty})"
                )

        # Build order items and compute total
        total_kobo = 0
        vendor_total_kobo = 0
        order_items: list[dict] = []
        for item in data.items:
            product = products_by_id[item.product_id]
            # A product priced per size charges the price of the size that was chosen.
            option = (product.size_prices or {}).get(item.size or "")
            unit_price = option["price"] if option else product.price_kobo
            unit_vendor_price = option["vendor"] if option else product.vendor_price_kobo
            subtotal = unit_price * item.quantity
            total_kobo += subtotal
            vendor_total_kobo += unit_vendor_price * item.quantity
            order_items.append(
                {
                    "product": product,
                    "product_id": product.id,
                    "product_name": _line_name(product.name, item.size, item.color),
                    "size": item.size,
                    "color": item.color,
                    # Snapshot the primary image with the name and price, so a later catalogue
                    # edit cannot change what an existing order shows.
                    "product_image_url": (product.image_urls or [None])[0],
                    "price_kobo": unit_price,
                    "vendor_price_kobo": unit_vendor_price,
                    "quantity": item.quantity,
                    "subtotal_kobo": subtotal,
                }
            )

        from services.analytics.service import AnalyticsService

        min_order_kobo = int((await AnalyticsService(self.db).get_config()).get("min_order_kobo", 0) or 0)
        if total_kobo < min_order_kobo:
            raise ValidationException(
                f"The minimum order is ₦{min_order_kobo / 100:,.0f}. Add ₦{(min_order_kobo - total_kobo) / 100:,.0f} more to checkout."
            )

        delivery_address = data.delivery_address.model_dump()
        if not delivery_address.get("phone"):
            from services.auth.models import User

            customer = (await self.db.execute(
                select(User).where(User.id == uuid.UUID(customer_id))
            )).scalar_one_or_none()
            delivery_address["phone"] = customer.phone if customer else None
        delivery_quote = await self.quote_delivery(
            vendor, delivery_address, [(products_by_id[i.product_id], i.quantity) for i in data.items]
        )
        # Customer pays the discounted fee; the rider's share comes from the full (undiscounted)
        # fee, so the promo is paid out of AVDAN's delivery cut, never the rider's.
        delivery_fee_kobo = delivery_quote["fee_kobo"]
        regular_fee_kobo = delivery_quote.get("regular_fee_kobo", delivery_fee_kobo)
        delivery_commission = float(
            (await AnalyticsService(self.db).get_config()).get("delivery_commission_percent", 0) or 0
        )
        rider_fee_kobo = regular_fee_kobo - int(regular_fee_kobo * delivery_commission / 100)

        # Create order
        order = Order(
            customer_id=uuid.UUID(customer_id),
            vendor_id=vendor.id,
            status=OrderStatus.PENDING,
            total_kobo=total_kobo,
            vendor_total_kobo=vendor_total_kobo,
            delivery_fee_kobo=delivery_fee_kobo,
            rider_fee_kobo=rider_fee_kobo,
            delivery_quote=delivery_quote,
            delivery_address=delivery_address,
            delivery_code=f"{secrets.randbelow(10000):04d}",
            customer_note=(data.customer_note or "").strip() or None,
        )
        self.db.add(order)
        await self.db.flush()

        # Create order items and decrement stock atomically
        for item_data in order_items:
            self.db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=item_data["product_id"],
                    product_name=item_data["product_name"],
                    size=item_data["size"],
                    color=item_data["color"],
                    product_image_url=item_data["product_image_url"],
                    price_kobo=item_data["price_kobo"],
                    vendor_price_kobo=item_data["vendor_price_kobo"],
                    quantity=item_data["quantity"],
                    subtotal_kobo=item_data["subtotal_kobo"],
                )
            )
            self._move_stock(item_data["product"], item_data["size"], item_data["color"], -item_data["quantity"])

        # Record creation event
        self.db.add(
            OrderEvent(
                order_id=order.id,
                from_state=None,
                to_state=OrderStatus.PENDING,
                actor_id=uuid.UUID(customer_id),
                actor_role="customer",
            )
        )

        await self.db.flush()
        return await self._load_order_with_items(str(order.id))

    async def list_pending_delivery_codes(self, customer_id: str) -> list[Order]:
        """The customer's own orders that are on the road — i.e. the rider is waiting for the code."""
        result = await self.db.execute(
            select(Order)
            .where(
                Order.customer_id == uuid.UUID(customer_id),
                Order.status == "OUT_FOR_DELIVERY",
                Order.delivery_code.is_not(None),
            )
            .order_by(Order.updated_at.desc())
            .limit(20)
        )
        return list(result.scalars().all())

    async def list_customer_orders(
        self, customer_id: str, page: int, page_size: int
    ) -> tuple[list[Order], int]:
        customer_uuid = uuid.UUID(customer_id)
        count_result = await self.db.execute(
            select(func.count()).select_from(Order).where(Order.customer_id == customer_uuid)
        )
        total = count_result.scalar_one()

        offset = (page - 1) * page_size
        result = await self.db.execute(
            select(Order)
            .where(Order.customer_id == customer_uuid)
            .options(selectinload(Order.items))
            .order_by(Order.created_at.desc())
            .offset(offset)
            .limit(page_size)
        )
        return list(result.scalars().all()), total

    async def get_customer_order(self, customer_id: str, order_id: str) -> Order:
        order = await self._load_order_full(order_id)
        if str(order.customer_id) != customer_id:
            raise ForbiddenException("Access denied")
        return order

    async def cancel_order(self, customer_id: str, order_id: str) -> Order:
        order = await self._get_order(order_id)
        if str(order.customer_id) != customer_id:
            raise ForbiddenException("Access denied")
        if order.status != OrderStatus.PENDING:
            raise AppError(400, "INVALID_TRANSITION", "Only orders that haven't been paid yet can be cancelled")

        # An unpaid order stays cancellable until it is paid (and, once paid, until the vendor
        # accepts — see the state machine). No time window: a PENDING order used to become
        # un-cancellable after `order_cancellation_window_minutes` and then sat PENDING forever.
        from services.payment.service import PaymentService

        await PaymentService(self.db).confirm_unpaid_before_cancel(order_id)

        await self._apply_transition(order, OrderStatus.CANCELLED, customer_id, "customer")
        await self._restore_stock(order_id)
        return await self._load_order_with_items(order_id)

    # ── Vendor ────────────────────────────────────────────────────────────────

    async def list_vendor_orders(
        self, vendor_user_id: str, status: str | None, page: int, page_size: int
    ) -> tuple[list[Order], int]:
        vendor = await self._get_vendor_for_user(vendor_user_id)

        query = select(Order).where(Order.vendor_id == vendor.id)
        count_query = select(func.count()).select_from(Order).where(Order.vendor_id == vendor.id)

        # One status, or several separated by commas (a vendor tab spans more than one status).
        statuses = [x.strip() for x in (status or "").split(",") if x.strip()]
        if statuses:
            query = query.where(Order.status.in_(statuses))
            count_query = count_query.where(Order.status.in_(statuses))

        count_result = await self.db.execute(count_query)
        total = count_result.scalar_one()

        offset = (page - 1) * page_size
        result = await self.db.execute(
            query
            .options(selectinload(Order.items))
            .order_by(Order.created_at.desc())
            .offset(offset)
            .limit(page_size)
        )
        return list(result.scalars().all()), total

    async def get_vendor_order(self, vendor_user_id: str, order_id: str) -> Order:
        order = await self._load_order_full(order_id)
        await self._assert_vendor_owns_order(vendor_user_id, order)
        return order

    async def accept_order(self, vendor_user_id: str, order_id: str) -> Order:
        """PAID → VENDOR_ACCEPTED → PREPARING (two events, one request)."""
        order = await self._get_order(order_id)
        await self._assert_vendor_owns_order(vendor_user_id, order)

        validate_transition(order.status, OrderStatus.VENDOR_ACCEPTED, "vendor")
        await self._record_event(order, OrderStatus.VENDOR_ACCEPTED, vendor_user_id, "vendor")
        order.status = OrderStatus.VENDOR_ACCEPTED

        validate_transition(order.status, OrderStatus.PREPARING, "vendor")
        await self._record_event(order, OrderStatus.PREPARING, vendor_user_id, "vendor")
        order.status = OrderStatus.PREPARING

        return await self._load_order_with_items(order_id)

    async def reject_order(
        self, vendor_user_id: str, order_id: str, data: RejectOrderRequest
    ) -> Order:
        order = await self._get_order(order_id)
        await self._assert_vendor_owns_order(vendor_user_id, order)

        validate_transition(order.status, OrderStatus.VENDOR_REJECTED, "vendor")
        await self._record_event(
            order,
            OrderStatus.VENDOR_REJECTED,
            vendor_user_id,
            "vendor",
            metadata={"reason": data.reason},
        )
        order.status = OrderStatus.VENDOR_REJECTED
        await self._restore_stock(order_id)
        order = await self._load_order_with_items(order_id)

        # Trigger automatic refund in background (non-blocking)
        try:
            import asyncio

            from workers.tasks.escrow import refund_rejected_order
            loop = asyncio.get_running_loop()
            loop.run_in_executor(
                None,
                lambda: refund_rejected_order.apply_async(
                    args=[order_id], countdown=5
                ),
            )
        except Exception:
            pass

        return order

    async def mark_ready(self, vendor_user_id: str, order_id: str) -> Order:
        order = await self._get_order(order_id)
        await self._assert_vendor_owns_order(vendor_user_id, order)

        validate_transition(order.status, OrderStatus.READY_FOR_PICKUP, "vendor")
        await self._apply_transition(order, OrderStatus.READY_FOR_PICKUP, vendor_user_id, "vendor")
        return await self._load_order_with_items(order_id)

    # ── Internal / system transitions (used by payment webhook in Phase 5) ───

    async def transition(
        self,
        order_id: str,
        to_state: str,
        actor_id: str | None,
        actor_role: str,
        metadata: dict | None = None,
    ) -> Order:
        order = await self._get_order(order_id)
        validate_transition(order.status, to_state, actor_role)
        await self._record_event(order, to_state, actor_id, actor_role, metadata=metadata)
        order.status = to_state
        return order

    # ── Private helpers ───────────────────────────────────────────────────────

    async def _get_order(self, order_id: str) -> Order:
        result = await self.db.execute(
            select(Order).where(Order.id == uuid.UUID(order_id))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        return order

    async def _load_order_with_items(self, order_id: str) -> Order:
        result = await self.db.execute(
            select(Order)
            .where(Order.id == uuid.UUID(order_id))
            .options(selectinload(Order.items))
        )
        return result.scalar_one()

    async def _load_order_full(self, order_id: str) -> Order:
        result = await self.db.execute(
            select(Order)
            .where(Order.id == uuid.UUID(order_id))
            .options(selectinload(Order.items), selectinload(Order.events))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        return order

    async def _apply_transition(
        self,
        order: Order,
        to_state: str,
        actor_id: str | None,
        actor_role: str,
        metadata: dict | None = None,
    ) -> None:
        validate_transition(order.status, to_state, actor_role)
        await self._record_event(order, to_state, actor_id, actor_role, metadata=metadata)
        order.status = to_state

    async def _record_event(
        self,
        order: Order,
        to_state: str,
        actor_id: str | None,
        actor_role: str,
        metadata: dict | None = None,
    ) -> None:
        from_state = order.status
        self.db.add(
            OrderEvent(
                order_id=order.id,
                from_state=from_state,
                to_state=to_state,
                actor_id=uuid.UUID(actor_id) if actor_id else None,
                actor_role=actor_role,
                event_metadata=metadata,
            )
        )
        await self.db.flush()

        # Celery's apply_async makes a synchronous broker connection — run it in a
        # thread so it doesn't conflict with SQLAlchemy's async greenlet context.
        try:
            import asyncio

            from workers.tasks.notifications import send_order_notification
            loop = asyncio.get_running_loop()
            loop.run_in_executor(
                None,
                lambda: send_order_notification.apply_async(
                    args=[str(order.id), from_state, to_state],
                    countdown=2,
                ),
            )
        except Exception:
            pass  # notification failure must never break the order flow

        # Push the new status to anyone with the live tracking WS open for this order
        # (services/tracking/router.py). Best-effort — a customer who missed the push still
        # gets the current status on their next reconnect/page load.
        try:
            import json

            import redis.asyncio as aioredis

            from core.redis import redis_pool
            redis = aioredis.Redis(connection_pool=redis_pool)
            await redis.publish(
                f"order:{order.id}",
                json.dumps({"type": "status", "status": to_state}),
            )
        except Exception:
            pass

    async def _get_vendor_for_user(self, user_id: str) -> object:
        from services.vendor.models import Vendor
        result = await self.db.execute(
            select(Vendor).where(Vendor.user_id == uuid.UUID(user_id))
        )
        vendor = result.scalar_one_or_none()
        if not vendor:
            raise NotFoundException("Vendor profile not found")
        return vendor

    async def _assert_vendor_owns_order(self, vendor_user_id: str, order: Order) -> None:
        vendor = await self._get_vendor_for_user(vendor_user_id)
        from services.vendor.models import Vendor
        v: Vendor = vendor  # type: ignore[assignment]
        if order.vendor_id != v.id:
            raise ForbiddenException("Access denied")

    @staticmethod
    def _move_stock(product: object, size: str | None, color: str | None, change: int) -> None:
        """Take units off the shelf (negative) or put them back, for one size and colour when
        the product counts stock that finely."""
        from core.sizes import variant_key
        from services.vendor.models import Product
        p: Product = product  # type: ignore[assignment]
        if p.colors:
            key = variant_key(size, color)
            p.set_variants(p.colors, {**p.variant_stock, key: max(p.variant_stock.get(key, 0) + change, 0)})
        elif not p.size_stock:
            p.stock_qty += change
        elif size:
            # Returned units of a size the vendor has since removed bring that size back.
            p.set_size_stock({**p.size_stock, size: max(p.size_stock.get(size, 0) + change, 0)})
        # An order from before the product had sizes can't be put back under any of them.

    async def _restore_stock(self, order_id: str) -> None:
        """Returns stock to products when an order is cancelled or rejected."""
        from services.vendor.models import Product
        items_result = await self.db.execute(
            select(OrderItem).where(OrderItem.order_id == uuid.UUID(order_id))
        )
        items = items_result.scalars().all()
        for item in items:
            product_result = await self.db.execute(
                select(Product).where(Product.id == item.product_id).with_for_update()
            )
            product = product_result.scalar_one_or_none()
            if product:
                self._move_stock(product, item.size, item.color, item.quantity)
