#!/usr/bin/env bash
# Read one row from each Supabase project a few times so that Free plan
# projects are not paused for inactivity. Run daily from cron on the VPS.
# See docs/spec-supabase-keepalive.md.
set -uo pipefail

requests_per_project=3

if [[ $# -eq 0 ]]; then
  echo "Usage: scripts/supabase-keepalive.sh <env-file>..." >&2
  exit 2
fi

log() {
  printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1"
}

# Env files are parsed, not sourced, so that their contents are never executed.
read_value() {
  sed -n "s/^$2=//p" "$1" | tail -n 1 | tr -d "\"'\r"
}

ping_project() {
  local env_file="$1" url key response status i
  if [[ ! -r "$env_file" ]]; then
    log "FAIL $env_file: cannot read file"
    return 1
  fi
  url="$(read_value "$env_file" SUPABASE_URL)"
  key="$(read_value "$env_file" SUPABASE_KEY)"
  if [[ -z "$url" || -z "$key" ]]; then
    log "FAIL $env_file: SUPABASE_URL or SUPABASE_KEY is missing"
    return 1
  fi
  for ((i = 1; i <= requests_per_project; i++)); do
    # The key goes through stdin to keep it out of the process list. RLS hides
    # every row from this unauthenticated read, but the query still runs.
    response="$(printf 'header = "apikey: %s"\n' "$key" |
      curl -sS -K - --max-time 30 --retry 3 --retry-connrefused \
        -o /dev/null -w '%{http_code}' \
        "${url%/}/rest/v1/receipts?select=id&limit=1" 2>/dev/null)"
    status=$?
    if [[ $status -ne 0 || "$response" != 200 ]]; then
      log "FAIL $env_file: curl=$status http=$response"
      return 1
    fi
  done
  log "OK $env_file"
}

result=0
for env_file in "$@"; do
  ping_project "$env_file" || result=1
done
exit "$result"
