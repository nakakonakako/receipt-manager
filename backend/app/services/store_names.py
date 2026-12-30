import unicodedata

# receipt_store_categories.store_name の上限と同じ
MAX_STORE_NAME_LENGTH = 200


def normalize_store_name(name: str | None) -> str:
    """明細の支払い先を、分類の対応表で使う名前にそろえる（全角・半角と空白の違いだけ）。"""
    normalized = " ".join(unicodedata.normalize("NFKC", name or "").split())
    return normalized[:MAX_STORE_NAME_LENGTH].strip()
