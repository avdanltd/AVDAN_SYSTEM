"""Sizes: which categories ask for them, what a size may look like, and stock per size."""
import uuid

import pytest
from pydantic import ValidationError

from core.exceptions import ValidationException
from core.sizes import clean_size_stock, ordered, size_type
from services.auth.models import User
from services.categories.models import Category
from services.orders.schemas import CreateOrderRequest
from services.orders.service import OrderService
from services.vendor.models import Product, Vendor
from services.vendor.schemas import CreateProductRequest, UpdateProductRequest
from services.vendor.service import VendorService
from tests.services.test_subcategories_special_fee import run


@pytest.mark.parametrize(
    ("names", "expected"),
    [
        (("Men's Shoes ", "Fashion"), "shoe"),
        (("Men's Footwear", "Fashion"), "shoe"),
        (("Kids", "Footwear"), "shoe"),
        (("Men's Wear", "Fashion"), "clothing"),
        (("Shirts", None), "clothing"),
        (("Bags", "Fashion"), None),
        (("Kitchenware", "Home"), None),
        (("Laptops", "Electronics"), None),
    ],
)
def test_which_categories_use_sizes(names, expected):
    assert size_type(*names) == expected


def test_sizes_are_tidied_ordered_and_free_text_is_refused():
    assert clean_size_stock({" xl ": 2, "XL": 3, "": 9}) == {"XL": 5}
    assert ordered(["XXL", "M", "44", "9", "UK 9", "L"]) == ["M", "L", "XXL", "9", "44", "UK 9"]
    for bad in ({"call 08012345678": 1}, {"42": -1}):
        with pytest.raises(ValidationError):
            CreateProductRequest(name="Shoe", price_kobo=100, size_stock=bad)


async def _product(db, size_stock, *, sizes=None, stock=0):  # type: ignore[no-untyped-def]
    uid = uuid.uuid4().hex[:8]
    vu = User(role="vendor", email=f"v{uid}@t.io", password_hash="x", name="V", status="active")
    cu = User(role="customer", email=f"c{uid}@t.io", password_hash="x", name="C", status="active")
    db.add_all([vu, cu])
    await db.flush()
    vendor = Vendor(user_id=vu.id, name=f"V{uid}", slug=f"v-{uid}", status="active")
    cat = Category(name=f"Shirts {uid}", slug=f"shirts-{uid}")
    db.add_all([vendor, cat])
    await db.flush()
    product = Product(
        vendor_id=vendor.id, category_id=cat.id, name="White shirt", price_kobo=500_000,
        stock_qty=stock, sizes=sizes or [], image_urls=[],
    )
    if size_stock:
        product.set_size_stock(size_stock)
    db.add(product)
    await db.flush()
    return vu, cu, vendor, product


def _order(vendor, product, *lines):  # type: ignore[no-untyped-def]
    return CreateOrderRequest(
        vendor_id=str(vendor.id),
        items=[{"product_id": str(product.id), "quantity": q, "size": s} for s, q in lines],
        delivery_address={"street": "1 A St", "city": "Ota", "state": "Ogun"},
    )


@pytest.mark.parametrize(
    ("size", "quantity", "message"),
    [(None, 1, "Choose a size"), ("S", 1, "isn't available"), ("M", 3, "Only 2 left"), ("L", 1, "sold out")],
)
def test_an_order_cannot_exceed_the_stock_of_its_size(size, quantity, message):
    async def body(db):  # type: ignore[no-untyped-def]
        _, cu, vendor, product = await _product(db, {"M": 2, "L": 0, "XL": 8})
        with pytest.raises(ValidationException, match=message):
            await OrderService(db).create_order(str(cu.id), _order(vendor, product, (size, quantity)))
    run(body)


def test_ordering_and_cancelling_moves_stock_of_that_size_only():
    async def body(db):  # type: ignore[no-untyped-def]
        _, cu, vendor, product = await _product(db, {"XXL": 100, "XL": 150, "L": 200, "M": 250})
        assert (product.stock_qty, product.sizes) == (700, ["M", "L", "XL", "XXL"])
        svc = OrderService(db)
        order = await svc.create_order(str(cu.id), _order(vendor, product, ("M", 2), ("XL", 1), ("m", 1)))
        await db.flush()
        assert product.size_stock == {"M": 247, "L": 200, "XL": 149, "XXL": 100}
        assert product.stock_qty == 696
        await db.refresh(order, ["items"])
        assert sorted((i.size, i.quantity, i.product_name) for i in order.items) == [
            ("M", 3, "White shirt (Size M)"),
            ("XL", 1, "White shirt (Size XL)"),
        ]
        await svc._restore_stock(str(order.id))
        await db.flush()
        assert (product.size_stock["M"], product.size_stock["XL"], product.stock_qty) == (250, 150, 700)
    run(body)


def test_sizes_listed_before_per_size_stock_still_share_the_total():
    async def body(db):  # type: ignore[no-untyped-def]
        _, cu, vendor, product = await _product(db, {}, sizes=["42", "43"], stock=3)
        with pytest.raises(ValidationException, match="Insufficient stock"):
            await OrderService(db).create_order(str(cu.id), _order(vendor, product, ("42", 2), ("43", 2)))
        await OrderService(db).create_order(str(cu.id), _order(vendor, product, ("42", 1), ("43", 1)))
        assert (product.stock_qty, product.size_stock) == (1, {})
    run(body)


def test_vendor_edits_keep_the_total_equal_to_the_sizes():
    async def body(db):  # type: ignore[no-untyped-def]
        vu, _, _, product = await _product(db, {"M": 5})
        svc = VendorService(db)
        await svc.update_product(str(vu.id), str(product.id), UpdateProductRequest(stock_qty=99))
        assert product.stock_qty == 5
        await svc.update_product(str(vu.id), str(product.id), UpdateProductRequest(size_stock={"L": 4, "M": 1}))
        assert (product.sizes, product.stock_qty) == (["M", "L"], 5)
        await svc.update_product(str(vu.id), str(product.id), UpdateProductRequest(size_stock={}, stock_qty=9))
        assert (product.sizes, product.size_stock, product.stock_qty) == ([], {}, 9)
    run(body)


def test_order_charges_the_size_price_and_counts_stock_per_colour():
    async def body(db):  # type: ignore[no-untyped-def]
        _, cu, vendor, product = await _product(db, {})
        product.set_variants(["Red", "Blue"], {"M|Red": 2, "M|Blue": 5, "L|Red": 1})
        product.size_prices = {
            "M": {"vendor": 1000, "shown": 1500, "price": 1500},
            "L": {"vendor": 2000, "shown": 3000, "price": 2500},
        }
        svc = OrderService(db)

        def req(size, colour, qty):  # type: ignore[no-untyped-def]
            return CreateOrderRequest(
                vendor_id=str(vendor.id),
                items=[{"product_id": str(product.id), "quantity": qty, "size": size, "color": colour}],
                delivery_address={"street": "1 A St", "city": "Ota", "state": "Ogun"},
            )

        with pytest.raises(ValidationException, match="Choose a colour"):
            await svc.create_order(str(cu.id), req("M", None, 1))
        with pytest.raises(ValidationException, match="Only 1 left"):
            await svc.create_order(str(cu.id), req("L", "red", 2))
        order = await svc.create_order(str(cu.id), req("L", "red", 1))
        await db.flush()
        await db.refresh(order, ["items"])
        item = order.items[0]
        assert (item.price_kobo, item.vendor_price_kobo, item.color) == (2500, 2000, "Red")
        assert item.product_name == "White shirt (Size L, Red)"
        assert order.total_kobo == 2500 and order.vendor_total_kobo == 2000
        assert product.variant_stock["L|Red"] == 0 and product.stock_qty == 7
        await svc._restore_stock(str(order.id))
        await db.flush()
        assert product.variant_stock["L|Red"] == 1 and product.stock_qty == 8
    run(body)
