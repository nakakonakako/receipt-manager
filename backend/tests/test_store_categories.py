import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app import main
from app.services.ai_usage import ModelResult, TokenUsage
from app.services.store_names import normalize_store_name
from app.services.supabase_service import SupabaseService
from fastapi.testclient import TestClient

from tests.support_ai_quota import ensure_user_id, install_granting_quota

USAGE = TokenUsage(True, 10, 5, 0)


def gemini_answer(*categories):
    stores = [
        {"number": number, "main_category": category}
        for number, category in enumerate(categories, 1)
    ]
    return ModelResult({"stores": stores}, USAGE)


class StoreNameTests(unittest.TestCase):
    def test_only_width_and_spacing_are_unified(self):
        self.assertEqual(normalize_store_name(" ｱｵﾊﾞ　電力  ＡＢＣ "), "アオバ 電力 ABC")
        self.assertNotEqual(normalize_store_name("abc"), normalize_store_name("ABC"))
        self.assertEqual(normalize_store_name(None), "")
        self.assertEqual(len(normalize_store_name("店" * 300)), 200)


class FakeQuery:
    def __init__(self, rows, written):
        self.rows = rows
        self.written = written

    def select(self, *_args, **_kwargs):
        return self

    order = gte = lte = select

    def range(self, start, end):
        self.rows = self.rows[start : end + 1]
        return self

    def upsert(self, rows, **options):
        self.written.append((rows, options))
        return self

    def execute(self):
        return SimpleNamespace(data=self.rows, count=len(self.rows))


class StoreCategoryServiceTests(unittest.TestCase):
    def service(self, **tables):
        self.written = []
        service = SupabaseService.__new__(SupabaseService)
        service.user_id = "user-1"
        service.client = SimpleNamespace(
            table=lambda name: FakeQuery(tables.get(name, []), self.written)
        )
        return service

    def test_unsorted_stores_are_distinct_and_exclude_known_ones(self):
        service = self.service(
            csv_transactions=[
                {"store": name}
                for name in ["新しい店", "ＡＢＣ", "", None, "ABC", "電力", "通販"]
            ],
            receipt_store_categories=[
                {"store_name": "電力", "main_category": "水道・光熱"},
                {"store_name": "通販", "main_category": None},
            ],
        )
        self.assertEqual(service.get_unsorted_stores(), ["新しい店", "ABC"])

    def test_transactions_carry_the_category_only_once_it_is_decided(self):
        service = self.service(
            csv_transactions=[
                {"store": name} for name in ["電　力", "通販", "新しい店", ""]
            ],
            receipt_store_categories=[
                {"store_name": "電 力", "main_category": "水道・光熱"},
                {"store_name": "通販", "main_category": None},
            ],
        )
        rows = service.get_transactions_by_month("2026-12")["csv_transactions"]
        self.assertEqual(rows[0]["store_category"], "水道・光熱")
        self.assertIsNone(rows[1]["store_category"])
        self.assertNotIn("store_category", rows[2])
        # 名前のない明細は分類できないので、AIに聞く対象にもしない
        self.assertIsNone(rows[3]["store_category"])

    def test_ai_answers_never_replace_rows_but_manual_ones_do(self):
        service = self.service()
        service.add_sorted_stores({"電力": "水道・光熱", "通販": None})
        service.set_store_category("通販", "日用品")
        (ai_rows, ai_options), (manual_row, manual_options) = self.written
        self.assertEqual(
            [row["main_category"] for row in ai_rows], ["水道・光熱", None]
        )
        self.assertTrue(all("is_manual" not in row for row in ai_rows))
        self.assertEqual(
            ai_options,
            {"on_conflict": "user_id,store_name", "ignore_duplicates": True},
        )
        self.assertTrue(manual_row["is_manual"])
        self.assertEqual(manual_options, {"on_conflict": "user_id,store_name"})


class StoreCategoryApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.quota = install_granting_quota(self)
        self.service = ensure_user_id(Mock())
        main.app.dependency_overrides[main.get_supabase_service] = lambda: self.service
        self.addCleanup(main.app.dependency_overrides.clear)

    def sort(self, stores, answer):
        self.service.get_unsorted_stores.return_value = stores
        with patch.object(
            main.gemini_service, "sort_stores", return_value=answer
        ) as model:
            response = self.client.post("/sort_stores")
        self.model = model
        return response

    def test_sorts_one_batch_and_reports_the_rest(self):
        stores = [f"店{number}" for number in range(130)]
        response = self.sort(stores, gemini_answer("食費", *["不明"] * 99))
        self.assertEqual(response.json(), {"remaining": 30})
        self.model.assert_called_once_with(stores[:100])
        saved = self.service.add_sorted_stores.call_args.args[0]
        self.assertEqual(list(saved), stores[:100])
        self.assertEqual((saved["店0"], saved["店1"]), ("食費", None))
        self.assertEqual(self.quota.claim_calls[0][2], "store_category")
        self.assertTrue(self.quota.finish_calls[0][1])

    def test_nothing_new_uses_no_ai(self):
        response = self.sort([], None)
        self.assertEqual(response.json(), {"remaining": 0})
        self.model.assert_not_called()
        self.assertEqual(self.quota.claim_calls, [])

    def test_incomplete_or_unknown_answers_are_not_saved(self):
        repeated = ModelResult(
            {"stores": [{"number": 1, "main_category": "食費"}] * 2}, USAGE
        )
        for answer in (gemini_answer("食費"), gemini_answer("食費", "宇宙"), repeated):
            with self.subTest(answer=answer):
                self.assertEqual(self.sort(["甲", "乙"], answer).status_code, 500)
                self.service.add_sorted_stores.assert_not_called()
                # 使ったトークンは記録する
                self.assertEqual(self.quota.finish_calls[-1][1:4], (False, True, 10))

    def test_limit_is_reported_without_calling_the_model(self):
        self.quota.claim_outcome = "rejected"
        self.quota.reject_reason = "daily_limit_user"
        self.assertEqual(self.sort(["甲"], None).status_code, 429)
        self.model.assert_not_called()

    def test_manual_choice_is_validated_and_normalized(self):
        def put(store, category):
            body = {"store": store, "main_category": category}
            return self.client.put("/store_categories", json=body).status_code

        self.assertEqual(put("Ａ　店", "水道・光熱"), 200)
        self.service.set_store_category.assert_called_with("A 店", "水道・光熱")
        self.assertEqual(put("A店", None), 200)
        self.service.set_store_category.reset_mock()
        for store, category in (("A店", "不明"), ("", "食費"), ("　", "食費")):
            self.assertEqual(put(store, category), 422)
        self.service.set_store_category.assert_not_called()
