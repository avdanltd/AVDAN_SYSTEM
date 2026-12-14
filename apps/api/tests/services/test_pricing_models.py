"""Markup and commission pricing, and the per-category commission rate."""
import uuid

from core.exceptions import ValidationException
from services.admin.service import AdminService
from services.auth.models import User
from services.categories.models import Category
from services.vendor.models import Vendor
from services.vendor.pricing import category_rate, default_rate, vendor_share
from services.vendor.schemas import CreateProductRequest, UpdateProductRequest
from services.vendor.service import VendorService
from tests.services.test_admin_attention import run


async def _vendor(db):  # type: ignore[no-untyped-def]
    uid = uuid.uuid4().hex[:8]
    user = User(role="vendor", email=f"v{uid}@t.io", password_hash="x", name="V", status="active")
    db.add(user)
    await db.flush()
    db.add(Vendor(user_id=user.id, name=f"V{uid}", slug=f"v-{uid}", status="approved"))
    await db.flush()
    return str(user.id)


async def _category(db, percent, parent=None):  # type: ignore[no-untyped-def]
    uid = uuid.uuid4().hex[:8]
    cat = Category(name=f"C{uid}", slug=f"c-{uid}", commission_percent=percent,
                   parent_id=parent.id if parent else None)
    db.add(cat)
    await db.flush()
    return cat


def test_vendor_share() -> None:
    assert vendor_share(10_000_000, 10) == 9_000_000
    assert vendor_share(999, 15) == 999 - 149  # AVDAN's cut rounds down


def test_rate_comes_from_category_then_parent_then_platform() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        parent = await _category(db, 15)
        child = await _category(db, None, parent)
        own = await _category(db, 5, parent)
        bare = await _category(db, None)
        assert await category_rate(db, own.id) == 5
        assert await category_rate(db, child.id) == 15
        assert await category_rate(db, bare.id) == await default_rate(db)
        assert await category_rate(db, None) == await default_rate(db)

    run(body)


def test_commission_product_splits_and_keeps_its_rate_until_repriced() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        cat = await _category(db, 10)
        svc = VendorService(db)
        p = await svc.create_product(user, CreateProductRequest(
            name="Phone", price_kobo=10_000_000, category_id=str(cat.id), pricing_model="COMMISSION"))
        assert (p.price_kobo, p.vendor_price_kobo, p.commission_percent) == (10_000_000, 9_000_000, 10)
        assert p.approval_status == "PENDING"

        cat.commission_percent = 20
        await db.flush()
        await svc.update_product(user, str(p.id), UpdateProductRequest(price_kobo=10_000_000, stock_qty=3))
        assert p.vendor_price_kobo == 9_000_000 and p.commission_percent == 10  # nothing repriced

        await svc.update_product(user, str(p.id), UpdateProductRequest(price_kobo=5_000_000))
        assert (p.price_kobo, p.vendor_price_kobo, p.commission_percent) == (5_000_000, 4_000_000, 20)

    run(body)


def test_admin_cannot_reprice_commission_and_discount_stays_within_the_cut() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        cat = await _category(db, 10)
        p = await VendorService(db).create_product(user, CreateProductRequest(
            name="Bag", price_kobo=100_000, category_id=str(cat.id), pricing_model="COMMISSION"))
        admin = AdminService(db)
        for price, kind, value in ((120_000, None, None), (100_000, "PERCENT", 11)):
            try:
                await admin.approve_product(str(p.id), price, kind, value)
            except ValidationException:
                continue
            raise AssertionError("expected a refusal")
        await admin.approve_product(str(p.id), 100_000, "PERCENT", 4)
        assert (p.price_kobo, p.compare_at_price_kobo, p.vendor_price_kobo) == (96_000, 100_000, 90_000)

    run(body)


def test_switching_models_returns_product_to_review() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        cat = await _category(db, 10)
        svc = VendorService(db)
        p = await svc.create_product(user, CreateProductRequest(
            name="Rice", price_kobo=50_000, category_id=str(cat.id)))
        assert p.pricing_model == "MARKUP" and p.vendor_price_kobo == 50_000
        await AdminService(db).approve_product(str(p.id), 60_000)

        await svc.update_product(user, str(p.id), UpdateProductRequest(price_kobo=50_000, pricing_model="COMMISSION"))
        assert (p.approval_status, p.price_kobo, p.vendor_price_kobo) == ("PENDING", 50_000, 45_000)

        await svc.update_product(user, str(p.id), UpdateProductRequest(price_kobo=47_000, pricing_model="MARKUP"))
        assert (p.pricing_model, p.vendor_price_kobo, p.commission_percent) == ("MARKUP", 47_000, None)

    run(body)
