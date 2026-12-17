# Phase 1A Acceptance Matrix

| # | Mandatory condition | Status | Evidence |
|---|---------------------|--------|----------|
| 1 | Establish automated testing infrastructure | **Met (code + executed)** | Vitest + RTL deps + Playwright configured. Scripts: `test`, `test:watch`, `test:e2e`, `test:all`. Docs: `TESTING.md`. **Executed:** `npm run test` → 24/24 passed. `npx playwright test` → 2/2 passed. |
| 2 | Fix four critical TypeScript `any` issues | **Met (code + lint/tsc)** | Fixed: `signup/route.ts` (`SupabaseClient`), `members/actions.ts` (`FamilyMember` / invitation delivery type), `PicnicEditForm.tsx` (`PicnicStatus`), plus lint-blocking `PicnicDetail` badge variant. **Executed:** `npm run typecheck` → pass; `npm run lint` → 0 errors. |
| 3 | Security hardening (token hash + auth rate limits) | **Met in code; DB apply pending** | Migration `003_phase1a_security.sql` (token_hash, claim RPC, rate_limit_buckets). App uses `generateInvitationToken` / `hashInvitationToken`, hashed create/accept/resend paths, `enforceRateLimit` on auth + invitation + bootstrap routes. **Executed:** unit tests for tokens/lifecycle/rate-limit. **Manual:** apply migration to Supabase before production use. |
| 4 | Secure SUPER_ADMIN bootstrap | **Met in code; ops apply pending** | `POST /api/admin/bootstrap-super-admin` requires authenticated user + `x-bootstrap-secret` (≥32-char `BOOTSTRAP_SUPER_ADMIN_SECRET`), single-use `app_bootstrap_state` lock, audit log via `log_audit_event`, profile PATCH rejects role fields. **Executed:** bootstrap unit tests. **Manual:** run once per environment, then remove/rotate secret. |

## Supporting quality gates

| Gate | Result | Command |
|------|--------|---------|
| TypeScript | PASS | `npm run typecheck` |
| ESLint errors | PASS (0 errors) | `npm run lint` |
| ESLint warnings | 2 retained (`<img>` in PicnicDetail) | `npm run lint` |
| Vitest | PASS 24/24 | `npm run test` |
| Playwright smoke | PASS 2/2 | `npx playwright test` |
| Production build | PASS | `npm run build` |
| Migration applied to live DB | **Not executed in this environment** | Requires operator `supabase db push` / dashboard SQL |
| npm audit | 5 known transitive issues | `npm audit` — not introduced as Phase 1A blockers |

## Verdict mapping

- All four conditions are **implemented** with automated evidence for app/code layers.
- Critical security RPCs/tables require **manual migration application** before production.
- Overall remediation verdict: **CONDITIONALLY APPROVED** (see `PHASE_1A_REMEDIATION_REPORT.md`).
