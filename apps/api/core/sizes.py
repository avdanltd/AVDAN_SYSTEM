"""Sizes for footwear and clothing: which categories use them, what a size label may look like,
and the order sizes are listed in."""

import re
from typing import Literal

SizeType = Literal["shoe", "clothing"]

_FOOTWEAR = re.compile(
    r"\b(shoes?|footwear|sneakers?|sandals?|slippers?|boots?|heels|loafers?|slides)\b", re.IGNORECASE
)
_CLOTHING = re.compile(
    r"\b(wears?|clothing|clothes|apparel|t-?shirts?|shirts?|dress|dresses|gowns?|trousers?|jeans|"
    r"shorts|skirts?|jackets?|hoodies?|sweaters?|underwear|activewear|sportswear|sleepwear|swimwear)\b",
    re.IGNORECASE,
)
# Short labels such as "42", "42.5", "UK 9" or "XXL". Short and plain on purpose: sizes are shown
# to customers without an admin approving them, so they must not be usable for free text.
_SIZE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ./-]{0,7}$")
_LETTERS = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "4XL", "5XL"]
MAX_SIZES = 40
MAX_PER_SIZE = 100_000


def size_type(*category_names: str | None) -> SizeType | None:
    """Which kind of sizes a category uses, judged by its own name and its parent's."""
    names = [n for n in category_names if n]
    if any(_FOOTWEAR.search(n) for n in names):
        return "shoe"
    if any(_CLOTHING.search(n) for n in names):
        return "clothing"
    return None


def clean_size(raw: str) -> str:
    """One size label, tidied. Empty string for blank input; ValueError for a bad one."""
    size = " ".join(str(raw).split()).upper()
    if size and not _SIZE.match(size):
        raise ValueError(f"'{raw}' is not a valid size. Use something short like 42, XL or UK 9.")
    return size


def _rank(size: str) -> tuple[int, float, str]:
    if size in _LETTERS:
        return (0, _LETTERS.index(size), "")
    try:
        return (1, float(size), "")
    except ValueError:
        return (2, 0, size)


def ordered(sizes: list[str]) -> list[str]:
    """XS to 5XL, then numbers ascending, then anything else alphabetically."""
    return sorted(sizes, key=_rank)


def clean_size_stock(values: dict[str, int]) -> dict[str, int]:
    """Units on the shelf per size. Labels that tidy to the same size are added together."""
    out: dict[str, int] = {}
    for raw, qty in values.items():
        size = clean_size(raw)
        if not size:
            continue
        if qty < 0 or qty > MAX_PER_SIZE:
            raise ValueError(f"Enter a quantity between 0 and {MAX_PER_SIZE} for size {size}.")
        out[size] = out.get(size, 0) + qty
    if len(out) > MAX_SIZES:
        raise ValueError(f"At most {MAX_SIZES} sizes.")
    return out
