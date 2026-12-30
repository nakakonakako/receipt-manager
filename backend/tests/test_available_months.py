import datetime
import unittest
from types import SimpleNamespace

from app.services.supabase_service import READ_ALL_PAGE_SIZE, SupabaseService


class FakeQuery:
    def __init__(self, rows, max_rows, ranges):
        self.rows = rows
        self.max_rows = max_rows
        self.ranges = ranges

    def select(self, _columns, count=None):
        assert count == "exact"
        return self

    def order(self, _column, desc=False):
        return self

    def range(self, start, end):
        self.start = start
        self.end = end
        return self

    def execute(self):
        self.ranges.append((self.start, self.end))
        end = min(self.end + 1, self.start + self.max_rows)
        return SimpleNamespace(data=self.rows[self.start : end], count=len(self.rows))


class AvailableMonthsTests(unittest.TestCase):
    def get_months(self, receipts, statements, max_rows=1_000):
        tables = {"receipts": receipts, "csv_transactions": statements}
        self.ranges = {name: [] for name in tables}
        service = SupabaseService.__new__(SupabaseService)
        service.client = SimpleNamespace(
            table=lambda name: FakeQuery(tables[name], max_rows, self.ranges[name])
        )
        return service.get_available_months()

    def test_every_month_of_several_years_is_listed(self):
        months = [
            f"{year}-{month:02d}"
            for year in range(2021, 2027)
            for month in range(1, 13)
        ]
        rows = [{"date": f"{month}-15"} for month in months for _ in range(50)]
        self.assertGreater(len(rows), READ_ALL_PAGE_SIZE)
        # Supabase側の上限が、1回に頼む件数より大きくても小さくても欠けない
        for max_rows in (5_000, 1_000, 300):
            with self.subTest(max_rows=max_rows):
                result = self.get_months(rows, rows, max_rows)
                self.assertEqual(result["receipts"], months[::-1])
                self.assertEqual(result["csv"], months[::-1])

    def test_a_single_page_is_read_once(self):
        result = self.get_months(
            [{"date": "2026-10-01"}, {"date": None}], [{"date": "2026-11-30"}]
        )
        self.assertEqual(result, {"receipts": ["2026-10"], "csv": ["2026-11"]})
        self.assertEqual(self.ranges["receipts"], [(0, READ_ALL_PAGE_SIZE - 1)])
        self.assertEqual(self.ranges["csv_transactions"], [(0, READ_ALL_PAGE_SIZE - 1)])

    def test_no_data_shows_the_current_month(self):
        current = datetime.date.today().strftime("%Y-%m")
        self.assertEqual(
            self.get_months([], []), {"receipts": [current], "csv": [current]}
        )
