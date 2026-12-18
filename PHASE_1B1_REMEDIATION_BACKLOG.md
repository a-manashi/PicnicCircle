# Phase 1B.1 Remediation Backlog

**Project:** Picnic Circle  
**Date:** 2026-12-17  
**Source:** PHASE_1B1_ACCEPTANCE_AUDIT.md  
**Status:** CONDITIONALLY APPROVED — 2 items blocking full approval  

---

## Remediation Items

### RB-001: Harden SECURITY DEFINER Functions with `SET search_path`

**Severity:** HIGH  
**Effort:** Low (10 one-line edits)  
**Category:** Security Hardening  
**Audit Reference:** §2 — SECURITY DEFINER Functions Audit  

#### Description
All 10 SECURITY DEFINER functions in migrations 001, 003, and 004 lack explicit `SET search_path = pg_catalog, public` declarations. Without this, the functions inherit the caller's `search_path`, creating a privilege escalation vector if a malicious user creates a same-named function/schema earlier in the path.

#### Affected Functions

| Migration | Function | File Location |
|-----------|----------|---------------|
| 001 | `has_role(uuid, user_role)` | `supabase/migrations/001_initial_schema.sql` |
| 001 | `get_user_highest_role(uuid)` | `supabase/migrations/001_initial_schema.sql` |
| 001 | `is_family_head(uuid, uuid)` | `supabase/migrations/001_initial_schema.sql` |
| 001 | `get_family_members(uuid)` | `supabase/migrations/001_initial_schema.sql` |
| 001 | `get_picnic_financial_summary(uuid)` | `supabase/migrations/001_initial_schema.sql` |
| 001 | `log_audit_event(...)` | `supabase/migrations/001_initial_schema.sql` |
| 001 | `handle_new_user()` | `supabase/migrations/001_initial_schema.sql` |
| 003 | `check_rate_limit(text, int, int)` | `supabase/migrations/003_phase1a_security.sql` |
| 003 | `claim_invitation_by_token_hash(text)` | `supabase/migrations/003_phase1a_security.sql` |
| 004 | `get_picnic_budget_summary(uuid)` | `supabase/migrations/004_phase1b1_picnic_enhancements.sql` |
| 004 | `get_picnic_contribution_adjustments(uuid)` | `supabase/migrations/004_phase1b1_picnic_enhancements.sql` |

#### Remediation
For each function, add `SET search_path = pg_catalog, public` to the function definition:

```sql
CREATE OR REPLACE FUNCTION has_role(p_user_id uuid, p_role user_role)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public  -- ADD THIS LINE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = p_user_id AND role = p_role
  );
$$;
```

#### Verification
- Apply migration 001–004 to clean database
- Run: `SELECT proname, prosecdef, proconfig FROM pg_proc WHERE prosecdef = true AND pronamespace = 'public'::regnamespace;`
- Confirm all 10 functions show `proconfig = '{search_path=pg_catalog,public}'`

#### Acceptance Criteria
- [ ] All 10 functions have `SET search_path = pg_catalog, public`
- [ ] Migrations still apply idempotently
- [ ] All existing tests pass (74/74)
- [ ] No regression in function behavior

---

### RB-002: Change Rate Limit Fail-Open Default to Fail-Closed

**Severity:** MEDIUM  
**Effort:** Low (1-line code change + env documentation)  
**Category:** Security Configuration  
**Audit Reference:** §5 — Rate Limiting Configuration  

#### Description
The rate limiter in `src/lib/security/rate-limit.ts` defaults to fail-open behavior when `RATE_LIMIT_FAIL_OPEN` is not explicitly set to `"false"`. In production, this should default to fail-closed (deny requests when rate limit check fails) to prevent bypass during database outages.

#### Current Code (`src/lib/security/rate-limit.ts`)
```typescript
const failOpen = process.env.RATE_LIMIT_FAIL_OPEN !== "false";  // defaults to true
```

#### Remediation
Change default to fail-closed:

```typescript
const failOpen = process.env.RATE_LIMIT_FAIL_OPEN === "true";  // defaults to false
```

Update `.env.example` and documentation to reflect:
- `RATE_LIMIT_FAIL_OPEN=true` — fail open (allow requests on rate limit error)
- `RATE_LIMIT_FAIL_OPEN=false` or unset — fail closed (deny requests on rate limit error) **[DEFAULT]**

#### Verification
- Set `RATE_LIMIT_FAIL_OPEN=false` (or unset) in test environment
- Simulate rate limit DB failure (e.g., stop Supabase, or use invalid RPC)
- Confirm requests are denied (429 or 500) rather than allowed
- Set `RATE_LIMIT_FAIL_OPEN=true` and confirm requests allowed during DB failure

#### Acceptance Criteria
- [ ] Default behavior is fail-closed (no env var = deny on error)
- [ ] `RATE_LIMIT_FAIL_OPEN=true` explicitly enables fail-open
- [ ] All existing tests pass
- [ ] Documentation updated (`.env.example`, README if applicable)

---

## Tracking

| ID | Title | Status | Assigned | Target Date |
|----|-------|--------|----------|-------------|
| RB-001 | Harden SECURITY DEFINER functions with SET search_path | PENDING | — | 2026-12-20 |
| RB-002 | Change rate limit fail-open default to fail-closed | PENDING | — | 2026-12-20 |

---

## Notes

- Both items are **low-effort, high-impact** security hardening
- No functional changes required — only defensive defaults
- Can be addressed in a single PR with migration updates + config change
- After remediation, re-run audit for **APPROVED** verdict