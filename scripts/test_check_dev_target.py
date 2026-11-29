"""Tests for the development Supabase target guard."""

from __future__ import annotations

import importlib.util
import tempfile
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location(
    "check_dev_target", Path(__file__).with_name("check_dev_target.py")
)
assert SPEC and SPEC.loader
target = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(target)

DEV = f"https://{target.DEVELOPMENT_PROJECT_REF}.supabase.co"
PROD = "https://fsrbddgyysssqzyullrc.supabase.co"


class CheckDevTargetTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.repo = Path(self.temp.name)
        (self.repo / "frontend").mkdir()
        (self.repo / "backend").mkdir()
        self.write("frontend/.env", f"VITE_SUPABASE_URL={DEV}\nVITE_SUPABASE_PUBLISHABLE_KEY=secret\n")
        self.write("backend/.env", f'export SUPABASE_URL="{DEV}"\nGEMINI_API_KEY=secret\n')

    def tearDown(self) -> None:
        self.temp.cleanup()

    def write(self, relative: str, text: str) -> None:
        (self.repo / relative).write_text(text, encoding="utf-8")

    def assert_rejected(self, environ: dict[str, str] | None = None) -> None:
        with self.assertRaises(target.TargetError) as caught:
            target.check(self.repo, environ or {})
        self.assertNotIn("secret", str(caught.exception))
        self.assertNotIn("supabase.co", str(caught.exception))

    def test_development_settings_pass(self) -> None:
        target.check(self.repo, {})

    def test_production_frontend_or_backend_is_rejected(self) -> None:
        self.write("frontend/.env", f"VITE_SUPABASE_URL={PROD}\n")
        self.assert_rejected()
        self.setUp()
        self.write("backend/.env", f"SUPABASE_URL={PROD}\n")
        self.assert_rejected()

    def test_later_vite_file_overrides_earlier_one(self) -> None:
        self.write("frontend/.env.development.local", f"VITE_SUPABASE_URL={PROD}\n")
        self.assert_rejected()

    def test_shell_override_and_missing_settings_are_rejected(self) -> None:
        self.assert_rejected({"SUPABASE_URL": DEV})
        self.write("backend/.env", "GEMINI_API_KEY=secret\n")
        self.assert_rejected()
        (self.repo / "backend/.env").unlink()
        self.assert_rejected()

    def test_non_supabase_url_is_rejected(self) -> None:
        self.write("frontend/.env", "VITE_SUPABASE_URL=https://example.com\n")
        self.assert_rejected()


if __name__ == "__main__":
    unittest.main()
