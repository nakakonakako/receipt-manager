"""Turn the printed receipt lines into the items the app records.

The rules are described in docs/spec-receipt-line-rules.md.
"""

import re
from collections import defaultdict
from dataclasses import dataclass, field

from app.schemas.receipt_extraction import (
    ExtractedLine,
    ExtractedReceipt,
    ReceiptExtraction,
)

FALLBACK_CATEGORY = "その他"
# Lines that belong to the whole receipt take the receipt's main category.
SHARED_SUB_CATEGORIES = {
    "item_discount": "値引き",
    "receipt_discount": "値引き",
    "points_payment": "ポイント利用",
    "fee": "手数料",
}


# The model sometimes leaves "x2" in the name even though it returns quantity.
PRINTED_QUANTITY = re.compile(r"\s*[x×✕*]\s*(\d+)\s*[個コ点]?$", re.IGNORECASE)

REDUCED_TAX_MARK = re.compile(r"^[*＊※\s]+")


@dataclass
class _Row:
    name: str
    price: int
    is_product: bool
    main_category: str
    sub_category: str
    search_tags: list[str] = field(default_factory=list)
    quantity: int = 1


def product_names(extraction: ReceiptExtraction) -> list[str]:
    """Names whose past categories may be reused. Discounts and fees are not."""
    names: dict[str, None] = {}
    for receipt in extraction.receipts:
        for line in receipt.lines:
            if line.line_type == "product" and line.amount != 0:
                name = _base_name(line)
                names[name] = None
                names[_labelled(name, line.quantity)] = None
    return list(names)


def build_receipts(
    extraction: ReceiptExtraction, learned: dict[str, dict]
) -> list[dict]:
    return [_build_receipt(receipt, learned) for receipt in extraction.receipts]


def _build_receipt(receipt: ExtractedReceipt, learned: dict[str, dict]) -> dict:
    rows: list[_Row] = []
    paid_total = receipt.total_amount
    line_above: _Row | None = None

    for line in receipt.lines:
        amount = abs(line.amount)
        if line.line_type == "product":
            line_above = _product_row(line, learned)
            rows.append(line_above)
            continue
        if line.line_type == "cancellation":
            if not _cancel(rows, line.item_name, amount):
                rows.append(_product_row(line, learned, price=-amount))
            line_above = None
            continue
        if (
            line.line_type == "item_discount"
            and line_above is not None
            and line_above.price >= amount
        ):
            line_above.price -= amount
            continue
        if line.line_type == "points_payment":
            paid_total -= amount
        rows.append(
            _Row(
                name=line.item_name,
                price=amount if line.line_type == "fee" else -amount,
                is_product=False,
                main_category=FALLBACK_CATEGORY,
                sub_category=SHARED_SUB_CATEGORIES[line.line_type],
            )
        )

    rows = [row for row in rows if row.price != 0]
    main_category = _largest_category(rows)
    for row in rows:
        if not row.is_product:
            row.main_category = main_category

    return {
        "purchase_date": receipt.purchase_date,
        "store_name": receipt.store_name,
        "items": [
            {
                "item_name": _labelled(row.name, row.quantity),
                "price": row.price,
                "main_category": row.main_category,
                "sub_category": row.sub_category,
                "search_tags": row.search_tags,
            }
            for row in rows
        ],
        "total_amount": paid_total,
        "tax_amount": receipt.added_tax_amount,
        "payment_method": receipt.payment_method,
    }


def _base_name(line: ExtractedLine) -> str:
    name = REDUCED_TAX_MARK.sub("", line.item_name) or line.item_name
    printed = PRINTED_QUANTITY.search(name)
    if printed and int(printed[1]) == line.quantity:
        return name[: printed.start()] or name
    return name


def _labelled(name: str, quantity: int) -> str:
    """Show that the price covers several units. The DB has no quantity column."""
    return f"{name} ×{quantity}" if quantity > 1 else name


def _product_row(
    line: ExtractedLine, learned: dict[str, dict], price: int | None = None
) -> _Row:
    name = _base_name(line)
    past = learned.get(_labelled(name, line.quantity)) or learned.get(name) or {}
    return _Row(
        name=name,
        price=line.amount if price is None else price,
        is_product=True,
        main_category=past.get("main_category") or line.main_category,
        sub_category=past.get("sub_category") or line.sub_category,
        search_tags=line.search_tags,
        quantity=max(line.quantity, 1),
    )


def _cancel(rows: list[_Row], name: str, amount: int) -> bool:
    """Take a cancelled product off the list. False when nothing matches."""
    candidates = [
        row for row in reversed(rows) if row.is_product and row.price >= amount > 0
    ]
    named = [
        row for row in candidates if name and (name in row.name or row.name in name)
    ]
    same_price = [row for row in candidates if row.price == amount]
    target = next(
        (row for row in named if row.price == amount),
        next(iter(named or same_price), None),
    )
    if target is None:
        return False
    # 2個のうち1個だけの取り消しでは、残りの金額と個数にする
    remaining, remainder = divmod(
        (target.price - amount) * target.quantity, target.price
    )
    if remainder == 0:
        target.quantity = remaining
    target.price -= amount
    return True


def _largest_category(rows: list[_Row]) -> str:
    totals: dict[str, int] = defaultdict(int)
    for row in rows:
        if row.is_product:
            totals[row.main_category] += row.price
    return max(totals, key=totals.__getitem__) if totals else FALLBACK_CATEGORY
