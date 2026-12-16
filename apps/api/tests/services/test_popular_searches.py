"""Popular searches: counted per different person, only for submitted searches with results."""
from __future__ import annotations

import asyncio
import uuid

import pytest
import redis.asyncio as aioredis

from services.search.popular import MIN_SEARCHERS, normalize_term
from services.search.service import SearchService
from tests.conftest import TEST_REDIS_URL


def _flush() -> None:
    async def run() -> None:
        r = aioredis.Redis.from_url(TEST_REDIS_URL)
        keys = await r.keys("search:*")
        if keys:
            await r.delete(*keys)
        await r.aclose()

    asyncio.run(run())


@pytest.fixture(autouse=True)
def clean(monkeypatch: pytest.MonkeyPatch):  # type: ignore[no-untyped-def]
    """Every search "finds" something unless its text says otherwise."""

    async def products(self, query: str, limit: int = 20) -> list[object]:  # type: ignore[no-untyped-def]
        return []

    async def vendors(self, query: str, limit: int = 20) -> list[object]:  # type: ignore[no-untyped-def]
        return []

    monkeypatch.setattr(SearchService, "search_products", products)
    monkeypatch.setattr(SearchService, "search_vendors", vendors)
    _flush()
    yield
    _flush()


def _with_results(monkeypatch: pytest.MonkeyPatch) -> None:
    async def products(self, query: str, limit: int = 20) -> list[object]:  # type: ignore[no-untyped-def]
        return ["hit"]

    monkeypatch.setattr(SearchService, "search_products", products)
    monkeypatch.setattr("services.search.router._public_product_response", lambda _p: _product())


def _product():  # type: ignore[no-untyped-def]
    from services.vendor.schemas import PublicProductResponse

    return PublicProductResponse.model_construct(id=str(uuid.uuid4()))


def _search(client, q: str, ip: str, submitted: bool = True) -> None:  # type: ignore[no-untyped-def]
    res = client.get(
        "/search",
        params={"q": q, "type": "products", "submitted": str(submitted).lower()},
        headers={"x-real-ip": ip},
    )
    assert res.status_code == 200, res.text


def _terms(client) -> list[str]:  # type: ignore[no-untyped-def]
    res = client.get("/search/popular")
    assert res.status_code == 200
    return res.json()["terms"]


def test_empty_until_enough_different_people_search(client, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _with_results(monkeypatch)
    assert _terms(client) == []
    for _ in range(MIN_SEARCHERS * 2):  # one person, many times
        _search(client, "Running Shoes", "10.0.0.1")
    assert _terms(client) == []
    for n in range(2, MIN_SEARCHERS):
        _search(client, "  running   SHOES ", f"10.0.0.{n}")
    assert _terms(client) == []
    _search(client, "running shoes", f"10.0.0.{MIN_SEARCHERS}")
    assert _terms(client) == ["running shoes"]


def test_keystrokes_and_empty_results_are_not_counted(client, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    for n in range(MIN_SEARCHERS):
        _search(client, "nothing here", f"10.0.1.{n}")  # no results
    _with_results(monkeypatch)
    for n in range(MIN_SEARCHERS):
        _search(client, "sho", f"10.0.2.{n}", submitted=False)
    assert _terms(client) == []


@pytest.mark.parametrize(
    "query",
    [
        "ada@example.com",
        "ada at example.com @ada",
        "0803 123 4567",
        "+234-803-123-4567",
        "http://example.com/x",
        "www.example.com",
        "a",
        "x" * 41,
        "one two three four five six",
        "under_score",
    ],
)
def test_personal_or_odd_queries_are_never_counted(query: str) -> None:
    assert normalize_term(query) is None


def test_normalisation_keeps_ordinary_product_searches() -> None:
    assert normalize_term("  iPhone 15  Pro ") == "iphone 15 pro"
    assert normalize_term("men's shoes.") == "men's shoes"
    assert normalize_term("Ankara & lace, 6 yards") == "ankara & lace, 6 yards"
