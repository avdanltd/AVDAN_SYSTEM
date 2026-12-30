from pydantic import BaseModel, Field


class SavedLists(BaseModel):
    """Newest first. Ids only: the apps already know how to fetch products and stores by id."""

    products: list[str]
    vendors: list[str]


class MergeSavedRequest(BaseModel):
    """What this device held before sign-in; it is added to the account's lists, never replaces them."""

    products: list[str] = Field(default_factory=list, max_length=500)
    vendors: list[str] = Field(default_factory=list, max_length=500)
