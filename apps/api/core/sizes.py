"""Options for a product: sizes for footwear and clothing, units such as 5kg or 2L, and colours.
Which categories use sizes, what a label may look like, and the order options are listed in.

A "size" here is any choice of size or unit. Stock for a product with colours is counted per
size and colour, under the key "size|colour" (either part may be empty)."""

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
_SIZE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ./-]{0,14}$")
_COLOUR = re.compile(r"^[A-Za-z][A-Za-z &/-]{0,19}$")
_AMOUNT = re.compile(r"^(\d+(?:\.\d+)?) ?(KG|G|L|ML)$")
_UNIT_BASE = {"G": 1, "KG": 1000, "ML": 1, "L": 1000}
MAX_COLOURS = 12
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
        raise ValueError(f"'{raw}' is not a valid size. Use something short like 42, XL, 5KG or 2L.")
    return size


def _rank(size: str) -> tuple[int, float, str]:
    if size in _LETTERS:
        return (0, _LETTERS.index(size), "")
    amount = _AMOUNT.match(size)
    if amount:  # 500ML before 1L, 250G before 1KG
        return (1, float(amount.group(1)) * _UNIT_BASE[amount.group(2)], size)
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


def clean_colour(raw: str) -> str:
    """One colour name, tidied ("dark  BLUE" becomes "Dark Blue"). Empty string for blank input."""
    colour = " ".join(str(raw).split()).title()
    if colour and not _COLOUR.match(colour):
        raise ValueError(f"'{raw}' is not a valid colour name. Use something short like Red or Navy Blue.")
    return colour


def clean_colours(values: list[str]) -> list[str]:
    out: list[str] = []
    for raw in values:
        colour = clean_colour(raw)
        if colour and colour.lower() not in {c.lower() for c in out}:
            out.append(colour)
    if len(out) > MAX_COLOURS:
        raise ValueError(f"At most {MAX_COLOURS} colours.")
    return out


def variant_key(size: str | None, colour: str | None) -> str:
    return f"{size or ''}|{colour or ''}"


def clean_variant_stock(values: dict[str, int]) -> dict[str, int]:
    """Units per "size|colour". Keys that tidy to the same pair are added together."""
    out: dict[str, int] = {}
    for raw, qty in values.items():
        size, _, colour = raw.partition("|")
        key = variant_key(clean_size(size), clean_colour(colour))
        if key == "|":
            continue
        if qty < 0 or qty > MAX_PER_SIZE:
            raise ValueError(f"Enter a quantity between 0 and {MAX_PER_SIZE}.")
        out[key] = out.get(key, 0) + qty
    if len(out) > MAX_SIZES * MAX_COLOURS:
        raise ValueError("Too many size and colour combinations.")
    return out
