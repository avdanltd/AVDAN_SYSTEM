"""Shoe sizes: which categories need them, and what a size label may look like."""

import re

_FOOTWEAR = re.compile(
    r"\b(shoes?|footwear|sneakers?|sandals?|slippers?|boots?|heels|loafers?|slides)\b", re.IGNORECASE
)
# Short labels such as "42", "42.5", "UK 9" or "XL". Short and plain on purpose: sizes are shown
# to customers without an admin approving them, so they must not be usable for free text.
_SIZE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ./-]{0,7}$")
MAX_SIZES = 40


def uses_sizes(*category_names: str | None) -> bool:
    """True for footwear: the category itself or its parent is named like footwear."""
    return any(name and _FOOTWEAR.search(name) for name in category_names)


def clean_sizes(values: list[str]) -> list[str]:
    """Trimmed, de-duplicated size labels in the order given. Raises ValueError for a bad one."""
    out: list[str] = []
    for raw in values:
        size = " ".join(str(raw).split()).upper()
        if not size:
            continue
        if not _SIZE.match(size):
            raise ValueError(f"'{raw}' is not a valid size. Use something short like 42 or UK 9.")
        if size not in out:
            out.append(size)
    if len(out) > MAX_SIZES:
        raise ValueError(f"At most {MAX_SIZES} sizes.")
    return out
