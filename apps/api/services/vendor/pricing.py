"""The two pricing models.

MARKUP: the vendor names what they want to receive; an admin sets the higher price customers pay.
COMMISSION: the vendor names what customers pay; AVDAN keeps the category's commission percent.

Both end up as the same two columns (`price_kobo` paid by the customer, `vendor_price_kobo` paid
to the vendor), so orders, wallets and finance work the same for either.
"""
from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from services.categories.models import Category

MARKUP = "MARKUP"
COMMISSION = "COMMISSION"


def vendor_share(selling_kobo: int, percent: int) -> int:
    """What the vendor receives on a commission sale. AVDAN's cut is rounded down, to the kobo."""
    return selling_kobo - selling_kobo * percent // 100


def selling_price(product: object) -> int:
    """The price a commission vendor entered: what customers pay before any discount."""
    return product.compare_at_price_kobo or product.price_kobo  # type: ignore[attr-defined]


async def default_rate(db: AsyncSession) -> int:
    from services.analytics.service import AnalyticsService

    return int((await AnalyticsService(db).get_config())["commission_rate_percent"])


async def category_rate(db: AsyncSession, category_id: uuid.UUID | None) -> int:
    """The category's commission, else its parent's, else the platform default."""
    seen = 0
    while category_id and seen < 2:
        row = (await db.execute(
            select(Category.commission_percent, Category.parent_id).where(Category.id == category_id)
        )).first()
        if row is None:
            break
        if row[0] is not None:
            return int(row[0])
        category_id, seen = row[1], seen + 1
    return await default_rate(db)


async def apply_commission(db: AsyncSession, product: object, selling_kobo: int) -> None:
    """Price `product` on commission at today's rate for its category. Any discount is dropped:
    it was agreed against the old price or rate."""
    percent = await category_rate(db, product.category_id)  # type: ignore[attr-defined]
    product.pricing_model = COMMISSION  # type: ignore[attr-defined]
    product.commission_percent = percent  # type: ignore[attr-defined]
    product.price_kobo = selling_kobo  # type: ignore[attr-defined]
    product.vendor_price_kobo = vendor_share(selling_kobo, percent)  # type: ignore[attr-defined]
    product.compare_at_price_kobo = None  # type: ignore[attr-defined]
    product.discount_type = None  # type: ignore[attr-defined]
    product.discount_value = None  # type: ignore[attr-defined]


def option_prices(model: str, percent: int | None, entered: dict[str, int]) -> dict[str, dict[str, int]]:
    """A product's price per size from what the vendor entered. On markup that is what they want
    to receive (an admin sets what customers pay); on commission it is what customers pay."""
    if model == COMMISSION:
        return {
            label: {"vendor": vendor_share(price, percent or 0), "shown": price, "price": price}
            for label, price in entered.items()
        }
    return {label: {"vendor": price, "shown": price, "price": price} for label, price in entered.items()}


def entered_prices(product: object) -> dict[str, int]:
    """The per-size prices as the vendor entered them (the reverse of `option_prices`)."""
    key = "shown" if product.pricing_model == COMMISSION else "vendor"  # type: ignore[attr-defined]
    return {label: v[key] for label, v in (product.size_prices or {}).items()}  # type: ignore[attr-defined]
