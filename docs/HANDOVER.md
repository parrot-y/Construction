# Handover — SiteSafi / Construction monorepo

**Date:** 2026-12-01 · **Branch:** `devin/contractor-lifecycle` → also pushed to `main`
**HEAD at handover:** see `git log -1` (all work committed + pushed)

## What this codebase is

Kenya-first construction-management SaaS (multi-tenant, KES-first,
M-Pesa/eTIMS/WhatsApp/SMS roadmap). Turborepo: `apps/api` (Fastify 5 +
Prisma/Postgres with RLS), `apps/web` (React 19 PWA), `packages/db`,
`packages/validation`, `e2e/` (Playwright).

Product name is env-configured: `PRODUCT_NAME` / `VITE_PRODUCT_NAME`
(default `BuildSasa`).

## State of play

All planned workstreams are shipped. There is no defined backlog left —
remaining items are either externally blocked or open-ended polish.

### Shipped this session (on top of Phase 5 + CB1–CB7 + P6 push)

| area | commits | notes |
|---|---|---|
| 360px console overflow sweep | `2205a8e`, `c55153d` | `e2e/tests/console-360-overflow.spec.ts` walks all ~36 console tabs at forced 360px; fixed GatePass chips + closeout stepper + a real home overflow (Money-per-project `truncate` project name inflated grid min-content → now `line-clamp-1 break-words`) |
| axe a11y gate | `2d95585`, `e8ab82c` | `e2e/tests/a11y-audit.spec.ts` — WCAG 2.1 A/AA, any violation level, landing/login/console/client-portal; ~150 violations found and fixed (ARIA structure, accessible names, systemic light-mode contrast pass) |
| `ui/Card` migration — COMPLETE | `7b6eed8`, `956682c`, `94ff137` | Every ad-hoc `bg-white … rounded-2xl` card in `apps/web` now uses `ui/Card` (sections + standalone views). `ClientDashboard.parts.tsx` intentionally keeps light-only cards (portal is light-themed) |
| keyboard/focus walkthrough | `0ccbe15` | `e2e/tests/keyboard-nav.spec.ts` — login fully keyboard-operable, 40-stop tab walk finds no invisible/non-interactive focus, Escape dismisses overlays |
| font-mono audit — CLOSED | `9f69987` | all 77 usages reviewed; 75 legitimate (doc numbers, PINs, codes, amounts), 2 decorative dates fixed |

### Verification status

- Unit: web vitest **171/171**, api suite green per verify-local runs.
- Gates green on **chromium + mobile-390**: a11y-audit (3/3),
  console-360-overflow, keyboard-nav (3/3), cb1–cb7 specs, portal specs,
  tenant-isolation, field-dashboard, stage4 portal clicks.
- **Full solo e2e suite was running at handover** (588 tests, both
  viewports). Early failures seen — all look load-related but MUST be
  triaged on a quiet machine before claiming green:
  - `a11y-audit` public surfaces (passed standalone earlier — likely flake)
  - `a5-portal-errors` consultant 429 (passed standalone earlier)
  - `a7-nav` tests 1–3 (project selector / reload persistence)
  - `i-stage2-client-owner` test 8 (client dashboard sideways scroll —
    verify it's not a real overflow regression)
  - `k2-owner-layout` test 3 (console tab strips wrap — 2.6m timeout)
  - `l2-click-sweep` admin/site — 625s stall on dailylog tab + 1 offender
    on site/map; sweep is slow under load, re-run alone.

## Environment setup (fresh machine / Windows)

```bash
pnpm install

# Postgres for e2e (any local PG 15+; the suite needs a dedicated e2e DB)
# Linux/macOS example:
initdb -D ~/pg-e2e-data -U postgres --auth-local=trust --auth-host=trust
postgres -D ~/pg-e2e-data -p 55432 -h 127.0.0.1 &
createdb -h localhost -p 55432 -U postgres construction_e2e
psql -h localhost -p 55432 -U postgres -d construction_e2e -c "
  CREATE ROLE db_migrator WITH LOGIN PASSWORD 'db_migrator' CREATEDB;
  CREATE ROLE db_app WITH LOGIN PASSWORD 'db_app';
  GRANT CREATE ON DATABASE construction_e2e TO db_migrator;
  GRANT CREATE ON SCHEMA public TO db_migrator;
  ALTER DEFAULT PRIVILEGES FOR ROLE db_migrator IN SCHEMA public
    GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO db_app;
  ALTER DEFAULT PRIVILEGES FOR ROLE db_migrator IN SCHEMA public
    GRANT USAGE,SELECT ON SEQUENCES TO db_app;"

# Playwright browsers (cache gets wiped on some setups — install once):
cd e2e && PLAYWRIGHT_BROWSERS_PATH=$HOME/pw-browsers pnpm exec playwright install chromium

# Full local verification (turbo lint/typecheck/test/build + own PG cluster):
scripts/verify-local.sh

# E2E suite:
cd e2e && PLAYWRIGHT_BROWSERS_PATH=$HOME/pw-browsers \
  E2E_DATABASE_URL=postgresql://db_app:db_app@localhost:55432/construction_e2e \
  E2E_MIGRATOR_DATABASE_URL=postgresql://db_migrator:db_migrator@localhost:55432/construction_e2e \
  E2E_ADMIN_DATABASE_URL=postgresql://postgres@localhost:55432/construction_e2e \
  pnpm exec playwright test            # add --project=chromium for a quick pass
```

Notes:
- `E2E_ADMIN_DATABASE_URL` must be a superuser (rls.sql SECURITY DEFINER
  functions need it). On Windows use `postgresql://postgres:postgres@localhost:55432/construction_e2e`
  or equivalent — adjust for your PG setup.
- DB deploy rule (AGENTS.md): `prisma migrate deploy` as `db_migrator`,
  then `psql -f packages/db/prisma/rls.sql`. Never `db push` on shared DBs.
- `e2e/tests/aud-*.spec.ts` are immutable auditor contracts — never edit;
  hashes pinned in `e2e/tests/aud-specs.sha256`.

## Next steps (priority order)

1. **Triage the solo-suite failures listed above** — re-run each failed
   spec alone on a quiet machine; confirm flake vs real regression.
   `i-stage2` #8 and `k2` #3 are the only ones that could be real UI
   regressions from the Card migration.
2. Commit any evidence captures the suite produced
   (`docs/evidence/visual/<sha>/`, updated a5 screenshots).
3. Re-run `scripts/verify-local.sh` on final HEAD for the pinned
   evidence log.
4. **Blocked externally** (need real accounts/decisions, not code):
   - Live provider credentials: Daraja, Africa's Talking, Meta WhatsApp,
     Resend, eTIMS, LLM — all config-gated fallbacks in place.
   - `PRODUCT_NAME` final brand decision (currently `BuildSasa` default).
   - Production deployment — runbook `docs/DEPLOY.md`, needs approval.
5. Open-ended polish if wanted: remaining `rounded-2xl` one-offs in
   modals/portals/diagrams (deliberately not migrated — Card is for
   content cards), dark-mode pass on portal surfaces.

## Key docs

- `AGENTS.md` — operating rules (plan first, verify before done,
  immutable auditor specs, approval gates).
- `docs/PROJECT_STATUS.md` — full history + OPEN list.
- `docs/evidence/phase-2-progress.md` — design-system/a11y status.
- `tasks/todo.md` — round plans/reviews (checkboxes in old rounds are
  stale; reviews sections are authoritative).
- `docs/evidence/auditor-spec-conflicts.md` — CONFLICT-1 TCC gate vs
  aud-stage1 test 7 (needs auditor spec amendment).
