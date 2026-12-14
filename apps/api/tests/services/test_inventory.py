"""Stock edits, units sold, and hiding sold-out products."""
import pytest

from core.exceptions import NotFoundException, ValidationException
from services.vendor.schemas import CreateProductRequest, UpdateProductStockRequest
from services.vendor.service import VendorService
from tests.services.test_admin_attention import run
from tests.services.test_pricing_models import _vendor


async def _live_product(db, user, **fields):  # type: ignore[no-untyped-def]
    product = await VendorService(db).create_product(user, CreateProductRequest(price_kobo=1000, **fields))
    product.approval_status = "APPROVED"
    vendor = await VendorService(db).get_or_create_vendor_for_user(user)
    vendor.status = "active"
    await db.flush()
    return product, vendor


def test_sold_out_products_are_hidden_until_restocked() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        svc = VendorService(db)
        product, vendor = await _live_product(db, user, name="Kettle", stock_qty=2)

        async def listed() -> bool:
            items, _ = await svc.list_products(1, 20, vendor_id=str(vendor.id))
            return any(p.id == product.id for p in items)

        assert await listed()
        await svc.set_product_stock(user, str(product.id), UpdateProductStockRequest(stock_qty=0))
        await db.flush()
        assert not await listed()
        with pytest.raises(NotFoundException):
            await svc.get_product_by_id(str(product.id))
        await svc.set_product_stock(user, str(product.id), UpdateProductStockRequest(stock_qty=4))
        await db.flush()
        assert await listed()
        assert product.approval_status == "APPROVED"  # stock never needs review

    run(body)


def test_sized_product_stock_is_set_per_size() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        user = await _vendor(db)
        svc = VendorService(db)
        product, _ = await _live_product(db, user, name="Shoe", size_stock={"40": 1})
        with pytest.raises(ValidationException):
            await svc.set_product_stock(user, str(product.id), UpdateProductStockRequest(stock_qty=9))
        await svc.set_product_stock(user, str(product.id), UpdateProductStockRequest(size_stock={"40": 2, "41": 3}))
        assert product.stock_qty == 5 and product.approval_status == "APPROVED"

    run(body)
