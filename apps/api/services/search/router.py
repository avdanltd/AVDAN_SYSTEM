from __future__ import annotations

import logging
from typing import Literal

import redis.asyncio as aioredis
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.limiter import client_ip, limiter
from core.redis import get_redis
from services.search.popular import popular_terms, record_search
from services.search.service import SearchService
from services.vendor.router import _public_product_response, _vendor_response
from services.vendor.schemas import PublicProductResponse, VendorResponse

router = APIRouter()
logger = logging.getLogger(__name__)


class SearchResponse(BaseModel):
    query: str
    type: str
    products: list[PublicProductResponse]
    vendors: list[VendorResponse]


class PopularSearchesResponse(BaseModel):
    terms: list[str]


@router.get("/popular", response_model=PopularSearchesResponse)
@limiter.limit("30/minute")
async def popular(
    request: Request,
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> PopularSearchesResponse:
    """Public. Terms several different people have searched with results; empty until then."""
    return PopularSearchesResponse(terms=await popular_terms(redis))


@router.get("", response_model=SearchResponse)
async def search(
    request: Request,
    q: str = Query(min_length=1, max_length=200),
    type: Literal["all", "products", "vendors"] = Query(default="all"),
    limit: int = Query(default=20, ge=1, le=50),
    # True for a search the person actually made (not a keystroke in the suggestions box); only
    # these count towards popular searches.
    submitted: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> SearchResponse:
    svc = SearchService(db)

    products: list[PublicProductResponse] = []
    vendors: list[VendorResponse] = []

    if type in ("all", "products"):
        raw_products = await svc.search_products(q, limit=limit)
        products = [_public_product_response(p) for p in raw_products]

    if type in ("all", "vendors"):
        raw_vendors = await svc.search_vendors(q, limit=limit)
        vendors = [_vendor_response(v) for v in raw_vendors]

    if submitted and (products or vendors):
        try:
            await record_search(redis, q, client_ip(request))
        except Exception:  # counting is a nicety; the search itself must still answer
            logger.warning("Could not record a popular search", exc_info=True)

    return SearchResponse(query=q, type=type, products=products, vendors=vendors)
