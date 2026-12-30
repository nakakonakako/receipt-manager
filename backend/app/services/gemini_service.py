import datetime
import json
import logging
import os

import httpx
from app.schemas.csv import CsvMapping
from app.schemas.receipt_extraction import ReceiptExtraction
from app.schemas.receipt_image import (
    ALLOWED_RECEIPT_IMAGE_MIME_TYPES,
    MAX_RECEIPT_IMAGE_BYTES,
    MAX_RECEIPT_IMAGES_PER_REQUEST,
    MAX_RECEIPT_IMAGES_TOTAL_BYTES,
    worst_case_split_base64_char_count,
)
from app.services.ai_usage import (
    GeminiInvalidOutput,
    ModelResult,
    token_usage_from_response,
)
from dotenv import load_dotenv
from google import genai
from google.genai import errors
from google.genai import types

load_dotenv()
logger = logging.getLogger(__name__)

GEMINI_MODEL = "gemini-3.8-flash"
JST = datetime.timezone(datetime.timedelta(hours=9))


class GeminiService:
    def __init__(self):
        api_key = os.getenv("GEMINI_API_KEY")
        self.client = genai.Client(
            api_key=api_key,
            # google-genai 1.53: timeout is milliseconds. retry_options=None
            # is a single attempt, so this is one 120 second HTTP timeout.
            http_options=types.HttpOptions(timeout=120_000),
        )

    def _validate_receipt_images_for_gemini(
        self, images: list[tuple[bytes, str]]
    ) -> None:
        if not images:
            raise ValueError("receipt images required")
        if len(images) > MAX_RECEIPT_IMAGES_PER_REQUEST:
            raise ValueError("too many receipt images")
        total_raw = 0
        total_base64_chars = 0
        for image_bytes, mime_type in images:
            if mime_type not in ALLOWED_RECEIPT_IMAGE_MIME_TYPES:
                raise ValueError("unsupported receipt image mime")
            if len(image_bytes) == 0 or len(image_bytes) > MAX_RECEIPT_IMAGE_BYTES:
                raise ValueError("receipt image size out of range")
            total_raw += len(image_bytes)
            total_base64_chars += ((len(image_bytes) + 2) // 3) * 4
        if total_raw > MAX_RECEIPT_IMAGES_TOTAL_BYTES:
            raise ValueError("receipt images total size out of range")
        base64_limit = worst_case_split_base64_char_count(total_raw, len(images))
        if total_base64_chars > base64_limit:
            raise ValueError("receipt images base64 payload out of range")

    def analyze_receipt(self, images: list[tuple[bytes, str]]) -> dict:
        self._validate_receipt_images_for_gemini(images)
        config = types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=ReceiptExtraction,
            thinking_config=types.ThinkingConfig(
                thinking_level=types.ThinkingLevel.LOW
            ),
        )

        today = datetime.datetime.now(JST).date().isoformat()
        prompt = f"""
        Analyze the receipt image(s) and extract data according to the schema.
        Today is {today}. Receipts are usually recent and never dated in the future. Read each digit of the year carefully, and when a digit is unclear, choose the year closest to today.
        Copy each line as printed and label it with line_type. Do not merge, skip, or recalculate lines.
        If multiple images are provided, they are parts of a single long receipt.
        Please combine the lines appropriately without duplicating them.
        """

        contents = [
            types.Part.from_bytes(data=img_bytes, mime_type=mime_type)
            for img_bytes, mime_type in images
        ]
        contents.append(prompt)

        try:
            response = self.client.models.generate_content(
                model=GEMINI_MODEL,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            if (
                isinstance(exc, errors.APIError)
                and isinstance(exc.code, int)
                and 400 <= exc.code <= 599
            ):
                logger.error("Gemini receipt request failed: HTTP %d", exc.code)
            elif isinstance(exc, (TimeoutError, httpx.TimeoutException)):
                logger.error("Gemini receipt request timed out")
            else:
                logger.error("Gemini receipt request failed")
            raise
        usage = token_usage_from_response(response)
        try:
            parsed = json.loads(response.text)
        except Exception:
            logger.error("Gemini receipt response JSON failed")
            raise GeminiInvalidOutput(usage) from None
        return ModelResult(parsed, usage)

    def answer_question(self, question: str, context_data: str) -> str:
        today = datetime.date.today().strftime("%Y-%m-%d")

        prompt = f"""
        You are a dedicated personal household account book assistant.
        Please answer the user's question based strictly on the following receipt data (CSV format).

        # Constraints
        - Today is {today}.
        - Base your answers ONLY on the provided data.
        - If the information is not present in the data, strictly answer with "分かりません" (I don't know).
        - Rows named "消費税・調整額" are the tax and other differences of that receipt. Include them when adding up how much was spent, but do not list them as products.
        - Rows named "キャッシュレス決済" come from card statements, and rows whose payment is "card" are receipts paid by card. The same purchase usually appears in both, so NEVER add the two kinds together. Use the receipt rows for questions about products, and for amounts per store or day use whichever kind gives the larger sum.
        - Rows whose payment is "not_counted" are excluded from spending by the user. NEVER include them in amounts, but use them for questions about what was bought and when. Statement rows whose payment is "separate" have no matching receipt, so always include them in amounts.
        - If a "month,total_spending" table follows the rows, it already excludes that double counting. For the total spending of a month or of several months, use that table instead of adding up the rows.
        - Respond in a friendly and polite Japanese tone. Use conversational endings such as "～ですね" or "～ですよ".
        - NEVER use Markdown `**` for emphasis in your response. If you want to emphasize a specific word, you MUST use the HTML `<b>` tag instead.

        # Receipt Data
        Format: Purchase Date, Store Name, Item Name, Amount, Payment
        ---
        {context_data}
        ---

        # User's Question
        {question}
        """

        try:
            response = self.client.models.generate_content(
                model=GEMINI_MODEL,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    thinking_config=types.ThinkingConfig(
                        thinking_level=types.ThinkingLevel.LOW
                    ),
                ),
            )
        except Exception:
            logger.error("Gemini question answering failed")
            raise
        usage = token_usage_from_response(response)
        try:
            answer = response.text
        except Exception:
            logger.error("Gemini question answering failed")
            raise GeminiInvalidOutput(usage) from None
        if not isinstance(answer, str):
            logger.error("Gemini question answering failed")
            raise GeminiInvalidOutput(usage)
        return ModelResult(answer, usage)

    def analyze_csv(self, csv_sample: str) -> dict:
        prompt = "Analyze the provided CSV sample lines and determine the column indices according to the schema."

        try:
            response = self.client.models.generate_content(
                model=GEMINI_MODEL,
                contents=[prompt, f"CSV Sample:\n{csv_sample}"],
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    response_mime_type="application/json",
                    # CsvMapping forbids extra keys, so its schema carries
                    # additionalProperties. response_schema rejects that field;
                    # the JSON Schema form accepts it.
                    response_json_schema=CsvMapping.model_json_schema(),
                    thinking_config=types.ThinkingConfig(
                        thinking_level=types.ThinkingLevel.LOW
                    ),
                ),
            )
        except Exception:
            logger.error("Gemini CSV mapping failed")
            raise
        usage = token_usage_from_response(response)
        try:
            parsed = json.loads(response.text)
        except Exception:
            logger.error("Gemini CSV mapping failed")
            raise GeminiInvalidOutput(usage) from None
        return ModelResult(parsed, usage)
