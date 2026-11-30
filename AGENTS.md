# receipt-manager

## Project source of truth

Before making non-trivial changes, read `docs/project-overview.md`.

When features, environment, architecture, dependencies, or data models change,
update `docs/project-overview.md` and the relevant `docs/spec-*.md`.

Before changing UI, read `DESIGN.md`. The official `frontend-design` plugin is
enabled for this repository in `.claude/settings.json`; follow it together
with `DESIGN.md`, which wins where they differ.

## Product boundary

This repository is Feature A: receipt / household expense management.

Responsibilities include:
- receipt and CSV expense recording
- searching and managing expenses
- Gemini-assisted OCR and categorization
- household expense visualization and Q&A

Do NOT introduce Feature B responsibilities here:
- strict unit-price comparison
- weight / volume based price comparison
- price trend comparison for manually selected products
- shopping memo functionality belonging to `price-memo`

`receipt-manager` must not depend on `price-memo`.

## Stack

Frontend: React, TypeScript, Vite, Tailwind CSS, Supabase client.
Backend: Python, FastAPI, Supabase, Gemini (google-genai), uv.

## Development

- `npm run dev` starts Vite (`:5174`) and FastAPI (`:8000`) via `scripts/dev.sh`.
  It first checks that both point at the development Supabase project and
  refuses to start otherwise.
- `npm run check` is the standard quality check. Run it after every change. If
  it fails, fix the cause instead of disabling a check or rule.
- Development env files live outside Git in
  `~/.config/receipt-manager/development/` and are symlinked into each checkout.
  Never commit secrets, and do not link `.env.ai-quota`, CA files,
  `service_account.json`, or production settings into worktrees.
- Create extra worktrees with
  `scripts/worktree.sh create <task> --branch <branch>` (under
  `~/worktrees/receipt-manager/`); prepare an existing one with
  `scripts/worktree.sh setup <path>`; remove one with `git worktree remove`.
  Claude Code desktop session worktrees under `.claude/worktrees/` are managed
  by the app.

## Database safety

- shared-supabase-db owns all migrations and applies them to Dev/Prod through
  its protected workflows. This repository has no migration files and must not
  apply migrations or write to a hosted database.
- Check the Dev or Prod database with shared-supabase-db's read-only
  `db-check.yml` workflow. A successful run can still report `PENDING`, so read
  the history result in its summary.
- This repository owns its app DB contract in `db-contracts/` and the read-only
  diagnostics in `supabase/diagnostics/` that the production deploy runs.
- Keep the legacy receipt-manager Production Writer Secret until both apps'
  production deployments and an audit for old Writer references are confirmed;
  deleting it needs separate approval. Never print credential values.

## Implementation rules

- Never introduce TypeScript `any`.
- Follow existing architecture and naming before adding abstractions.
- Prefer small focused changes.
- Do not silently change API contracts. When changing one, inspect both
  frontend and backend consumers.

## Commit subjects

- Follow Conventional Commits format: `<type>: <変更内容>`.
- Use lowercase English types and concise Japanese descriptions.
- Do not include custom task or phase identifiers.
- Do not rewrite existing commit history.

## UI verification

When changing frontend UI:

- Verify the rendered app when the change can affect layout, responsive
  behavior, styling, or interaction, on desktop and mobile viewports, against
  `npm run dev` (`http://localhost:5174/`). Do not stop a server the session
  did not start.
- When changing shared layout, form, or responsive styles, check the other
  screens that reuse them.
- Do not inspect, copy, or log browser profile/auth state, and do not automate
  Google OAuth. If a screen needs a manual login, ask the human.
- If browser operation is unavailable, report UI behavior as UNCONFIRMED with
  the cause; never claim PASS.
