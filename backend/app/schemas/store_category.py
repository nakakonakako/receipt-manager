from typing import Literal

from app.schemas.receipt_extraction import MainCategory
from pydantic import BaseModel, Field

UNKNOWN_CATEGORY = "不明"


class SortedStore(BaseModel):
    number: int = Field(description="Number of the payee in the input list.")
    main_category: Literal[MainCategory, "不明"] = Field(
        description="Best matching category, or '不明' if the name alone does not decide it."
    )


class SortedStores(BaseModel):
    """What Gemini returns for a numbered list of payees."""

    stores: list[SortedStore]


class StoreCategoryUpdate(BaseModel):
    store: str = Field(min_length=1, max_length=1_000)
    main_category: MainCategory | None
