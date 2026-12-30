"""What Gemini reads off a receipt, before the app's rules are applied.

The model only copies printed lines and labels each one. Netting discounts,
dropping zero-yen lines, and computing the paid total are done in
`app.services.receipt_rules`, so the result does not depend on model arithmetic.
"""

from typing import Literal

from pydantic import BaseModel, Field

MainCategory = Literal[
    "食費",
    "日用品",
    "交通・通信",
    "衣服・美容",
    "趣味・娯楽",
    "医療・健康",
    "住居・家具",
    "水道・光熱",
    "その他",
]

LineType = Literal[
    "product",
    "cancellation",
    "item_discount",
    "receipt_discount",
    "points_payment",
    "fee",
]


class ExtractedLine(BaseModel):
    line_type: LineType = Field(
        description=(
            "Kind of the printed line. "
            "'product': anything bought or handed over, including shopping bags (レジ袋, 手提げ袋), toppings, and options, even when it costs 0 yen. "
            "'cancellation': a line that voids or returns a product printed earlier (取消, 返品). "
            "'item_discount': a discount that applies only to the single product printed directly above it (e.g., '割引 20%', '30%引' under a product). "
            "'receipt_discount': any other discount printed before the final total, such as coupons, set or bundle discounts, and points deducted before 合計. "
            "'points_payment': points used to pay, printed AFTER 合計 (e.g., 'ポイント利用', 'ポイント支払'). "
            "'fee': service charge, late-night charge, delivery or shipping fee."
        )
    )
    item_name: str = Field(
        description="Name printed on the line. For 'cancellation', the name of the cancelled product without the cancel mark. DO NOT include the quantity or tax-rate marks such as '*', '※', '軽'."
    )
    quantity: int = Field(
        description="Number of units that the printed amount covers (e.g., 2 for '2コX単645' or 'x2'). Return 1 when no quantity is printed. DO NOT use the pack size in the product name (e.g., '10個入', '5P')."
    )
    amount: int = Field(
        description="Amount exactly as printed on this line, for the whole quantity. DO NOT calculate, add tax, or subtract discounts. Use 0 for free lines."
    )
    main_category: MainCategory = Field(description="Best matching category.")
    sub_category: str = Field(
        description="General sub-category of the item (e.g., '野菜', '肉類', '調味料', '洗剤', '食器', '文房具', 'スマホ周辺機器')."
    )
    search_tags: list[str] = Field(
        description="3 to 5 search keywords including general names, synonyms, and use cases (e.g., for 'ｻｰﾓｽ ﾏｸﾞ', use ['コップ', 'マグカップ', 'グラス', '水筒', '食器']). Empty for lines other than 'product'."
    )


class ExtractedReceipt(BaseModel):
    purchase_date: str = Field(description="Date of purchase in YYYY-MM-DD format")
    store_name: str = Field(description="Name of the store")
    lines: list[ExtractedLine] = Field(
        description=(
            "Every product, cancellation, discount, points payment, and fee line, in printed order. "
            "DO NOT include subtotal (小計), tax (外税/内税/消費税), total (合計), tender (現金, お預り, クレジット, 商品券), change (お釣り), "
            "or informational lines such as points earned, point balance, or point campaigns."
        )
    )
    added_tax_amount: int = Field(
        description="Sum of the consumption tax printed as added on top of the item prices (外税). Return 0 when the prices already include tax (内税, 内消費税, 税込)."
    )
    total_amount: int = Field(
        description="The value printed as the final total (合計, Total), tax included and BEFORE subtracting any 'points_payment' line. Extract it as printed. DO NOT calculate the sum of items."
    )
    payment_method: Literal["cash", "cashless", "unknown"] = Field(
        description="Return 'cash' if keywords like '現金', 'お預り', '釣銭' (Change) are present. Return 'cashless' if keywords like 'Credit', 'Card', 'PayPay', 'IC', 'Suica', 'iD', 'QuicPay' are present. Otherwise 'unknown'."
    )


class ReceiptExtraction(BaseModel):
    receipts: list[ExtractedReceipt]
