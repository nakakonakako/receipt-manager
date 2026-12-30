import unittest
from types import SimpleNamespace
from unittest.mock import Mock

from app import main
from app.schemas.csv import MAX_CSV_ROWS, ParsedCsvTransaction
from app.services.supabase_service import SupabaseService
from fastapi.testclient import TestClient


class FakeQuery:
    def __init__(self, rows, max_rows):
        self.rows = rows
        self.max_rows = max_rows

    def select(self, _columns, count=None):
        assert count == "exact"
        return self

    def gte(self, column, value):
        self.rows = [row for row in self.rows if row[column] >= value]
        return self

    def lte(self, column, value):
        self.rows = [row for row in self.rows if row[column] <= value]
        return self

    def order(self, _column):
        return self

    def range(self, start, end):
        self.start, self.end = start, end
        return self

    def execute(self):
        end = min(self.end + 1, self.start + self.max_rows)
        return SimpleNamespace(data=self.rows[self.start : end], count=len(self.rows))


def row(date, store="店", price=100):
    return {"date": date, "store": store, "price": price}


class RegisteredCsvRowsTests(unittest.TestCase):
    def find(self, saved, incoming, max_rows=1_000):
        service = SupabaseService.__new__(SupabaseService)
        service.client = SimpleNamespace(table=lambda _name: FakeQuery(saved, max_rows))
        return service.find_registered_csv_rows(
            [ParsedCsvTransaction(**item) for item in incoming]
        )

    def test_only_identical_rows_are_registered(self):
        saved = [row("2026-10-01"), row("2026-10-02")]
        incoming = [
            row("2026-10-01"),
            row("2026-10-01", store="別の店"),
            row("2026-10-02", price=101),
            row("2026-10-03"),
        ]
        self.assertEqual(self.find(saved, incoming), [True, False, False, False])
        self.assertEqual(self.find([], incoming), [False] * 4)
        self.assertEqual(self.find(saved, []), [])

    def test_repeated_purchases_are_compared_by_count(self):
        same = row("2026-10-01")
        self.assertEqual(self.find([same], [same, same]), [True, False])
        self.assertEqual(self.find([same] * 3, [same, same]), [True, True])
        # 初めて取り込むファイルの中の同じ行は、どちらも新しい
        self.assertEqual(self.find([], [same, same]), [False, False])

    def test_several_years_are_compared_past_the_row_limit(self):
        saved = [
            row(f"{year}-{month:02d}-{day:02d}", price=price)
            for year in range(2023, 2027)
            for month in range(1, 13)
            for day in range(1, 11)
            for price in range(1, 6)
        ]
        for max_rows in (1_000, 300):
            with self.subTest(max_rows=max_rows):
                incoming = [*saved, row("2026-12-31")]
                result = self.find(saved, incoming, max_rows)
                self.assertEqual(result, [True] * len(saved) + [False])

    def test_api_validates_the_rows(self):
        service = Mock()
        service.find_registered_csv_rows.return_value = [True]
        main.app.dependency_overrides[main.get_supabase_service] = lambda: service
        self.addCleanup(main.app.dependency_overrides.clear)
        client = TestClient(main.app)

        def post(rows):
            return client.post("/registered_csv_rows", json={"transactions": rows})

        self.assertEqual(post([row("2026-10-01")]).json(), {"registered": [True]})
        self.assertEqual(post([row("")]).status_code, 422)
        too_many = [row("2026-10-01")] * (MAX_CSV_ROWS + 1)
        self.assertEqual(post(too_many).status_code, 422)
        self.assertEqual(service.find_registered_csv_rows.call_count, 1)
        service.find_registered_csv_rows.side_effect = RuntimeError("secret")
        response = post([row("2026-10-01")])
        self.assertEqual(response.status_code, 500)
        self.assertNotIn("secret", response.text)
