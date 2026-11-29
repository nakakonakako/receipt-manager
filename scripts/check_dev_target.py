#!/usr/bin/env python3
"""Refuse to start the dev servers unless they point at the development Supabase.

Reads only the Supabase URL settings and never prints values.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

DEVELOPMENT_PROJECT_REF = "irgahixsuvtopiwmtkku"
URL_KEYS = ("VITE_SUPABASE_URL", "SUPABASE_URL")
# Vite loads these in order; a later file overrides an earlier one.
FRONTEND_ENV_FILES = (
    ".env",
    ".env.local",
    ".env.development",
    ".env.development.local",
)


class TargetError(Exception):
    pass


def read_dotenv(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.removeprefix("export ").strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        values[key] = value
    return values


def project_ref(url: str, setting: str) -> str:
    host = urlsplit(url).hostname or ""
    if not host.endswith(".supabase.co"):
        raise TargetError(f"{setting} is not a Supabase project URL.")
    return host.split(".", 1)[0]


def check(repo: Path, environ: dict[str, str]) -> None:
    for key in URL_KEYS:
        if key in environ:
            raise TargetError(f"{key} is set in the shell; unset it to avoid an ambiguous target.")

    frontend: dict[str, str] = {}
    for name in FRONTEND_ENV_FILES:
        path = repo / "frontend" / name
        if path.is_file():
            frontend.update(read_dotenv(path))
    if "VITE_SUPABASE_URL" not in frontend:
        raise TargetError("frontend/.env must define VITE_SUPABASE_URL.")
    if project_ref(frontend["VITE_SUPABASE_URL"], "VITE_SUPABASE_URL") != DEVELOPMENT_PROJECT_REF:
        raise TargetError("Frontend Supabase URL is not the development project.")

    backend_env = repo / "backend" / ".env"
    if not backend_env.is_file():
        raise TargetError("backend/.env is missing.")
    backend = read_dotenv(backend_env)
    found = [key for key in URL_KEYS if key in backend]
    if not found:
        raise TargetError("backend/.env must define SUPABASE_URL or VITE_SUPABASE_URL.")
    for key in found:
        if project_ref(backend[key], key) != DEVELOPMENT_PROJECT_REF:
            raise TargetError(f"Backend {key} is not the development project.")


def main(argv: list[str]) -> int:
    repo = Path(argv[1] if len(argv) > 1 else ".").resolve()
    try:
        check(repo, dict(os.environ))
    except (TargetError, OSError, UnicodeError) as error:
        print(f"[dev-target] {error} Values are never displayed.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
