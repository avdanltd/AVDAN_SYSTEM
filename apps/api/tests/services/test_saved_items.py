"""Wishlist and followed stores live on the account, so web and apps agree."""
import uuid

import pytest

from core.exceptions import NotFoundException, ValidationException
from services.saved.service import SavedService
from services.vendor.models import Product
from tests.services.test_account_deletion import _user, _vendor
from tests.services.test_admin_attention import run


async def _product(db, vendor):  # type: ignore[no-untyped-def]
    p = Product(vendor_id=vendor.id, name=f"P{uuid.uuid4().hex[:5]}", price_kobo=1000, vendor_price_kobo=900)
    db.add(p)
    await db.flush()
    return p


def test_merge_adds_device_lists_to_the_account_and_is_repeatable() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        c = await _user(db, "customer")
        _, v1 = await _vendor(db)
        _, v2 = await _vendor(db)
        p = await _product(db, v1)
        svc = SavedService(db)
        uid = str(c.id)

        await svc.add(uid, "vendor", str(v1.id))  # already followed on the website
        got = await svc.merge(uid, [str(p.id), str(uuid.uuid4()), "not-a-uuid"], [str(v2.id), str(v1.id)])
        assert got["products"] == [str(p.id)]  # junk and unknown ids dropped
        assert set(got["vendors"]) == {str(v1.id), str(v2.id)}  # union, no duplicate
        again = await svc.merge(uid, [str(p.id)], [str(v2.id)])
        assert again == got  # merging twice changes nothing
    run(body)


def test_add_remove_are_idempotent_and_private_per_customer() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        a, b = await _user(db, "customer"), await _user(db, "customer")
        _, v = await _vendor(db)
        svc = SavedService(db)
        await svc.add(str(a.id), "vendor", str(v.id))
        await svc.add(str(a.id), "vendor", str(v.id))
        assert (await svc.lists(str(a.id)))["vendors"] == [str(v.id)]
        assert (await svc.lists(str(b.id)))["vendors"] == []
        await svc.remove(str(a.id), "vendor", str(v.id))
        await svc.remove(str(a.id), "vendor", str(v.id))
        assert (await svc.lists(str(a.id)))["vendors"] == []

        with pytest.raises(NotFoundException):
            await svc.add(str(a.id), "product", str(uuid.uuid4()))
        with pytest.raises(ValidationException):
            await svc.add(str(a.id), "cart", str(v.id))
    run(body)
