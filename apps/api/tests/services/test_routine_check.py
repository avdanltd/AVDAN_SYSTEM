"""The vendor's daily routine check."""
from datetime import datetime, timedelta, timezone

import pytest

from core.exceptions import ValidationException
from services.vendor import routine_check as rc
from services.vendor.service import VendorService
from tests.services.test_admin_attention import run
from tests.services.test_pricing_models import _vendor


def test_due_until_confirmed_then_not_again_that_day() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        vendor = await VendorService(db).get_or_create_vendor_for_user(await _vendor(db))
        assert (await rc.status(db, vendor))["due"] is True
        with pytest.raises(ValidationException):
            rc.confirm(vendor, ["prices", "stock"])
        rc.confirm(vendor, list(rc.ITEMS))
        assert (await rc.status(db, vendor))["due"] is False

    run(body)


def test_snooze_puts_it_off_two_hours_and_a_new_day_brings_it_back() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        vendor = await VendorService(db).get_or_create_vendor_for_user(await _vendor(db))
        now = datetime.now(timezone.utc)
        rc.snooze(vendor)
        assert not rc.is_due(vendor, now)
        assert rc.is_due(vendor, now + timedelta(hours=2, minutes=1))
        rc.confirm(vendor, list(rc.ITEMS))
        assert rc.is_due(vendor, now + timedelta(hours=26))

    run(body)
