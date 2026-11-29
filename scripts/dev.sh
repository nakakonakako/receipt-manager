#!/usr/bin/env bash
# Start the frontend (Vite, :5174) and backend (uvicorn, :8000) together.
# When either exits, or on Ctrl+C, both process groups are stopped.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$repo_root"

bash scripts/worktree.sh setup "$repo_root" --env-only
python3 scripts/check_dev_target.py "$repo_root"
[[ -d frontend/node_modules ]] || npm ci --prefix frontend
[[ -x backend/.venv/bin/python ]] || uv sync --directory backend --frozen

pids=()
start() {
  setsid "$@" &
  pids+=("$!")
}
stop_all() {
  for pid in "${pids[@]}"; do
    kill -TERM -- "-$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap stop_all EXIT
trap 'exit 130' INT TERM

start bash -c 'cd backend && exec .venv/bin/python -m uvicorn app.main:app --reload --port 8000'
start npm run dev --prefix frontend
wait -n
