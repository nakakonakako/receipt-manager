#!/usr/bin/env bash
# Create and prepare git worktrees: link the development env files kept
# outside Git, and install frontend/backend dependencies.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  scripts/worktree.sh list
  scripts/worktree.sh create <task> --branch <branch> [--base <ref>]
  scripts/worktree.sh setup [<path>] [--env-only]

Worktrees go to ~/worktrees/<repo>/<task>. Env files are linked from
~/.config/<repo>/development/. Remove a worktree with `git worktree remove`.
EOF
}

die() {
  printf '[worktree] %s\n' "$1" >&2
  exit 2
}

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
common_dir="$(git -C "$repo_root" rev-parse --path-format=absolute --git-common-dir)"
repo_name="$(basename "$(dirname "$common_dir")")"
config_dir="$HOME/.config/$repo_name/development"
env_files=(.env frontend/.env frontend/.env.local backend/.env)

link_env_files() {
  local target="$1"
  local relative source destination
  for relative in "${env_files[@]}"; do
    source="$config_dir/$relative"
    destination="$target/$relative"
    [[ -f "$source" ]] || continue
    if [[ -L "$destination" ]]; then
      [[ "$(readlink "$destination")" == "$source" ]] ||
        die "Refusing to replace a different link: $destination"
      continue
    fi
    [[ ! -e "$destination" ]] || die "Refusing to replace an existing file: $destination"
    mkdir -p "$(dirname "$destination")"
    ln -s "$source" "$destination"
    printf '[worktree] Linked %s\n' "$relative"
  done
}

install_dependencies() {
  local target="$1"
  npm ci --prefix "$target/frontend"
  uv sync --directory "$target/backend" --frozen
}

setup() {
  local target="$repo_root" env_only=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --env-only) env_only=1 ;;
      -*) die "Unknown option: $1" ;;
      *) target="$(cd "$1" && pwd -P)" ;;
    esac
    shift
  done
  link_env_files "$target"
  [[ "$env_only" -eq 1 ]] || install_dependencies "$target"
}

create() {
  local task="${1:-}" branch="" base="origin/main"
  [[ "$task" =~ ^[a-z0-9][a-z0-9-]*$ ]] || die 'Task must be lowercase letters, digits and hyphens.'
  shift
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --branch) branch="${2:?--branch needs a value}"; shift 2 ;;
      --base) base="${2:?--base needs a value}"; shift 2 ;;
      *) die "Unknown option: $1" ;;
    esac
  done
  [[ -n "$branch" ]] || die '--branch is required.'
  local target="$HOME/worktrees/$repo_name/$task"
  [[ ! -e "$target" ]] || die "Already exists: $target"
  if [[ "$base" == origin/* ]]; then
    git -C "$repo_root" fetch origin "${base#origin/}"
  fi
  git -C "$repo_root" worktree add -b "$branch" "$target" "$base"
  setup "$target"
}

case "${1:-}" in
  list) git -C "$repo_root" worktree list ;;
  create) shift; create "$@" ;;
  setup) shift; setup "$@" ;;
  -h | --help) usage ;;
  *) usage >&2; exit 2 ;;
esac
