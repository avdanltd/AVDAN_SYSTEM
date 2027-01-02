"""A note that has to be written before a sensitive action goes ahead.

Use `Reason` as the type of a request field: the API then refuses an empty or too-short note (HTTP
422) before the action runs, so the rule can't be skipped by calling the endpoint directly."""
from typing import Annotated

from pydantic import StringConstraints

MIN_REASON = 3
MAX_REASON = 500

Reason = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=MIN_REASON, max_length=MAX_REASON),
]
