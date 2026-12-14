"""Shrink the photos already uploaded. Originals are kept under `originals/` in the bucket.

    python scripts/shrink_images.py            # report only
    python scripts/shrink_images.py --apply    # replace
"""
import asyncio
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from sqlalchemy import select  # noqa: E402

import services.auth.models  # noqa: E402, F401
import services.categories.models  # noqa: E402, F401
from core.database import AsyncSessionLocal  # noqa: E402
from services.vendor.models import Product, Vendor  # noqa: E402
from workers.tasks.images import shrink_url  # noqa: E402


async def main(apply: bool) -> None:
    async with AsyncSessionLocal() as db:
        urls = [u for (images,) in await db.execute(select(Product.image_urls)) for u in images or []]
        urls += [u for (u,) in await db.execute(select(Vendor.logo_url)) if u]
    urls = list(dict.fromkeys(urls))
    done = failed = before = after = 0
    for url in urls:
        try:
            sizes = await shrink_url(url, apply=apply)
        except Exception as exc:
            failed += 1
            print(f"failed {url}: {exc}")
            continue
        if sizes:
            done, before, after = done + 1, before + sizes[0], after + sizes[1]
    verb = "shrunk" if apply else "would shrink"
    print(f"{len(urls)} photos, {verb} {done}: {before / 1e6:.1f} MB -> {after / 1e6:.1f} MB, {failed} failed")


if __name__ == "__main__":
    asyncio.run(main("--apply" in sys.argv))
