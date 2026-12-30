import unittest

from app.schemas.receipt_extraction import ReceiptExtraction
from app.services.receipt_rules import build_receipts, product_names


def line(line_type, item_name, amount, main_category="食費", **extra):
    return {
        "line_type": line_type,
        "item_name": item_name,
        "quantity": 1,
        "amount": amount,
        "main_category": main_category,
        "sub_category": "細目",
        "search_tags": [],
        **extra,
    }


def extraction(lines, total, tax=0):
    return ReceiptExtraction.model_validate(
        {
            "receipts": [
                {
                    "purchase_date": "2026-12-20",
                    "store_name": "店",
                    "lines": lines,
                    "added_tax_amount": tax,
                    "total_amount": total,
                    "payment_method": "cash",
                }
            ]
        }
    )


class ReceiptRulesTests(unittest.TestCase):
    def build(self, lines, total, tax=0, learned=None):
        receipt = build_receipts(extraction(lines, total, tax), learned or {})[0]
        prices = [(item["item_name"], item["price"]) for item in receipt["items"]]
        return receipt, prices

    def assert_balanced(self, receipt):
        items = sum(item["price"] for item in receipt["items"])
        self.assertEqual(items + receipt["tax_amount"], receipt["total_amount"])

    def test_zero_yen_lines_are_dropped_and_paid_bags_stay(self):
        receipt, prices = self.build(
            [
                line("product", "手提げ袋", 0),
                line("product", "ラーメン", 900),
                line("product", "大盛", 0),
                line("product", "レジ袋", 5, "日用品"),
            ],
            905,
        )
        self.assertEqual(prices, [("ラーメン", 900), ("レジ袋", 5)])
        self.assert_balanced(receipt)

    def test_item_discount_is_netted_whatever_sign_is_printed(self):
        for printed in (120, -120):
            with self.subTest(printed=printed):
                receipt, prices = self.build(
                    [
                        line("product", "鶏肉", 598),
                        line("item_discount", "割引 20%", printed),
                    ],
                    516,
                    tax=38,
                )
                self.assertEqual(prices, [("鶏肉", 478)])
                self.assert_balanced(receipt)

    def test_item_discount_without_a_product_above_becomes_its_own_line(self):
        for above in ([], [line("product", "袋", 0)], [line("product", "飴", 30)]):
            with self.subTest(above=above):
                _, prices = self.build(
                    [*above, line("item_discount", "値引", -50)], 100
                )
                self.assertEqual(prices[-1], ("値引", -50))

    def test_receipt_discount_and_fee_take_the_largest_category(self):
        receipt, prices = self.build(
            [
                line("product", "お茶", 100, "食費"),
                line("product", "シャンプー", 780, "日用品"),
                line("receipt_discount", "クーポン", -97, "その他"),
                line("fee", "送料", 300, "その他"),
            ],
            1083,
        )
        self.assertEqual(prices[2:], [("クーポン", -97), ("送料", 300)])
        self.assertEqual(
            [(i["main_category"], i["sub_category"]) for i in receipt["items"][2:]],
            [("日用品", "値引き"), ("日用品", "手数料")],
        )
        self.assert_balanced(receipt)

    def test_points_payment_reduces_the_paid_total(self):
        receipt, prices = self.build(
            [
                line("product", "洗剤", 881, "日用品"),
                line("points_payment", "ポイント利用", -200),
            ],
            969,
            tax=88,
        )
        self.assertEqual(receipt["total_amount"], 769)
        self.assertEqual(prices[-1], ("ポイント利用", -200))
        self.assert_balanced(receipt)

    def test_cancelled_product_is_removed(self):
        _, prices = self.build(
            [
                line("product", "パーカー", 990),
                line("product", "靴下", 990),
                line("cancellation", "*取消* 靴下", -990),
            ],
            990,
        )
        self.assertEqual(prices, [("パーカー", 990)])

    def test_partial_and_unmatched_cancellations_keep_the_sum(self):
        _, partial = self.build(
            [
                line("product", "卵", 600, quantity=3),
                line("cancellation", "卵", -200),
            ],
            400,
        )
        self.assertEqual(partial, [("卵 ×2", 400)])
        _, single = self.build(
            [
                line("product", "卵", 400, quantity=2),
                line("cancellation", "卵", -200),
            ],
            200,
        )
        self.assertEqual(single, [("卵", 200)])
        _, unmatched = self.build([line("cancellation", "返品", -500)], -500)
        self.assertEqual(unmatched, [("返品", -500)])

    def test_quantity_is_shown_in_the_name(self):
        for printed in ("ガム", "ガム x2", "ガム×2個"):
            with self.subTest(printed=printed):
                receipt, prices = self.build(
                    [line("product", printed, 1290, quantity=2)], 1290
                )
                self.assertEqual(prices, [("ガム ×2", 1290)])
                self.assert_balanced(receipt)

    def test_reduced_tax_mark_is_removed_from_the_name(self):
        for printed in ("*ガム", "※ ガム", "ガム"):
            with self.subTest(printed=printed):
                _, prices = self.build([line("product", printed, 100)], 100)
                self.assertEqual(prices, [("ガム", 100)])

    def test_numbers_in_a_product_name_are_not_quantities(self):
        for name in ("卵 10個入", "タオル 30×80", "ティッシュ5P"):
            with self.subTest(name=name):
                _, prices = self.build([line("product", name, 300)], 300)
                self.assertEqual(prices, [(name, 300)])

    def test_past_category_is_found_with_or_without_the_quantity(self):
        lines = [line("product", "ガム", 1290, quantity=2)]
        self.assertEqual(product_names(extraction(lines, 1290)), ["ガム", "ガム ×2"])
        past = {"main_category": "その他", "sub_category": "過去"}
        for saved_name in ("ガム", "ガム ×2"):
            with self.subTest(saved_name=saved_name):
                receipt, _ = self.build(lines, 1290, learned={saved_name: past})
                self.assertEqual(receipt["items"][0]["sub_category"], "過去")

    def test_past_categories_apply_only_to_products(self):
        lines = [
            line("product", "お茶", 100),
            line("receipt_discount", "値引", -10),
        ]
        past = {"main_category": "日用品", "sub_category": "過去"}
        receipt, _ = self.build(lines, 90, learned={"お茶": past, "値引": past})
        self.assertEqual(product_names(extraction(lines, 90)), ["お茶"])
        self.assertEqual(
            [i["sub_category"] for i in receipt["items"]], ["過去", "値引き"]
        )
        # 割引は、過去の分類を当てたあとの主な分類に合わせる
        self.assertEqual(receipt["items"][1]["main_category"], "日用品")


if __name__ == "__main__":
    unittest.main()
