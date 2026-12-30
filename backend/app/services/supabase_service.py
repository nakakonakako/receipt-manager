import calendar
import csv
import datetime
import io
import os
from collections import Counter, defaultdict

from supabase_auth.errors import AuthApiError, AuthInvalidJwtError
from app.schemas.csv import ParsedCsvTransaction
from app.schemas.receipt import ReceiptData
from app.services.store_names import normalize_store_name
from supabase import Client, create_client


class InvalidSupabaseTokenError(Exception):
    """Raised only when Supabase explicitly rejects the caller's token."""


INVALID_TOKEN_ERROR_CODES = {
    "bad_jwt",
    "invalid_jwt",
    "no_authorization",
    "session_not_found",
    "user_not_found",
}

SEARCH_DATA_MAX_ROWS = 2_000
SEARCH_DATA_MAX_CHARACTERS = 30_000
SEARCH_PAGE_SIZE = 100
REGISTERED_ROWS_PAGE_SIZE = 1_000
SEARCH_ITEM_PAGE_SIZE = 200
READ_ALL_PAGE_SIZE = 1_000
SEARCH_DATA_HEADER = "purchase_date,store_name,item_name,price,payment"
MONTHLY_TOTALS_HEADER = "month,total_spending"


class SearchDataLimitError(ValueError):
    """Raised when complete search data cannot fit the configured bounds."""


class SupabaseService:
    def __init__(self, token: str):
        url = os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL")
        key = os.environ.get("VITE_SUPABASE_PUBLISHABLE_KEY") or os.environ.get(
            "SUPABASE_KEY"
        )

        if not url or not key:
            raise RuntimeError("Supabase URL and key configuration is missing.")

        self.client: Client = create_client(url, key)

        self.client.options.headers.update({"Authorization": f"Bearer {token}"})

        try:
            user_response = self.client.auth.get_user(token)
        except AuthInvalidJwtError:
            raise InvalidSupabaseTokenError("Invalid Supabase token.") from None
        except AuthApiError as error:
            if error.status in (400, 401) and error.code in INVALID_TOKEN_ERROR_CODES:
                raise InvalidSupabaseTokenError("Invalid Supabase token.") from None
            raise

        if not user_response or not user_response.user:
            raise InvalidSupabaseTokenError("Invalid Supabase token.")
        self.user_id = user_response.user.id

    def add_receipt_data(self, receipt: ReceiptData) -> dict:
        parent_data = {
            "user_id": self.user_id,
            "date": receipt.purchase_date,
            "store_name": receipt.store_name,
            "total_amount": receipt.total_amount,
            "payment_method": receipt.payment_method,
        }

        parent_response = self.client.table("receipts").insert(parent_data).execute()

        if not parent_response.data:
            raise Exception("親レシートの保存に失敗しました。")

        receipt_id = parent_response.data[0]["id"]

        items_count = 0
        if receipt.items:
            items_data = [
                {
                    "receipt_id": receipt_id,
                    "user_id": self.user_id,
                    "item_name": item.item_name,
                    "price": item.price,
                    "main_category": getattr(item, "main_category", None),
                    "sub_category": getattr(item, "sub_category", None),
                    "search_tags": getattr(item, "search_tags", None),
                }
                for item in receipt.items
            ]

            child_response = (
                self.client.table("receipt_items").insert(items_data).execute()
            )
            items_count = len(child_response.data)

        return {
            "log_status": "saved to database",
            "receipt_id": receipt_id,
            "saved_items": items_count,
        }

    def add_csv_data(self, transactions: list[ParsedCsvTransaction]) -> dict:
        data = [
            {
                "user_id": self.user_id,
                "date": t.date,
                "store": t.store,
                "price": t.price,
            }
            for t in transactions
        ]

        response = self.client.table("csv_transactions").insert(data).execute()
        return {"total_added": len(response.data)}

    def find_registered_csv_rows(
        self, transactions: list[ParsedCsvTransaction]
    ) -> list[bool]:
        """日付・店名・金額が同じ明細がすでにある行を、登録済みの件数の分だけ True にする。

        同じ日に同じ店で同じ金額を2回使うこともあるので、有無ではなく件数で比べる。
        """
        if not transactions:
            return []
        dates = [t.date for t in transactions]
        registered = Counter()
        offset = 0
        while True:
            response = (
                self.client.table("csv_transactions")
                .select("date,store,price", count="exact")
                .gte("date", min(dates))
                .lte("date", max(dates))
                .order("date")
                .order("id")
                .range(offset, offset + REGISTERED_ROWS_PAGE_SIZE - 1)
                .execute()
            )
            rows = response.data or []
            registered.update((r["date"], r["store"], r["price"]) for r in rows)
            # 1回に返る件数の上限が小さくても飛ばさないよう、返った件数だけ進める
            offset += len(rows)
            if not rows or offset >= (response.count or 0):
                break

        result = []
        for t in transactions:
            key = (t.date, t.store, t.price)
            result.append(registered[key] > 0)
            registered[key] -= 1
        return result

    def update_receipt(self, receipt_id: str, receipt_data: dict) -> dict:
        parent_data = {
            "date": receipt_data.get("date"),
            "store_name": receipt_data.get("store_name"),
            "total_amount": receipt_data.get("total_amount"),
            "payment_method": receipt_data.get("payment_method", "unknown"),
        }
        # 古い画面からの保存では項目がないので、選んである値を消さない
        if "include_in_totals" in receipt_data:
            parent_data["include_in_totals"] = receipt_data["include_in_totals"]
        self.client.table("receipts").update(parent_data).eq("id", receipt_id).execute()

        self.client.table("receipt_items").delete().eq(
            "receipt_id", receipt_id
        ).execute()

        items = receipt_data.get("receipt_items", [])
        if items:
            items_data = [
                {
                    "receipt_id": receipt_id,
                    "user_id": self.user_id,
                    "item_name": item.get("item_name"),
                    "price": item.get("price"),
                    "main_category": item.get("main_category"),
                    "sub_category": item.get("sub_category"),
                    "search_tags": item.get("search_tags"),
                }
                for item in items
            ]
            self.client.table("receipt_items").insert(items_data).execute()

        return {"status": "success", "updated_id": receipt_id}

    def update_csv_transaction(self, transaction_id: str, csv_data: dict) -> dict:
        update_data = {
            "date": csv_data.get("date"),
            "store": csv_data.get("store"),
            "price": csv_data.get("price"),
        }
        if "include_in_totals" in csv_data:
            update_data["include_in_totals"] = csv_data["include_in_totals"]
        self.client.table("csv_transactions").update(update_data).eq(
            "id", transaction_id
        ).execute()
        return {"status": "success", "updated_id": transaction_id}

    def delete_receipt(self, receipt_id: int) -> dict:
        response = self.client.table("receipts").delete().eq("id", receipt_id).execute()
        return {"status": "success", "deleted_id": receipt_id, "details": response.data}

    def delete_csv_transaction(self, transaction_id: int) -> dict:
        response = (
            self.client.table("csv_transactions")
            .delete()
            .eq("id", transaction_id)
            .execute()
        )
        return {
            "status": "success",
            "deleted_id": transaction_id,
            "details": response.data,
        }

    def _get_period_start_date(self, period: str) -> str | None:
        today = datetime.date.today()

        if period == "1month":
            return today.replace(day=1).isoformat()

        if period == "3months":
            # 今月を含む直近3ヶ月（2ヶ月前の月初〜）を対象にする
            month = today.month - 2
            year = today.year
            while month <= 0:
                month += 12
                year -= 1
            return datetime.date(year, month, 1).isoformat()

        if period == "all":
            return None

        raise ValueError("Unsupported search period")

    def get_all_data(self, data_type: str = "all", period: str = "3months") -> str:
        if data_type not in {"all", "receipt", "log"}:
            raise ValueError("Unsupported search data type")

        output_rows = [SEARCH_DATA_HEADER]
        output_characters = len(SEARCH_DATA_HEADER)
        output_row_count = 0

        start_date = self._get_period_start_date(period)
        # 月ごとの合計。カード明細とキャッシュレスのレシートは同じ買い物を含む
        other_totals: dict[str, int] = defaultdict(int)
        card_receipt_totals: dict[str, int] = defaultdict(int)
        statement_totals: dict[str, int] = defaultdict(int)

        def append_row(row: list[object]) -> None:
            nonlocal output_characters, output_row_count
            buffer = io.StringIO()
            csv.writer(buffer, lineterminator="").writerow(row)
            serialized = buffer.getvalue()
            additional_characters = len(serialized) + 1
            if output_row_count + 1 > SEARCH_DATA_MAX_ROWS:
                raise SearchDataLimitError
            if output_characters + additional_characters > SEARCH_DATA_MAX_CHARACTERS:
                raise SearchDataLimitError
            output_rows.append(serialized)
            output_characters += additional_characters
            output_row_count += 1

        if data_type in ["all", "receipt"]:
            receipt_offset = 0
            while True:
                receipts_query = (
                    self.client.table("receipts")
                    .select(
                        "id,date,store_name,total_amount,payment_method,include_in_totals"
                    )
                    .order("date")
                    .order("id")
                    .range(receipt_offset, receipt_offset + SEARCH_PAGE_SIZE - 1)
                )
                if start_date:
                    receipts_query = receipts_query.gte("date", start_date)
                receipt_rows = receipts_query.execute().data or []
                if not receipt_rows:
                    break

                if output_row_count + len(receipt_rows) > SEARCH_DATA_MAX_ROWS:
                    raise SearchDataLimitError

                receipt_ids = [row["id"] for row in receipt_rows]
                items_by_receipt: dict[str, list[dict]] = {
                    receipt_id: [] for receipt_id in receipt_ids
                }
                item_offset = 0
                item_count = 0
                while True:
                    items_query = (
                        self.client.table("receipt_items")
                        .select("id,receipt_id,item_name,price")
                        .in_("receipt_id", receipt_ids)
                        .order("receipt_id")
                        .order("id")
                        .range(item_offset, item_offset + SEARCH_ITEM_PAGE_SIZE - 1)
                    )
                    item_rows = items_query.execute().data or []
                    if not item_rows:
                        break
                    item_count += len(item_rows)
                    if output_row_count + item_count > SEARCH_DATA_MAX_ROWS:
                        raise SearchDataLimitError
                    for item in item_rows:
                        items_by_receipt[item["receipt_id"]].append(item)
                    if len(item_rows) < SEARCH_ITEM_PAGE_SIZE:
                        break
                    item_offset += SEARCH_ITEM_PAGE_SIZE

                for receipt in receipt_rows:
                    date = receipt.get("date")
                    store = receipt.get("store_name")
                    items = items_by_receipt[receipt["id"]]
                    is_card = receipt.get("payment_method") == "cashless"
                    # 文字数の上限を使いすぎないよう、必要な行だけに目印を付ける
                    mark = ["card"] if is_card else []
                    if receipt.get("include_in_totals") is False:
                        mark = ["not_counted"]
                    else:
                        totals = card_receipt_totals if is_card else other_totals
                        totals[(date or "")[:7]] += receipt.get("total_amount") or 0
                    if items:
                        for item in items:
                            append_row(
                                [
                                    date,
                                    store,
                                    item.get("item_name", ""),
                                    item.get("price", ""),
                                    *mark,
                                ]
                            )
                        # 外税や値引きは品目にないので、渡さないと合計が実際の支払いとずれる
                        adjustment = (receipt.get("total_amount") or 0) - sum(
                            item.get("price") or 0 for item in items
                        )
                        if adjustment != 0:
                            append_row(
                                [date, store, "消費税・調整額", adjustment, *mark]
                            )
                    else:
                        append_row(
                            [date, store, "合計", receipt.get("total_amount"), *mark]
                        )

                if len(receipt_rows) < SEARCH_PAGE_SIZE:
                    break
                receipt_offset += SEARCH_PAGE_SIZE

        if data_type in ["all", "log"]:
            csv_offset = 0
            while True:
                csv_query = (
                    self.client.table("csv_transactions")
                    .select("id,date,store,price,include_in_totals")
                    .order("date")
                    .order("id")
                    .range(csv_offset, csv_offset + SEARCH_PAGE_SIZE - 1)
                )
                if start_date:
                    csv_query = csv_query.gte("date", start_date)
                csv_rows = csv_query.execute().data or []
                for row in csv_rows:
                    month = (row.get("date") or "")[:7]
                    mark = []
                    if row.get("include_in_totals") is False:
                        mark = ["not_counted"]
                    else:
                        statement_totals[month] += row.get("price") or 0
                    append_row(
                        [
                            row.get("date"),
                            row.get("store"),
                            "キャッシュレス決済",
                            row.get("price"),
                            *mark,
                        ]
                    )
                if len(csv_rows) < SEARCH_PAGE_SIZE:
                    break
                csv_offset += SEARCH_PAGE_SIZE

        # 二重に数えない計算はGeminiに任せず、統計画面と同じ決まりで済ませて渡す
        if data_type == "all" and output_row_count:
            months = {*other_totals, *card_receipt_totals, *statement_totals}
            output_rows += ["", MONTHLY_TOTALS_HEADER]
            for month in sorted(months):
                card = max(card_receipt_totals[month], statement_totals[month])
                output_rows.append(f"{month},{other_totals[month] + card}")
            if len("\n".join(output_rows)) > SEARCH_DATA_MAX_CHARACTERS:
                raise SearchDataLimitError

        return "\n".join(output_rows)

    def _read_all(self, table: str, columns: str, *order: str) -> list[dict]:
        """1回に返る件数には上限があるので、全件を読み終えるまで続きを読む。

        order は並べる列（同じ順位が残らない組み合わせ）。先頭に - を付けると降順。
        """
        all_rows = []
        while True:
            offset = len(all_rows)
            query = self.client.table(table).select(columns, count="exact")
            for column in order:
                query = query.order(column.removeprefix("-"), desc=column[0] == "-")
            response = query.range(offset, offset + READ_ALL_PAGE_SIZE - 1).execute()
            rows = response.data or []
            # 上限が READ_ALL_PAGE_SIZE より小さくても飛ばさないよう、返った件数だけ進める
            all_rows += rows
            if not rows or len(all_rows) >= (response.count or 0):
                return all_rows

    def _get_months_with_data(self, table: str) -> set[str]:
        rows = self._read_all(table, "date", "date", "id")
        return {row["date"][:7] for row in rows if row.get("date")}

    def get_available_months(self) -> dict:
        receipt_months = self._get_months_with_data("receipts")
        csv_months = self._get_months_with_data("csv_transactions")

        current_month = datetime.date.today().strftime("%Y-%m")
        if not receipt_months:
            receipt_months.add(current_month)
        if not csv_months:
            csv_months.add(current_month)

        return {
            "receipts": sorted(list(receipt_months), reverse=True),
            "csv": sorted(list(csv_months), reverse=True),
        }

    def get_transactions_by_month(self, month: str = None) -> dict:
        receipts_query = (
            self.client.table("receipts")
            .select("*, receipt_items(*)")
            .order("date", desc=True)
        )

        csv_query = (
            self.client.table("csv_transactions").select("*").order("date", desc=True)
        )

        if month:
            try:
                y, m = map(int, month.split("-"))
                last_day = calendar.monthrange(y, m)[1]

                start_date = f"{month}-01"
                end_date = f"{month}-{last_day:02d}"

                receipts_query = receipts_query.gte("date", start_date).lte(
                    "date", end_date
                )
                csv_query = csv_query.gte("date", start_date).lte("date", end_date)
            except ValueError:
                pass

        receipts_res = receipts_query.execute()
        csv_res = csv_query.execute()

        # 分類済みの支払い先にだけ store_category を付ける（None は「未分類のまま」と決めたもの）
        statements = csv_res.data or []
        categories = self._get_store_categories() if statements else {}
        for row in statements:
            store = normalize_store_name(row.get("store"))
            if not store or store in categories:
                row["store_category"] = categories.get(store)

        return {"receipts": receipts_res.data, "csv_transactions": statements}

    def _get_store_categories(self) -> dict[str, str | None]:
        rows = self._read_all(
            "receipt_store_categories", "store_name,main_category", "store_name"
        )
        return {row["store_name"]: row["main_category"] for row in rows}

    def get_unsorted_stores(self) -> list[str]:
        """カード明細にあって、まだ分類していない支払い先（新しい順）"""
        rows = self._read_all("csv_transactions", "store", "-date", "id")
        stores = dict.fromkeys(normalize_store_name(row["store"]) for row in rows)
        if not stores:
            return []
        categories = self._get_store_categories()
        return [store for store in stores if store and store not in categories]

    def add_sorted_stores(self, categories: dict[str, str | None]) -> None:
        """AIの分類を保存する。先にある行（手で直したものなど）は変えない。"""
        self.client.table("receipt_store_categories").upsert(
            [
                {"user_id": self.user_id, "store_name": store, "main_category": name}
                for store, name in categories.items()
            ],
            on_conflict="user_id,store_name",
            ignore_duplicates=True,
        ).execute()

    def set_store_category(self, store: str, main_category: str | None) -> None:
        self.client.table("receipt_store_categories").upsert(
            {
                "user_id": self.user_id,
                "store_name": store,
                "main_category": main_category,
                "is_manual": True,
            },
            on_conflict="user_id,store_name",
        ).execute()

    def get_learned_categories(self, item_names: list[str]) -> dict:
        if not item_names:
            return {}

        response = (
            self.client.table("receipt_items")
            .select("item_name, main_category, sub_category")
            .in_("item_name", item_names)
            .order("created_at", desc=True)
            .execute()
        )

        learned_data = {}
        for row in response.data:
            name = row["item_name"]
            if name not in learned_data:
                learned_data[name] = {
                    "main_category": row.get("main_category"),
                    "sub_category": row.get("sub_category"),
                }

        return learned_data
