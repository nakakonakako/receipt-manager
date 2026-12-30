import asyncio
import logging
import uuid
from collections.abc import Callable
from contextlib import asynccontextmanager
from typing import Any

from app.schemas.csv import (
    CsvAnalysisRequest,
    CsvMapping,
    CsvParseResponse,
    CsvSaveRequest,
    RegisteredCsvRowsRequest,
)
from app.schemas.receipt import ReceiptData, SearchQuery
from app.schemas.receipt_extraction import ReceiptExtraction
from app.schemas.store_category import (
    UNKNOWN_CATEGORY,
    SortedStores,
    StoreCategoryUpdate,
)
from app.services.ai_quota_config import (
    AiQuotaConfigError,
    load_ai_quota_config,
    load_ai_quota_env_file,
)
from app.services.ai_quota_db import AiQuotaDatabase
from app.services.ai_quota_guard import DETAIL_UNAVAILABLE, AiQuotaDenied, AiQuotaGuard
from app.services.ai_usage import (
    GeminiInvalidOutput,
    GeminiSchemaRejected,
    TokenUsage,
    unwrap_model_result,
)
from app.services.csv_service import CsvRowLimitError, CsvService
from app.services.gemini_service import GeminiService
from google.genai import errors as genai_errors
from app.services import receipt_rules
from app.services.receipt_image_service import (
    ReceiptImageService,
    ReceiptImageValidationError,
)
from app.services.store_names import normalize_store_name
from app.services.supabase_service import (
    SEARCH_DATA_HEADER,
    InvalidSupabaseTokenError,
    SearchDataLimitError,
    SupabaseService,
)
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import ValidationError

logger = logging.getLogger(__name__)

load_dotenv()
load_ai_quota_env_file()


def _load_quota_database() -> AiQuotaDatabase:
    try:
        config = load_ai_quota_config()
    except AiQuotaConfigError:
        config = None
    return AiQuotaDatabase(config)


ai_quota_database = _load_quota_database()
ai_quota_guard = AiQuotaGuard(ai_quota_database)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ai_quota_database.start()
    try:
        yield
    finally:
        await ai_quota_guard.drain()
        await ai_quota_database.close()


app = FastAPI(lifespan=lifespan)
SAFE_INTERNAL_ERROR_DETAIL = "Internal Server Error"
SAFE_AUTH_ERROR_DETAIL = "Invalid authentication credentials."

gemini_service = GeminiService()
csv_service = CsvService()
receipt_image_service = ReceiptImageService()
MAX_CSV_MAPPING_SAMPLE_CHARACTERS = 10_000
# 1回のAI利用で分類する支払い先の数
STORE_BATCH_SIZE = 100
SAFE_VALIDATION_ERROR_DETAIL = "入力内容を確認してください。"
SAFE_SEARCH_DATA_LIMIT_DETAIL = (
    "検索対象のデータ量が上限を超えています。対象期間を短くして再度お試しください。"
)
SAFE_CSV_MAPPING_ERROR_DETAIL = (
    "CSVを読み込めませんでした。別の明細の形式を選ぶか、AIで列を判定してください。"
)


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(_, __: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"detail": SAFE_VALIDATION_ERROR_DETAIL},
    )


def _internal_server_error(operation: str) -> HTTPException:
    logger.error("Unexpected error while processing endpoint %s", operation)
    return HTTPException(status_code=500, detail=SAFE_INTERNAL_ERROR_DETAIL)


# Gemini rejected the call because of the API key, billing, or rate limits
# (for example HTTP 402 when prepaid credits run out). Users get the existing
# 503 "AI unavailable" response; the cause is only written to the server log.
GEMINI_UNAVAILABLE_STATUS_CODES = frozenset({401, 402, 403, 429})


def _gemini_api_error(operation: str, exc: genai_errors.APIError) -> HTTPException:
    if exc.code in GEMINI_UNAVAILABLE_STATUS_CODES:
        logger.error(
            "Gemini rejected the request during %s: HTTP %d. "
            "Check the API key, billing, and rate limits.",
            operation,
            exc.code,
        )
        return HTTPException(status_code=503, detail=DETAIL_UNAVAILABLE)
    return _internal_server_error(operation)


def _quota_denied(exc: AiQuotaDenied) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=exc.detail)


def _user_id(supabase_service: SupabaseService) -> uuid.UUID:
    try:
        return uuid.UUID(str(supabase_service.user_id))
    except (AttributeError, TypeError, ValueError):
        raise AiQuotaDenied(
            503,
            DETAIL_UNAVAILABLE,
        ) from None


async def _run_model(func: Callable[..., Any], *args: Any) -> tuple[Any, TokenUsage]:
    result = await asyncio.to_thread(func, *args)
    return unwrap_model_result(result)


async def _run_ocr(images: list[tuple[bytes, str]]) -> tuple[Any, TokenUsage]:
    value, usage = await _run_model(gemini_service.analyze_receipt, images)
    try:
        return ReceiptExtraction.model_validate(value), usage
    except ValidationError:
        raise GeminiSchemaRejected(usage) from None


async def _run_chat(question: str, context_data: str) -> tuple[Any, TokenUsage]:
    return await _run_model(gemini_service.answer_question, question, context_data)


async def _run_csv_estimate(csv_text: str, sample_text: str) -> tuple[Any, TokenUsage]:
    try:
        value, usage = await _run_model(gemini_service.analyze_csv, sample_text)
    except GeminiInvalidOutput:
        raise
    try:
        mapping = CsvMapping.model_validate(value)
    except ValidationError:
        raise GeminiSchemaRejected(usage) from None
    try:
        csv_service.validate_mapping_columns(csv_text, mapping)
    except ValueError:
        raise GeminiSchemaRejected(usage) from None
    return mapping, usage


async def _run_store_sorting(
    stores: list[str],
) -> tuple[dict[str, str | None], TokenUsage]:
    value, usage = await _run_model(gemini_service.sort_stores, stores)
    try:
        answers = SortedStores.model_validate(value).stores
    except ValidationError:
        raise GeminiSchemaRejected(usage) from None
    if sorted(answer.number for answer in answers) != list(range(1, len(stores) + 1)):
        raise GeminiSchemaRejected(usage)
    return {
        stores[answer.number - 1]: None
        if answer.main_category == UNKNOWN_CATEGORY
        else answer.main_category
        for answer in answers
    }, usage


@app.get("/")
def read_root():
    return {"message": "Receipt Manager API is running."}


async def get_supabase_service(
    x_supabase_token: str = Header(..., alias="x-supabase-token"),
) -> SupabaseService:
    try:
        return await asyncio.to_thread(SupabaseService, token=x_supabase_token)
    except HTTPException:
        raise
    except InvalidSupabaseTokenError:
        raise HTTPException(status_code=401, detail=SAFE_AUTH_ERROR_DETAIL) from None
    except Exception:
        raise _internal_server_error("authentication") from None


@app.post("/analyze")
async def analyze_receipt(
    files: list[UploadFile] = File(...),
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        validated_images = await receipt_image_service.read_and_validate_uploads(files)
        images = [(image.data, image.mime_type) for image in validated_images]
        extraction = await ai_quota_guard.execute(
            _user_id(supabase_service),
            "ocr",
            lambda: _run_ocr(images),
        )

        item_names = receipt_rules.product_names(extraction)
        learned_data = {}
        if item_names:
            try:
                learned_data = await asyncio.to_thread(
                    supabase_service.get_learned_categories, item_names
                )
            except Exception:
                logger.warning("Receipt learned category lookup failed")

        return {"receipts": receipt_rules.build_receipts(extraction, learned_data)}

    except HTTPException:
        raise
    except AiQuotaDenied as exc:
        raise _quota_denied(exc) from None
    except GeminiInvalidOutput:
        raise HTTPException(
            status_code=500, detail=SAFE_INTERNAL_ERROR_DETAIL
        ) from None
    except ReceiptImageValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.detail) from None
    except genai_errors.APIError as exc:
        raise _gemini_api_error("analyze", exc) from None
    except Exception:
        raise _internal_server_error("analyze") from None


@app.post("/save")
async def save_receipt(
    data: ReceiptData,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        result = await asyncio.to_thread(supabase_service.add_receipt_data, data)
        return {"message": "Receipt data saved successfully.", "details": result}

    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("save") from None


@app.post("/search")
async def search_receipts(
    search_query: SearchQuery,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        data = await asyncio.to_thread(
            supabase_service.get_all_data,
            data_type=search_query.data_type,
            period=search_query.period,
        )
        if not data or data == SEARCH_DATA_HEADER:
            return {"answer": "合致するレシートデータが存在しません。"}

        answer = await ai_quota_guard.execute(
            _user_id(supabase_service),
            "chat",
            lambda: _run_chat(search_query.query, data),
        )
        return {"answer": answer}

    except HTTPException:
        raise
    except AiQuotaDenied as exc:
        raise _quota_denied(exc) from None
    except GeminiInvalidOutput:
        raise HTTPException(
            status_code=500, detail=SAFE_INTERNAL_ERROR_DETAIL
        ) from None
    except SearchDataLimitError:
        raise HTTPException(
            status_code=422, detail=SAFE_SEARCH_DATA_LIMIT_DETAIL
        ) from None
    except genai_errors.APIError as exc:
        raise _gemini_api_error("search", exc) from None
    except Exception:
        raise _internal_server_error("search") from None


@app.get("/available_months")
async def get_available_months(
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        return supabase_service.get_available_months()
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("available_months") from None


@app.get("/transactions")
async def get_transactions(
    month: str,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        data = supabase_service.get_transactions_by_month(month)
        return data
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("transactions") from None


def _get_csv_mapping_sample(csv_text: str) -> str:
    sample_end = 0
    sample_limit = min(len(csv_text), MAX_CSV_MAPPING_SAMPLE_CHARACTERS)
    line_count = 0

    while sample_end < sample_limit and line_count < 5:
        newline = csv_text.find("\n", sample_end, sample_limit)
        if newline == -1:
            sample_end = sample_limit
            break
        sample_end = newline + 1
        line_count += 1

    return csv_text[:sample_end].strip()


@app.post("/analyze_csv")
async def analyze_csv(
    request: CsvAnalysisRequest,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        csv_service.validate_csv_limits(request.csv_text)
        if request.mapping is not None:
            mapping = request.mapping
        else:
            sample_text = _get_csv_mapping_sample(request.csv_text)
            mapping = await ai_quota_guard.execute(
                _user_id(supabase_service),
                "csv_estimate",
                lambda: _run_csv_estimate(request.csv_text, sample_text),
            )

        try:
            csv_service.validate_mapping_columns(request.csv_text, mapping)
        except ValueError:
            raise HTTPException(
                status_code=422, detail=SAFE_CSV_MAPPING_ERROR_DETAIL
            ) from None

        transactions = csv_service.parse_csv(request.csv_text, mapping)

        return CsvParseResponse(transactions=transactions, mapping=mapping)
    except HTTPException:
        raise
    except AiQuotaDenied as exc:
        raise _quota_denied(exc) from None
    except GeminiSchemaRejected:
        raise HTTPException(
            status_code=422, detail=SAFE_CSV_MAPPING_ERROR_DETAIL
        ) from None
    except GeminiInvalidOutput:
        raise HTTPException(
            status_code=500, detail=SAFE_INTERNAL_ERROR_DETAIL
        ) from None
    except CsvRowLimitError:
        raise HTTPException(
            status_code=422,
            detail="CSVは20,000行以内にしてください。",
        ) from None
    except ValueError:
        raise HTTPException(
            status_code=422, detail="CSVの内容を確認してください。"
        ) from None
    except genai_errors.APIError as exc:
        raise _gemini_api_error("analyze_csv", exc) from None
    except Exception:
        raise _internal_server_error("analyze_csv") from None


@app.post("/registered_csv_rows")
async def find_registered_csv_rows(
    request: RegisteredCsvRowsRequest,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    """送った明細の並び順に、それぞれが登録済みかを返す。"""
    try:
        registered = await asyncio.to_thread(
            supabase_service.find_registered_csv_rows, request.transactions
        )
        return {"registered": registered}
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("registered_csv_rows") from None


@app.post("/save_csv")
async def save_csv(
    request: CsvSaveRequest,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        result = supabase_service.add_csv_data(request.transactions)
        return {"message": "CSV data saved successfully.", "details": result}
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("save_csv") from None


@app.post("/sort_stores")
async def sort_stores(
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    """まだ分類していない支払い先を1回分だけAIで分類する。残りがなくなるまで画面から繰り返す。"""
    try:
        stores = await asyncio.to_thread(supabase_service.get_unsorted_stores)
        batch = stores[:STORE_BATCH_SIZE]
        if batch:
            categories = await ai_quota_guard.execute(
                _user_id(supabase_service),
                "store_category",
                lambda: _run_store_sorting(batch),
            )
            await asyncio.to_thread(supabase_service.add_sorted_stores, categories)
        return {"remaining": len(stores) - len(batch)}
    except HTTPException:
        raise
    except AiQuotaDenied as exc:
        raise _quota_denied(exc) from None
    except genai_errors.APIError as exc:
        raise _gemini_api_error("sort_stores", exc) from None
    except Exception:
        raise _internal_server_error("sort_stores") from None


@app.put("/store_categories")
async def update_store_category(
    request: StoreCategoryUpdate,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        store = normalize_store_name(request.store)
        if not store:
            raise HTTPException(status_code=422, detail=SAFE_VALIDATION_ERROR_DETAIL)
        await asyncio.to_thread(
            supabase_service.set_store_category, store, request.main_category
        )
        return {"status": "success"}
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("store_categories") from None


@app.put("/receipts/{receipt_id}")
async def update_receipt(
    receipt_id: str,
    payload: dict,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        result = supabase_service.update_receipt(receipt_id, payload)
        return result
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("update_receipt") from None


@app.put("/csv_transactions/{transaction_id}")
async def update_csv_transaction(
    transaction_id: str,
    payload: dict,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        result = supabase_service.update_csv_transaction(transaction_id, payload)
        return result
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("update_csv_transaction") from None


@app.delete("/receipts/{receipt_id}")
async def delete_receipt(
    receipt_id: str,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        result = supabase_service.delete_receipt(receipt_id)
        return result
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("delete_receipt") from None


@app.delete("/csv_transactions/{transaction_id}")
async def delete_csv_transaction(
    transaction_id: str,
    supabase_service: SupabaseService = Depends(get_supabase_service),
):
    try:
        result = supabase_service.delete_csv_transaction(transaction_id)
        return result
    except HTTPException:
        raise
    except Exception:
        raise _internal_server_error("delete_csv_transaction") from None
