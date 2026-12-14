"""Shrinking uploaded photos without visibly losing quality."""
from __future__ import annotations

import io

from PIL import Image, ImageOps

# Sharper than any phone screen shows a product at, while a camera photo drops to a fraction
# of its size.
MAX_SIDE = 2000
JPEG_QUALITY = 88
# Below this a photo that already fits is left exactly as it is.
SMALL_ENOUGH_BYTES = 600_000

_FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}


def shrink_image(data: bytes) -> tuple[bytes, str] | None:
    """The smaller image and its content type, or None to keep the original."""
    with Image.open(io.BytesIO(data)) as image:
        fmt = image.format
        if fmt not in _FORMATS or getattr(image, "is_animated", False):
            return None
        oversized = max(image.size) > MAX_SIDE
        if not oversized and len(data) <= SMALL_ENOUGH_BYTES:
            return None
        icc = image.info.get("icc_profile")
        if oversized:
            # Lets the JPEG decoder work at a reduced scale, so a 28 MP photo needs far less memory.
            image.draft(image.mode, (MAX_SIDE, MAX_SIDE))
        # Phones store the rotation as a tag; apply it, since the tag is not carried over.
        result = ImageOps.exif_transpose(image)
        result.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        options: dict = {"icc_profile": icc} if icc else {}
        if fmt == "JPEG":
            options.update(quality=JPEG_QUALITY, optimize=True, progressive=True)
        elif fmt == "WEBP":
            options.update(quality=JPEG_QUALITY)
        else:
            options.update(optimize=True)
        result.save(out, fmt, **options)

    body = out.getvalue()
    # Re-encoding a photo that already fits is only worth it for a real saving.
    if not oversized and len(body) > len(data) * 0.8:
        return None
    return body, _FORMATS[fmt]
