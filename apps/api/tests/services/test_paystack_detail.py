import httpx
import pytest

from services.payment.providers.paystack import _paystack_detail


@pytest.mark.parametrize(
    ("body", "shown"),
    [
        ({"message": "Could not resolve account name", "code": "unknown"}, "Could not resolve account name"),
        ({"message": "Your balance is not enough", "code": "insufficient_balance"}, "Your balance is not enough (insufficient_balance)"),
        ({"message": "Invalid key"}, "Invalid key"),
    ],
)
def test_placeholder_code_is_not_shown(body: dict[str, str], shown: str) -> None:
    assert _paystack_detail(httpx.Response(422, json=body)) == shown
