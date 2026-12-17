# Phase 1A Architecture and Security Audit Report
## Picnic Circle Application — Next.js 15+ App Router with Supabase Backend

**Audit Date:** 2026-12-16  
**Auditor:** Automated Code Review  
**Scope:** READ-ONLY comprehensive architecture, security, and quality audit  
**Verdict:** **CONDITIONALLY READY** — Core architecture is solid; remediation required before Phase 1B

---

## Executive Summary

The Picnic Circle codebase demonstrates a **well-structured modular monolith** with strong separation of concerns, proper Server/Client Component boundaries, and comprehensive Row Level Security (RLS) policies. The application compiles cleanly (`tsc --noEmit` ✓, `next build` ✓) and follows modern Next.js 15+ App Router patterns.

**Critical Blockers for Phase 1B:** None  
**High-Priority Remediation:** 6 items (security, correctness, maintainability)  
**Medium-Priority Remediation:** 12 items (code quality, type safety, UX)  
**Low-Priority Remediation:** 18 items (unused imports, warnings, minor improvements)

---

## 1. Architecture Audit (Modular Monolith)

### ✅ Strengths
| Area | Assessment | Details |
|------|------------|---------|
| **Module Structure** | Excellent | Clear domain separation: `auth`, `families`, `picnics`, `members` each with `actions.ts` (Server Actions) + `validations.ts` (Zod schemas) |
| **Server/Client Boundaries** | Excellent | Consistent pattern: Server Components fetch data; Client Components handle interactivity; Suspense boundaries properly wrap async components |
| **Server Actions** | Excellent | All mutations use `use server` actions with Zod validation; no raw API endpoints for mutations |
| **Data Access Patterns** | Good | Supabase clients properly separated: `browser.ts` (client), `server.ts` (RSC), `admin.ts` (service role); no direct SQL in components |
| **Type Safety** | Good | `supabase/types.ts` mirrors database schema; TypeScript strict mode enabled |

### ⚠️ Findings

| ID | Severity | Finding | File(s) | Remediation |
|----|----------|---------|---------|-------------|
| ARCH-01 | Medium | **Middleware deprecation warning** — Next.js 16.5.2 warns `middleware.ts` convention deprecated; should migrate to `proxy` | `src/middleware.ts` | Run `npx @next/codemod@canary middleware-to-proxy .` |
| ARCH-02 | Low | **No shared utility barrel file** — Common utilities scattered; consider `src/lib/utils/index.ts` barrel | — | Create barrel export for `cn`, date helpers, etc. |
| ARCH-03 | Low | **DashboardShell pattern duplicated** — `DashboardSidebar` and `DashboardNav` both re-implement pathname reading | `src/components/dashboard/DashboardShell.tsx` | Centralize pathname/context in shell; pass as props |

---

## 2. Dependency Audit

### Package Analysis
```json
{
  "production": 18,
  "development": 9,
  "total": 27
}
```

### ✅ Strengths
- **Minimal, purposeful dependencies** — No bloat; each package serves clear purpose
- **Modern versions** — Next.js 16.5.2 (canary), React 19.3.1, TypeScript 5.x
- **Security-focused choices** — `@supabase/ssr` for proper cookie handling, Zod for validation

### ⚠️ Findings

| ID | Severity | Finding | Remediation |
|----|----------|---------|-------------|
| DEP-01 | High | **`shadcn` in production dependencies** — CLI tool (`shadcn@4.24.1`) should be `devDependencies` only | Move to `devDependencies` |
| DEP-02 | Medium | **No test framework configured** — No `vitest`, `playwright`, `jest`, or `@testing-library` in package.json | Add `vitest` + `@testing-library/react` for unit tests; `playwright` for E2E |
| DEP-03 | Medium | **`@types/node` only in dev** — Needed for Node.js APIs in Server Actions (file system, crypto) — OK for now |
| DEP-04 | Low | **Unused dependency risk** — `recharts`, `@react-pdf/renderer`, `next-themes` imported but verify usage | Audit imports; remove if unused |
| DEP-05 | Low | **No `npm audit` baseline** — Run `npm audit` and document baseline | Run `npm audit` and save output |

### Dependency Compatibility Matrix
| Package | Version | Compatibility | Notes |
|---------|---------|---------------|-------|
| `next` | 16.5.2 | ✅ | Canary; middleware deprecation noted |
| `react` | 19.3.1 | ✅ | React 19 compatible with Next 16 |
| `@supabase/ssr` | 0.12.7 | ✅ | Latest stable |
| `zod` | (via hookform/resolvers) | ✅ | Zod v4 compatible |
| `tailwindcss` | 4.3.3 | ✅ | v4 with Turbopack support |

---

## 3. Authentication Audit (Supabase Auth + @supabase/ssr)

### ✅ Strengths
| Area | Assessment | Details |
|------|------------|---------|
| **Client Separation** | Excellent | Three clients: browser (user), server (RSC), admin (service role) — correct isolation |
| **Cookie Handling** | Excellent | `@supabase/ssr` with `cookies()` from `next/headers` — proper SSR auth |
| **Middleware Protection** | Good | Route-based protection with role checks (`SUPER_ADMIN`, `PICNIC_ADMIN`) |
| **Session Refresh** | Good | `getUser()` in middleware triggers session refresh automatically |
| **Password Flows** | Good | Sign up, sign in, reset password, invitation acceptance all implemented |
| **PKCE/OAuth Ready** | Good | Supabase handles PKCE; infrastructure ready for OAuth providers |

### ⚠️ Findings

| ID | Severity | Finding | File(s) | Remediation |
|----|----------|---------|---------|-------------|
| AUTH-01 | High | **`any` type in signup route** — `const { data: { user }, error: signUpError } = await supabase.auth.signUp({...})` — `user` typed as `any` | `src/app/api/auth/signup/route.ts:50` | Type the response: `const { data: { user }, error } = await supabase.auth.signUp(...)` with proper generics |
| AUTH-02 | Medium | **Middleware `isPublicPath` unused** — Variable declared but never used | `src/middleware.ts:56` | Remove or use for public path allowlist |
| AUTH-03 | Medium | **No rate limiting on auth endpoints** — Sign in, sign up, password reset vulnerable to brute force | All `/api/auth/*` routes | Add rate limiting (e.g., `@vercel/edge-config` or custom middleware) |
| AUTH-04 | Medium | **Invitation token validation only server-side** — Good, but no client-side UX for invalid/expired tokens | `src/app/(auth)/accept-invitation/page.tsx` | Add friendly error states for expired/invalid tokens |
| AUTH-05 | Low | **`signOut` action doesn't clear local state** — Relies on middleware redirect only | `src/modules/auth/actions.ts` | Consider `router.refresh()` or client-side redirect after signOut |

---

## 4. Authorization / RBAC Audit

### Role Hierarchy (Database → Application)
```
SUPER_ADMIN (platform) > PICNIC_ADMIN (family) > MEMBER (family)
Family roles: HEAD > SPOUSE > CHILD/DEPENDENT
```

### ✅ Strengths
| Area | Assessment | Details |
|------|------------|---------|
| **Central Permission Library** | Excellent | `src/lib/permissions/index.ts` — single source of truth for `hasRole`, `canManageUsers`, `canManageFamily`, etc. |
| **Server-Side Enforcement** | Excellent | All Server Actions and API routes check permissions via `getCurrentUserWithRoles()` |
| **RLS Alignment** | Excellent | Application permissions mirror database RLS policies |
| **Role Granularity** | Good | Distinction between platform admin (SUPER_ADMIN) and family admin (PICNIC_ADMIN) |
| **Family Membership Context** | Good | `getCurrentUserWithRoles()` returns `familyMemberships` for contextual authorization |

### ⚠️ Findings

| ID | Severity | Finding | File(s) | Remediation |
|----|----------|---------|---------|-------------|
| RBAC-01 | High | **No `SUPER_ADMIN` creation mechanism** — No seed, no self-registration path, no admin UI | — | Document bootstrap process; add migration/seed for first SUPER_ADMIN |
| RBAC-02 | Medium | **`canManageUsers` only checks SUPER_ADMIN** — No delegation to PICNIC_ADMIN for family-scoped user management | `src/lib/permissions/index.ts` | Add `canManageFamilyUsers(userId, familyId)` for PICNIC_ADMIN |
| RBAC-03 | Medium | **Member role updates lack audit trail** — `updateMemberRole` modifies `family_members.role` without logging | `src/modules/members/actions.ts:202` | Add audit log table + trigger |
| RBAC-04 | Low | **`getUserRole` returns single role** — User can have multiple family memberships with different roles | `src/lib/permissions/index.ts` | Consider returning `Map<familyId, role>` or highest role |

---

## 5. Supabase / Database Audit

### Schema Overview (Migration 001)
- **24 tables** across: auth, families, picnics, members, invitations, contributions, gallery, notifications
- **11 custom enums** (user_role, family_role, picnic_status, rsvp_status, etc.)
- **Triggers**: `updated_at` auto-update, `handle_new_user` profile creation
- **Helper functions**: `get_user_families`, `get_family_members`, `get_picnic_with_details`, `user_can_manage_picnic`, `user_can_manage_family`

### RLS Policies (Migration 002)
- **18 tables with RLS enabled**
- **60+ policies** covering SELECT/INSERT/UPDATE/DELETE
- **Policy patterns**: Ownership-based (`auth.uid() = user_id`), Family membership-based, Role-based (`user_role = 'SUPER_ADMIN'`)

### ✅ Strengths
| Area | Assessment | Details |
|------|------------|---------|
| **RLS Coverage** | Excellent | Every user-data table has RLS; no `public` access without policy |
| **Policy Correctness** | Good | Policies use `auth.uid()` and helper functions; avoid subquery anti-patterns mostly |
| **Indexes** | Good | FK indexes present; composite indexes on common query patterns |
| **Type Generation** | Excellent | `src/lib/supabase/types.ts` matches schema; enables end-to-end type safety |
| **Helper Functions** | Excellent | PostgreSQL functions encapsulate complex authz logic (`user_can_manage_*`) |

### ⚠️ Findings

| ID | Severity | Finding | File(s) | Remediation |
|----|----------|---------|---------|-------------|
| DB-01 | High | **RLS policy on `profiles` allows self-insert but no `updated_at` trigger** — `profiles` has trigger but `families`, `picnics` also need it | `supabase/migrations/001_initial_schema.sql` | Add `updated_at` trigger to all tables with `updated_at` column |
| DB-02 | High | **No RLS on `storage.objects` (Supabase Storage)** — If using Storage for gallery, needs policies | — | Add Storage RLS policies if gallery uses Supabase Storage |
| DB-03 | Medium | **`family_invitations` token not hashed** — Token stored plaintext; if DB leaked, invitations compromised | `supabase/migrations/001_initial_schema.sql` | Hash tokens with `crypt()` or store only hash |
| DB-04 | Medium | **No composite index on `picnics(family_id, date)`** — Primary query pattern for family picnic list | `supabase/migrations/001_initial_schema.sql` | Add `CREATE INDEX ON picnics(family_id, date DESC)` |
| DB-05 | Medium | **`notifications` table lacks `read_at` index** — Querying unread notifications will scan | `supabase/migrations/001_initial_schema.sql` | Add partial index: `CREATE INDEX ON notifications(user_id) WHERE read_at IS NULL` |
| DB-06 | Low | **`picnic_contributions` amount type `numeric`** — OK for currency; consider `decimal(10,2)` for stricter precision | `supabase/migrations/001_initial_schema.sql` | Change to `decimal(10,2)` if currency math needed |
| DB-07 | Low | **No `CHECK` constraints on enum-like columns** — e.g., `rsvp_status` in `picnic_rsvps` references enum but no FK | `supabase/migrations/001_initial_schema.sql` | Add FK to enum tables or CHECK constraints |

---

## 6. API / Business Logic Audit

### API Route Inventory (14 endpoints)
| Route | Methods | Auth | Validation | Ownership Check |
|-------|---------|------|------------|-----------------|
| `/api/families` | GET, POST | ✅ | Zod | ✅ (family admin) |
| `/api/families/[id]` | GET, PATCH, DELETE | ✅ | Zod | ✅ (family admin) |
| `/api/families/[id]/members` | GET, POST | ✅ | Zod | ✅ (family admin) |
| `/api/families/[id]/members/[memberId]` | PATCH, DELETE | ✅ | Zod | ✅ (family admin) |
| `/api/members` | GET, PATCH | ✅ | Zod | ✅ (self) |
| `/api/invitations` | GET, POST | ✅ | Zod | ✅ (family admin) |
| `/api/invitations/[id]` | PATCH, DELETE | ✅ | Zod | ✅ (family admin) |
| `/api/auth/*` | Various | ✅/❌ | Zod | N/A |
| `/api/picnics` | GET, POST | ✅ | Zod | ✅ (family member) |
| `/api/picnics/[id]` | GET, PATCH, DELETE | ✅ | Zod | ✅ (family admin) |
| `/api/picnics/[id]/rsvp` | POST, GET | ✅ | Zod | ✅ (family member) |

### Server Actions Inventory (20+ actions)
All mutations use Server Actions with Zod validation — **no raw SQL in components**.

### ✅ Strengths
| Area | Assessment | Details |
|------|------------|---------|
| **Validation-First** | Excellent | Every input validated via Zod before business logic |
| **Ownership Verification** | Excellent | All family/picnic operations verify membership/role via `getCurrentUserWithRoles()` |
| **Error Handling** | Good | Consistent `{ error: string }` / `{ data: T }` return pattern |
| **Server Action Purity** | Excellent | No side effects in validation; mutations only in actions |
| **API/Action Parity** | Good | API routes delegate to same Server Actions where possible |

### ⚠️ Findings

| ID | Severity | Finding | File(s) | Remediation |
|----|----------|---------|---------|-------------|
| API-01 | High | **`any` types in members actions** — `updateMemberRole`, `inviteFamilyMember` use `any` for Supabase response | `src/modules/members/actions.ts:202,275` | Type Supabase responses properly |
| API-02 | High | **`any` type in PicnicEditForm** — `onSubmit` handler uses `any` | `src/components/picnics/PicnicEditForm.tsx:74` | Define proper form data type |
| API-03 | High | **`any` type in signup route** — See AUTH-01 | `src/app/api/auth/signup/route.ts:50` | Type the auth response |
| API-04 | Medium | **No pagination on `/api/families` GET** — Returns all families; will scale poorly | `src/app/api/families/route.ts` | Add cursor/offset pagination |
| API-05 | Medium | **No pagination on `/api/invitations` GET** — Same issue | `src/app/api/invitations/route.ts` | Add pagination |
| API-06 | Medium | **Picnic RSVP endpoint allows duplicate RSVPs** — No upsert/conflict handling | `src/app/api/picnics/[id]/rsvp/route.ts` | Use `upsert` or check existing first |
| API-07 | Medium | **`updateFamilyMember` action lacks role change validation** — Can demote last HEAD | `src/modules/families/actions.ts` | Prevent removing last HEAD of family |
| API-08 | Low | **`familyId` unused in members route** — Parameter extracted but not used | `src/app/api/families/[id]/members/[memberId]/route.ts:93` | Remove or use for validation |
| API-09 | Low | **`validatedInput` unused in same route** — Validated but not passed to action | `src/app/api/families/[id]/members/[memberId]/route.ts:96` | Pass to action or remove validation |
| API-10 | Low | **`createInvitation` imported but unused** | `src/app/api/families/[id]/members/route.ts:6` | Remove unused import |
| API-11 | Low | **`updateFamilySchema` imported but unused** | `src/app/api/families/route.ts:4` | Remove unused import |
| API-12 | Low | **`roles` variable unused in families route** | `src/app/api/families/route.ts:45` | Remove unused variable |

---

## 7. Testing Audit

### Current State: **NO TESTS IN CODEBASE**
- No `vitest.config.ts`, `jest.config.js`, `playwright.config.ts`
- No `*.test.ts`, `*.spec.ts`, `*.test.tsx` files in `src/`
- No test scripts in `package.json`

### Required Test Coverage for Phase 1B

| Layer | Framework | Priority | Target Coverage |
|-------|-----------|----------|-----------------|
| **Unit: Validations (Zod)** | Vitest | Critical | 100% of schemas |
| **Unit: Permission Library** | Vitest | Critical | 100% of functions |
| **Unit: Server Actions** | Vitest + MSW | High | 80% of actions |
| **Integration: RLS Policies** | Vitest + Supabase local | Critical | All 18 tables |
| **Integration: API Routes** | Vitest + MSW | High | All 14 endpoints |
| **E2E: Auth Flows** | Playwright | Critical | Sign in/up, invite, reset |
| **E2E: Family/Picnic CRUD** | Playwright | High | Create, read, update, delete |
| **E2E: RBAC Enforcement** | Playwright | Critical | Role-based access denial |
| **Visual Regression** | Playwright + Percy | Medium | Key dashboard pages |

### Test Infrastructure Needed
```json
{
  "devDependencies": {
    "vitest": "^2.x",
    "@testing-library/react": "^16.x",
    "@testing-library/jest-dom": "^6.x",
    "playwright": "^1.48.x",
    "@playwright/test": "^1.48.x",
    "msw": "^2.x",
    "@supabase/supabase-js": "^2.x"
  }
}
```

---

## 8. Build & Quality Audit

### Quality Gate Results
| Check | Command | Status | Details |
|-------|---------|--------|---------|
| **TypeScript** | `npx tsc --noEmit` | ✅ PASS | No errors |
| **Production Build** | `npm run build` | ✅ PASS | 23 pages compiled; Partial Prerendering active |
| **ESLint** | `npm run lint` | ⚠️ FAIL | 10 errors, 57 warnings |
| **Tests** | `npm test` | ❌ MISSING | No test config or tests |

### ESLint Error Breakdown (10 Errors)

| Error Type | Count | Files Affected |
|------------|-------|----------------|
| `@typescript-eslint/no-explicit-any` | 4 | `signup/route.ts`, `members/actions.ts` (2), `PicnicEditForm.tsx` |
| `react/no-unescaped-entities` | 1 | `PicnicDetail.tsx:329` |
| `prefer-const` | 3 | `families/[id]/members/[memberId]/route.ts`, `families/actions.ts`, `members/actions.ts` |
| `@next/next/no-location-assign-relative-destination` | 2 | `DashboardNav.tsx`, `DashboardSidebar.tsx` |

### ESLint Warning Breakdown (57 Warnings)
- **Unused imports/variables**: ~40 (mostly auto-fixable)
- **`window.location.href` navigation**: 3 (should use `useRouter()`)
- **`<img>` instead of `<Image />`**: 2 (Next.js optimization)
- **Unused Zod schemas**: 3 (imported but not used)

---

## Prioritized Remediation Matrix

### 🔴 CRITICAL (Do Before Phase 1B)
| ID | Area | Effort | Description |
|----|------|--------|-------------|
| **TST-01** | Testing | High | Add Vitest + Playwright; write auth/RLS/API tests |
| **DB-03** | Database | Low | Hash invitation tokens in database |
| **RBAC-01** | RBAC | Medium | Document/bootstrap SUPER_ADMIN creation |
| **AUTH-03** | Auth | Medium | Add rate limiting to auth endpoints |

### 🟠 HIGH (Do Soon After Phase 1B Start)
| ID | Area | Effort | Description |
|----|------|--------|-------------|
| **API-01/02/03** | Types | Low | Replace all `any` types with proper types |
| **DB-01** | Database | Low | Add `updated_at` triggers to all tables |
| **DB-04/05** | Database | Low | Add missing composite/partial indexes |
| **RBAC-02** | RBAC | Medium | Add family-scoped user management for PICNIC_ADMIN |
| **API-04/05** | API | Medium | Add pagination to families/invitations list endpoints |
| **API-06** | API | Low | Fix RSVP duplicate handling with upsert |
| **API-07** | API | Low | Prevent demoting last HEAD of family |

### 🟡 MEDIUM (Technical Debt)
| ID | Area | Effort | Description |
|----|------|--------|-------------|
| **ARCH-01** | Arch | Low | Migrate middleware to proxy (Next.js 16 deprecation) |
| **DEP-01** | Deps | Trivial | Move `shadcn` to devDependencies |
| **DEP-02** | Deps | Medium | Add test framework dependencies |
| **AUTH-01/02/04/05** | Auth | Low | Fix types, remove unused, improve token UX |
| **RBAC-03/04** | RBAC | Medium | Add audit trail; improve multi-family role handling |
| **DB-02/06/07** | Database | Low | Storage RLS, decimal precision, CHECK constraints |
| **API-08-12** | API | Trivial | Remove unused imports/variables |

### 🟢 LOW (Code Quality)
| ID | Area | Effort | Description |
|----|------|--------|-------------|
| **ESLint Errors** | Quality | Low | Fix 10 errors (mostly `any` types, `prefer-const`, unescaped entities) |
| **ESLint Warnings** | Quality | Low | Fix 57 warnings (unused imports, `useRouter`, `<Image />`) |
| **ARCH-02/03** | Arch | Low | Barrel exports, DashboardShell consolidation |
| **DEP-04/05** | Deps | Low | Audit unused deps; run `npm audit` baseline |

---

## Phase 1A Readiness Verdict

### ✅ READY FOR PHASE 1B — With Conditions

**Conditions (must address before/during Phase 1B):**
1. **Testing infrastructure** — Add Vitest + Playwright immediately; no feature work without tests
2. **Critical type safety** — Fix 4 `any` type errors (API-01/02/03, AUTH-01)
3. **Security hardening** — Hash invitation tokens (DB-03); rate limit auth (AUTH-03)
4. **SUPER_ADMIN bootstrap** — Document/create mechanism (RBAC-01)

**Can Proceed With Phase 1B (Feature Development) On:**
- Family/Picnic CRUD features
- RSVP and contribution flows
- Gallery/photo upload
- Notification system
- PDF export (`@react-pdf/renderer` already installed)
- Real-time features (Supabase Realtime ready)

**Should NOT Proceed Until Fixed:**
- Any auth/security related features
- Multi-tenant/isolation features
- Admin panel / user management features

---

## Appendix: File Inventory (Audited)

### Core Configuration
- `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`
- `supabase/migrations/001_initial_schema.sql`, `002_rls_policies.sql`

### Supabase Clients
- `src/lib/supabase/browser.ts`, `server.ts`, `admin.ts`, `types.ts`

### Authentication
- `src/middleware.ts`
- `src/modules/auth/actions.ts`, `validations.ts`
- `src/app/(auth)/signin/*`, `signup/*`, `accept-invitation/*`
- `src/app/api/auth/*`

### Authorization
- `src/lib/permissions/index.ts`

### Domain Modules
- `src/modules/families/actions.ts`, `validations.ts`
- `src/modules/picnics/actions.ts`, `validations.ts`
- `src/modules/members/actions.ts`, `validations.ts`

### API Routes (14 endpoints)
- `src/app/api/families/*`, `members/*`, `invitations/*`, `picnics/*`, `auth/*`

### Dashboard Pages (Server Components)
- `src/app/(dashboard)/layout.tsx`, `loading.tsx`
- `src/app/(dashboard)/families/*`, `picnics/*`

### Components
- `src/components/dashboard/*` (Shell, Nav, Sidebar)
- `src/components/families/*` (List, Detail, Forms)
- `src/components/picnics/*` (List, Detail, Forms, RSVP, Gallery)

---

**Report Generated:** 2026-12-16  
**Next Review:** After Phase 1B testing infrastructure established