"""Shrink uploaded product photos and store logos, keeping the original under `originals/`."""
from __future__ import annotations

import asyncio
import logging

from core.images import shrink_image
from services.storage.service import StorageService, key_for_url
from workers.celery_app import celery_app

logger = logging.getLogger(__name__)


async def shrink_url(url: str, apply: bool = True) -> tuple[int, int] | None:
    """(bytes before, bytes after) for a photo that was, or with apply=False would be, shrunk."""
    key = key_for_url(url)
    if key is None:
        return None
    storage = StorageService()
    original = await storage.get_object(key)
    smaller = await asyncio.to_thread(shrink_image, original)
    if smaller is None:
        return None
    body, content_type = smaller
    if apply:
        await storage.replace_object(key, body, content_type)
    return len(original), len(body)


async def _shrink(urls: list[str]) -> None:
    for url in urls:
        try:
            await shrink_url(url)
        except Exception as exc:  # one bad photo must not stop the rest
            logger.error("Shrinking %s failed: %s", url, exc)


@celery_app.task(name="workers.tasks.images.shrink_images")
def shrink_images(urls: list[str]) -> None:
    asyncio.run(_shrink(urls))


def queue_shrink(urls: list[str]) -> None:
    """Best effort: a photo left large is only slower, so never fail the request for it."""
    try:
        shrink_images.delay([u for u in urls if u])
    except Exception:
        logger.warning("Could not queue image shrinking")
