import io

from PIL import Image

from core.images import MAX_SIDE, shrink_image
from services.storage.service import key_for_url, public_url_for


def _jpeg(size: tuple[int, int], orientation: int | None = None) -> bytes:
    image = Image.effect_noise(size, 40).convert("RGB")
    exif = Image.Exif()
    if orientation:
        exif[0x0112] = orientation
    out = io.BytesIO()
    image.save(out, "JPEG", quality=95, exif=exif)
    return out.getvalue()


def test_large_photo_is_shrunk_and_stays_upright() -> None:
    result = shrink_image(_jpeg((3000, 2400), orientation=6))  # shot sideways on a phone
    assert result is not None
    body, content_type = result
    with Image.open(io.BytesIO(body)) as image:
        assert content_type == "image/jpeg" and image.size == (1600, MAX_SIDE)


def test_small_photo_is_left_alone() -> None:
    assert shrink_image(_jpeg((600, 800))) is None


def test_only_our_public_photos_are_touched() -> None:
    assert key_for_url(public_url_for("products/a.jpg")) == "products/a.jpg"
    assert key_for_url(public_url_for("qa-evidence/x/a.jpg")) is None
    assert key_for_url("https://example.com/products/a.jpg") is None
