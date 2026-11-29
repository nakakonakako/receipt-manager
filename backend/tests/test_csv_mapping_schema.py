"""The CSV mapping request must send a schema Gemini accepts."""

import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app.schemas.csv import CsvMapping
from app.services.gemini_service import GeminiService


class CsvMappingSchemaTests(unittest.TestCase):
    def test_analyze_csv_sends_json_schema_with_forbidden_extras(self):
        mapping = {
            "has_header": True,
            "date_col_index": 0,
            "store_col_index": 1,
            "price_col_index": 2,
        }
        service = GeminiService()
        with patch.object(
            service.client.models,
            "generate_content",
            return_value=SimpleNamespace(text=json.dumps(mapping), usage_metadata=None),
        ) as generate_content:
            result = service.analyze_csv("date,store,price")

        config = generate_content.call_args.kwargs["config"]
        # response_schema rejects additionalProperties with a 400.
        self.assertIsNone(config.response_schema)
        self.assertEqual(config.response_json_schema, CsvMapping.model_json_schema())
        self.assertIs(config.response_json_schema["additionalProperties"], False)
        self.assertEqual(result.value, mapping)


if __name__ == "__main__":
    unittest.main()
