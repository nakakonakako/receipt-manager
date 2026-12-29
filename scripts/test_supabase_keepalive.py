"""Tests for the Supabase keep-alive script."""

from __future__ import annotations

import subprocess
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

SCRIPT = Path(__file__).with_name("supabase-keepalive.sh")
KEY = "test-key"


class SupabaseKeepaliveTests(unittest.TestCase):
    def setUp(self) -> None:
        self.requests: list[tuple[str, str | None]] = []
        self.status = 200
        case = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                case.requests.append((self.path, self.headers.get("apikey")))
                self.send_response(case.status)
                self.end_headers()
                self.wfile.write(b"[]")

            def log_message(self, format: str, *args: object) -> None:
                pass

        self.server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=self.server.serve_forever)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)

    def env_file(self, name: str, text: str | None = None) -> str:
        path = self.directory / name
        if text is None:
            url = f"http://127.0.0.1:{self.server.server_port}"
            text = f"GEMINI_API_KEY=other\nSUPABASE_URL={url}\nSUPABASE_KEY={KEY}\n"
        path.write_text(text, encoding="utf-8")
        return str(path)

    def run_script(self, *args: str) -> subprocess.CompletedProcess[str]:
        result = subprocess.run(
            ["bash", str(SCRIPT), *args], capture_output=True, text=True, timeout=60
        )
        self.assertNotIn(KEY, result.stdout + result.stderr)
        return result

    def test_reads_each_project_several_times(self) -> None:
        result = self.run_script(self.env_file("prod"), self.env_file("dev"))
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(result.stdout.count(" OK "), 2)
        self.assertEqual(
            self.requests, [("/rest/v1/receipts?select=id&limit=1", KEY)] * 6
        )

    def test_http_error_fails(self) -> None:
        self.status = 401
        result = self.run_script(self.env_file("prod"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("http=401", result.stdout)

    def test_bad_file_does_not_stop_other_projects(self) -> None:
        missing = str(self.directory / "missing")
        incomplete = self.env_file("incomplete", f"SUPABASE_KEY={KEY}\n")
        result = self.run_script(missing, incomplete, self.env_file("dev"))
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout.count(" FAIL "), 2)
        self.assertEqual(len(self.requests), 3)

    def test_requires_an_env_file(self) -> None:
        self.assertEqual(self.run_script().returncode, 2)


if __name__ == "__main__":
    unittest.main()
