"""Shoe sizes: which categories ask for them, what a size may look like, and ordering by size."""
import uuid

import pytest
from pydantic import ValidationError

from core.exceptions import ValidationException
from core.sizes import clean_sizes, uses_sizes
from services.auth.models import User
from services.categories.models import Category
from services.orders.schemas import CreateOrderRequest
from services.orders.service import OrderService
from services.vendor.models import Product, Vendor
from services.vendor.schemas import CreateProductRequest
from tests.services.test_subcategories_special_fee import run


@pytest.mark.parametrize(
    ("names", "expected"),
    [
        (("Men's Shoes", "Fashion"), True),
        (("Sneakers", None), True),
        (("Kids", "Footwear"), True),
        (("Men's Wear", "Fashion"), False),
        (("Bootcamp books", None), False),
    ],
)
def test_footwear_categories_use_sizes(names, expected):
    assert uses_sizes(*names) is expected


def test_sizes_are_tidied_and_free_text_is_refused():
    assert clean_sizes([" 42 ", "42", "uk  9", ""]) == ["42", "UK 9"]
    with pytest.raises(ValidationError):
        CreateProductRequest(name="Shoe", price_kobo=100, sizes=["call 08012345678"])


async def _shoe(db, sizes, stock=3):  # type: ignore[no-untyped-def]
    uid = uuid.uuid4().hex[:8]
    vu = User(role="vendor", email=f"v{uid}@t.io", password_hash="x", name="V", status="active")
    cu = User(role="customer", email=f"c{uid}@t.io", password_hash="x", name="C", status="active")
    db.add_all([vu, cu])
    await db.flush()
    vendor = Vendor(user_id=vu.id, name=f"V{uid}", slug=f"v-{uid}", status="active")
    cat = Category(name=f"Shoes {uid}", slug=f"shoes-{uid}")
    db.add_all([vendor, cat])
    await db.flush()
    product = Product(
        vendor_id=vendor.id, category_id=cat.id, name="Sneakers", price_kobo=500_000,
        stock_qty=stock, sizes=sizes, image_urls=[],
    )
    db.add(product)
    await db.flush()
    return cu, vendor, product


def _order(vendor, product, *lines):  # type: ignore[no-untyped-def]
    return CreateOrderRequest(
        vendor_id=str(vendor.id),
        items=[{"product_id": str(product.id), "quantity": q, "size": s} for s, q in lines],
        delivery_address={"street": "1 A St", "city": "Ota", "state": "Ogun"},
    )


@pytest.mark.parametrize("size", [None, "50"])
def test_a_sized_product_needs_one_of_its_sizes(size):
    async def body(db):  # type: ignore[no-untyped-def]
        cu, vendor, product = await _shoe(db, ["42", "43"])
        with pytest.raises(ValidationException):
            await OrderService(db).create_order(str(cu.id), _order(vendor, product, (size, 1)))
    run(body)


def test_each_size_is_its_own_line_and_stock_is_shared():
    async def body(db):  # type: ignore[no-untyped-def]
        cu, vendor, product = await _shoe(db, ["42", "43"], stock=3)
        with pytest.raises(ValidationException, match="Insufficient stock"):
            await OrderService(db).create_order(str(cu.id), _order(vendor, product, ("42", 2), ("43", 2)))
        order = await OrderService(db).create_order(
            str(cu.id), _order(vendor, product, ("42", 1), ("43", 1), ("42", 1))
        )
        await db.flush()
        await db.refresh(order, ["items"])
        assert sorted((i.size, i.quantity, i.product_name) for i in order.items) == [
            ("42", 2, "Sneakers (Size 42)"),
            ("43", 1, "Sneakers (Size 43)"),
        ]
        assert product.stock_qty == 0
    run(body)
