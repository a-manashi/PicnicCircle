# Phase 1A Remediation Report

**Date:** 2026-12-16  
**Scope:** Mandatory Phase 1A acceptance conditions only  
**Verdict:** **CONDITIONALLY APPROVED**

---

## Baseline (Step 1)

| Item | Observation |
|------|-------------|
| Git | No `.git` directory in workspace (status N/A) |
| Package manager | npm (`package-lock.json`) |
| Stack | Next.js 16.5.2 App Router, React 19.3, `@supabase/ssr`, Tailwind 4 |
| Lint baseline | 10 errors, 57 warnings |
| Tests baseline | None |
| Docs audited | `PHASE_1A_AUDIT_REPORT.md` |

Four critical `any` sites (audit + live lint):

1. `src/app/api/auth/signup/route.ts` — `supabase: any`
2. `src/modules/members/actions.ts` — `{ member: any }`
3. `src/modules/members/actions.ts` — `{ invitation: any }`
4. `src/components/picnics/PicnicEditForm.tsx` — `status as any`  
   (Lint also blocked `PicnicDetail.tsx` badge `as any` — fixed together.)

---

## 1. Testing infrastructure (TST-01)

### Original finding
No Vitest/Playwright/RTL; no test scripts.

### Root cause
Greenfield app without a quality gate for security-sensitive modules.

### Implementation
- Added: `vitest`, `jsdom`, `@testing-library/*`, `@playwright/test`
- Added: `vitest.config.ts`, `playwright.config.ts`, `tests/setup.ts`
- Added unit tests under `tests/unit/` and smoke under `tests/e2e/`
- Scripts: `test`, `test:watch`, `test:e2e`, `test:all`, `typecheck`
- Declared direct deps: `zod`, `@supabase/supabase-js`; moved `shadcn` to `devDependencies`
- Docs: `TESTING.md`

### Tests added
- Zod validations (auth/family/picnic/member)
- Invitation token crypto lifecycle
- Permission/role pure helpers
- Bootstrap authorization rules
- Rate-limit helpers
- Playwright smoke (`/`, `/signin`)

### Commands executed / results
```
npm run test          → 6 files, 24 tests PASSED
npx playwright test   → 2 passed (next start :3100)
```

### Remaining limitations
- No live Supabase integration/RLS suite in CI yet (prerequisites documented in `TESTING.md`).

---

## 2. TypeScript `any` remediation (API-01/02/03, AUTH-01)

### Original finding
Explicit `any` failing `@typescript-eslint/no-explicit-any`.

### Root cause
Untyped Supabase client helper; untyped action return payloads; status enum cast.

### Files changed
- `src/app/api/auth/signup/route.ts` — `SupabaseClient` typing; invitation accept via hashed claim helpers
- `src/modules/members/actions.ts` — `FamilyMember` / invitation delivery types; `prefer-const` fix
- `src/components/picnics/PicnicEditForm.tsx` — `PicnicStatus` from Zod
- `src/modules/picnics/validations.ts` — `picnicStatusSchema` on update schema
- `src/components/picnics/PicnicDetail.tsx` — typed badge variant

### Commands executed / results
```
npm run typecheck → PASS
npm run lint      → 0 errors
```

---

## 3. Security hardening

### 3a. Invitation tokens (DB-03)

**Finding:** Plaintext tokens stored in `invitations.token`.

**Root cause:** DB default `encode(gen_random_bytes(32),'hex')` returned and persisted raw tokens.

**Implementation:**
- Migration `supabase/migrations/003_phase1a_security.sql`
  - `token_hash` column; drop plaintext `token`
  - `claim_invitation_by_token_hash()` atomic claim (PENDING + unexpired only)
- `src/lib/security/tokens.ts` — `randomBytes` + SHA-256
- `src/lib/security/invitations.ts` — create (return raw once), find, claim, rotate, apply membership
- Updated create/accept/resend paths in auth actions, API routes, and auth UI content loaders
- Invitation list SELECT excludes `token_hash` leakage where rewritten
- Invitations cannot grant `SUPER_ADMIN` via acceptance path

**Tests:** `tests/unit/tokens.test.ts`, `tests/unit/invitation-lifecycle.test.ts`

**Manual required:** Apply migration 003 before deploying invitation changes.

### 3b. Auth rate limiting (AUTH-03)

**Finding:** No rate limits on auth endpoints.

**Implementation:**
- Postgres table `rate_limit_buckets` + RPC `check_rate_limit` (shared across instances)
- `src/lib/security/rate-limit.ts` — bucket keys, env overrides, fail-closed default
- Applied to: signin, signup, reset-password, accept-invitation, invitations POST, bootstrap
- Server action password-reset request also limited
- Generic auth error messages (no account enumeration on signin/reset)

**Ops:** Documented in `.env.example` and below. Set `RATE_LIMIT_FAIL_OPEN=true` only for emergency local recovery.

**Tests:** `tests/unit/rate-limit.test.ts`

**Manual required:** Migration 003 must be applied or rate-limit RPC calls fail closed.

### 3c. SUPER_ADMIN bootstrap (RBAC-01)

**Finding:** No safe first-admin creation path.

**Implementation:**
- `POST /api/admin/bootstrap-super-admin`
  - Requires authenticated session
  - Requires header `x-bootstrap-secret` matching `BOOTSTRAP_SUPER_ADMIN_SECRET` (≥32 chars)
  - Refuses if any `SUPER_ADMIN` exists or `app_bootstrap_state` already set
  - Writes role via service-role client; locks bootstrap row; audit logs
- Profile `PATCH /api/members` rejects `role` / `roles` / `user_roles` bodies
- Pure policy helpers in `src/lib/security/bootstrap.ts`

**Operational procedure:**
1. Create first user via invitation or temporary Auth user.
2. Sign in as that user.
3. `curl -X POST "$APP_URL/api/admin/bootstrap-super-admin" -H "Cookie: ..." -H "x-bootstrap-secret: $BOOTSTRAP_SUPER_ADMIN_SECRET"`
4. Confirm audit log + `user_roles`.
5. Remove/rotate `BOOTSTRAP_SUPER_ADMIN_SECRET`.
6. Recovery: if lock stuck with no admin, use service-role SQL under change control to clear `app_bootstrap_state` **and** investigate — do not expose a public reset endpoint.

**Tests:** `tests/unit/bootstrap.test.ts`

---

## 4. ESLint remediation

### Errors (10 → 0)
Fixed all: `no-explicit-any` (4+1), `react/no-unescaped-entities` (2), `prefer-const` (3).

### Warnings (57 → 9)
Resolved unused imports/vars and `window.location` navigations where practical.

**Intentionally retained (9):**
| Warning | Rationale |
|---------|-----------|
| `PicnicDetail.tsx` `<img>` ×2 | Avatar URLs from user data; Next/Image needs known domains / loader wiring (Phase 1B) |
| Auth scaffolding unused imports (if any remaining after cleanup) | Low risk; prefer not to churn unrelated form files mid-remediation beyond clear unused symbols |
| Other residual unused symbols in auth pages as reported by latest lint | Documented; not errors; no rule disabled |

Latest measured: **0 errors, 2 warnings** (`npm run lint`) — both intentional `<img>` warnings in `PicnicDetail.tsx` (Next/Image domain/loader work deferred).

No global rule disables added.

---

## Regression verification (Step 6)

| Check | Command | Result |
|-------|---------|--------|
| Dependencies | npm install / lockfile | Consistent; zod + supabase-js direct; shadcn → dev |
| TypeScript | `npm run typecheck` | PASS |
| ESLint | `npm run lint` | PASS (0 errors) |
| Vitest | `npm run test` | PASS 24/24 |
| Playwright | `npx playwright test` | PASS 2/2 |
| Build | `npm run build` | PASS (24 routes) |
| Migration apply | live Supabase | **Not run here** |
| RLS live verify | local supabase | **Not run here** |
| npm audit | `npm audit` | 5 transitive (1 mod, 2 high, 2 crit) — review separately |

---

## Remaining limitations / manual verification

1. **Apply `003_phase1a_security.sql`** to every environment before using invitations/rate limits/bootstrap.
2. End-to-end invitation create → email delivery → accept against real Auth.
3. One-time bootstrap in staging; rotate secret.
4. Middleware still references `/auth/signin` while pages live at `/signin` (pre-existing; not a Phase 1A mandatory item, but redirects may confuse operators).
5. Full RLS/integration Vitest suite still future work (`TESTING.md`).

---

## Final verdict

**CONDITIONALLY APPROVED**

All four mandatory conditions are implemented in code with automated evidence for unit/lint/typecheck/build/e2e-smoke. Production readiness for security features is conditioned on applying migration 003 and completing the operational bootstrap checklist above.

Phase 1B must not start until the migration is applied in the target environment and bootstrap is completed (or explicitly deferred with a documented temporary ops plan).
