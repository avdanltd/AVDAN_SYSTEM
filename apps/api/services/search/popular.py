"""Popular searches, built only from real searches that returned something.

A term is shown only once MIN_SEARCHERS different people have searched it in the same week, so one
person's query never appears. Anything that looks like personal data is never stored at all.
Searchers are kept as keyed hashes of their address, and every key expires after two weeks.
"""
from __future__ import annotations

import hashlib
import hmac
import re
import unicodedata
from datetime import UTC, datetime, timedelta

import redis.asyncio as aioredis

from core.config import settings

MIN_SEARCHERS = 5
MAX_TERMS = 8
MIN_LENGTH = 2
MAX_LENGTH = 40
MAX_WORDS = 5
# An order number, account number or phone number; product searches rarely carry this many digits.
MAX_DIGITS = 6
_TTL_SECONDS = 15 * 24 * 60 * 60

# Letters, digits, spaces and the little punctuation product names use. No "@", "_", "/" or ":".
_ALLOWED = re.compile(r"(?:[^\W_]|[ '&.,+-])+")


def normalize_term(query: str) -> str | None:
    """The form a query is counted under, or None if it must not be counted."""
    term = " ".join(unicodedata.normalize("NFKC", query).casefold().split()).strip(" '&.,+-")
    if not MIN_LENGTH <= len(term) <= MAX_LENGTH or len(term.split()) > MAX_WORDS:
        return None
    if not _ALLOWED.fullmatch(term) or term.startswith("www."):
        return None
    if sum(c.isdigit() for c in term) > MAX_DIGITS:
        return None
    return term


def _week(moment: datetime) -> str:
    year, week, _ = moment.isocalendar()
    return f"{year}-{week:02d}"


async def record_search(redis: aioredis.Redis, query: str, searcher: str) -> None:  # type: ignore[type-arg]
    term = normalize_term(query)
    if term is None:
        return
    week = _week(datetime.now(UTC))
    who = hmac.new(settings.secret_key.encode(), searcher.encode(), hashlib.sha256).hexdigest()[:24]
    who_key = f"search:who:{week}:{term}"
    if not await redis.sadd(who_key, who):
        return  # this person already counts for this term this week
    await redis.expire(who_key, _TTL_SECONDS)
    counts_key = f"search:popular:{week}"
    await redis.zincrby(counts_key, 1, term)
    await redis.expire(counts_key, _TTL_SECONDS)


async def popular_terms(redis: aioredis.Redis) -> list[str]:  # type: ignore[type-arg]
    """Best terms of this week and last week (so Monday morning is not empty)."""
    now = datetime.now(UTC)
    best: dict[str, float] = {}
    for moment in (now, now - timedelta(days=7)):
        rows = await redis.zrevrangebyscore(
            f"search:popular:{_week(moment)}", "+inf", MIN_SEARCHERS,
            start=0, num=MAX_TERMS, withscores=True,
        )
        for term, score in rows:
            best[term] = max(score, best.get(term, 0))
    return [t for t, _ in sorted(best.items(), key=lambda kv: (-kv[1], kv[0]))][:MAX_TERMS]
