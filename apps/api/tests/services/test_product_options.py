"""Colours, units such as 5KG, and a price per size or unit."""
import pytest

from core.exceptions import ValidationException
from core.sizes import clean_colour, clean_size, clean_variant_stock, ordered
from services.admin.service import AdminService
from services.vendor.schemas import CreateProductRequest, UpdateProductRequest
from services.vendor.service import VendorService
from tests.services.test_admin_attention import run
from tests.services.test_pricing_models import _vendor


def test_units_and_colours_are_tidied_and_sorted() -> None:
    assert clean_size("5 kg") == "5 KG"
    assert clean_colour("dark  BLUE") == "Dark Blue"
    assert ordered(["5KG", "500G", "1KG", "250G"]) == ["250G", "500G", "1KG", "5KG"]
    assert clean_variant_stock({"M|red": 2, "m|Red": 3}) == {"M|Red": 5}
    with pytest.raises(ValueError):
        clean_colour("red<script>")


def test_stock_is_counted_per_size_and_colour() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        p = await VendorService(db).create_product(user, CreateProductRequest(
            name="Shirt", price_kobo=1000, colors=["Red", "Blue"],
            variant_stock={"M|Red": 2, "M|Blue": 0, "L|Red": 1},
        ))
        assert p.stock_qty == 3 and p.sizes == ["M", "L"] and p.size_stock == {}
        assert p.stock_for("M", "Red") == 2 and p.stock_for("M", "Blue") == 0
        with pytest.raises(ValidationException):  # a colour that isn't listed
            await VendorService(db).create_product(user, CreateProductRequest(
                name="Bad", price_kobo=1000, colors=["Red"], variant_stock={"M|Green": 1},
            ))

    run(body)


def test_each_size_has_a_price_and_admin_markup_applies_to_all() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        p = await VendorService(db).create_product(user, CreateProductRequest(
            name="Rice", price_kobo=1, size_stock={"1KG": 10, "5KG": 10},
            size_prices={"1KG": 100_000, "5KG": 450_000},
        ))
        assert p.price_kobo == 100_000 and p.vendor_price_kobo == 100_000
        with pytest.raises(ValidationException):  # every size needs a price
            await VendorService(db).create_product(user, CreateProductRequest(
                name="Oil", price_kobo=1, size_stock={"1L": 1, "2L": 1}, size_prices={"1L": 100},
            ))
        # Admin adds ₦200 to the cheapest; the same ₦200 goes on the 5KG.
        await AdminService(db).approve_product(str(p.id), 120_000)
        assert p.size_prices["1KG"]["price"] == 120_000
        assert p.size_prices["5KG"]["price"] == 470_000
        assert p.price_kobo == 120_000
        # A 2% discount comes off each, never below what the vendor is paid.
        await AdminService(db).approve_product(str(p.id), 120_000, "PERCENT", 2)
        assert p.size_prices["5KG"]["price"] == 460_600 and p.size_prices["5KG"]["shown"] == 470_000
        with pytest.raises(ValidationException):
            await AdminService(db).approve_product(str(p.id), 120_000, "PERCENT", 50)

    run(body)


def test_changing_a_size_price_sends_a_live_product_back_for_review() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        svc = VendorService(db)
        p = await svc.create_product(user, CreateProductRequest(
            name="Rice", price_kobo=1, size_stock={"1KG": 10, "5KG": 10}, size_prices={"1KG": 100, "5KG": 450},
        ))
        await AdminService(db).approve_product(str(p.id), 120)
        assert p.approval_status == "APPROVED"
        await svc.update_product(user, str(p.id), UpdateProductRequest(size_prices={"1KG": 100, "5KG": 450}))
        assert p.approval_status == "APPROVED"  # unchanged prices
        await svc.update_product(user, str(p.id), UpdateProductRequest(size_prices={"1KG": 100, "5KG": 500}))
        assert p.approval_status == "PENDING"

    run(body)
