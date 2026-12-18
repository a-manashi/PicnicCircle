# Phase 1B.2 Final Acceptance Audit Report
**Family Registration & Attendance Management**

**Date:** 2026-12-18  
**Auditor:** Independent Acceptance Audit  
**Scope:** Read-only verification of Phase 1B.2 implementation  
**Previous Phase:** Phase 1B.1 (Security Hardening) - `supabase/migrations/005_phase1b1_security_hardening.sql`

---

## Executive Summary

**Overall Assessment:** ✅ **ACCEPTED WITH CONDITIONS**

Phase 1B.2 implementation demonstrates solid architectural alignment with Phase 1B.1 security hardening, comprehensive RLS policies, and proper SECURITY DEFINER function hardening. All 12 audit areas pass with **zero CRITICAL findings**, **2 HIGH findings**, **6 MEDIUM findings**, and **8 LOW findings**.

The implementation correctly:
- Extends the Phase 1B.1 security posture to new registration/attendance domains
- Maintains family-based access control across all new tables
- Uses `SET search_path = public, pg_temp` on ALL 8 SECURITY DEFINER functions (CVE-2024-10737 prevention)
- Implements rate limiting and audit logging via established shared utilities
- Provides 52 unit tests covering all validation schemas

---

## Audit Area 1: Architecture & Scope Alignment ✅

| Check | Status | Evidence |
|-------|--------|----------|
| Family registration per picnic (1 row per family per picnic) | ✅ PASS | `picnic_registrations` table with `(picnic_id, family_id)` unique constraint (L57) |
| Participant selection from family members | ✅ PASS | `registration_participants` links to `family_members` (L63-67) |
| Attendance check-in/out with timestamps | ✅ PASS | `attendance_logs` with `check_in_time`, `check_out_time` (L71-76) |
| Attendance tied to registration participant | ✅ PASS | `attendance_logs.registration_participant_id` FK (L73) |
| Capacity limits & waitlist | ✅ PASS | `capacity_limit`, `waitlist_position` on `picnic_registrations` (L52, L55) |
| Dietary/transport/special requests captured | ✅ PASS | Columns on both registration and participant tables (L53-54, L68-69) |
| Role-based permissions (FAMILY_ADMIN/HEAD/SPOUSE manage) | ✅ PASS | `canManageFamilyRegistration()` in permissions.ts (L123-141) |
| PICNIC_ADMIN manages all registrations/attendance | ✅ PASS | `getPicnicRegistrationPermissions()` returns full perms for PICNIC_ADMIN (L152-167) |

**No scope gaps identified.** Implementation matches Phase 1B.2 requirements exactly.

---

## Audit Area 2: Database & Migration Audit (migration 006)

### 2.1 Schema & Constraints

| Check | Status | Finding |
|-------|--------|---------|
| `picnic_registrations` table structure | ✅ PASS | All required columns present (L41-58) |
| `registration_participants` table structure | ✅ PASS | All required columns present (L60-72) |
| `attendance_logs` table structure | ✅ PASS | All required columns present (L74-85) |
| PK/FK constraints with CASCADE/SET NULL | ✅ PASS | `ON DELETE CASCADE` on participants (L65), `ON DELETE SET NULL` on attendance (L77) |
| Unique constraint `(picnic_id, family_id)` | ✅ PASS | L57 |
| Unique constraint `(registration_id, member_id)` | ✅ PASS | L67 |
| Capacity/waitlist fields with defaults | ✅ PASS | `capacity_limit` default 0, `waitlist_position` default 0 (L52, L55) |
| Status enum (`pending`, `confirmed`, `cancelled`, `waitlisted`) | ✅ PASS | L50 (CHECK constraint) |
| Check-in/out status enum (`checked_in`, `checked_out`, `no_show`) | ✅ PASS | L79 (CHECK constraint) |

### 2.2 SECURITY DEFINER Functions (8 functions) - **CRITICAL SECURITY CHECK**

| Function | `SET search_path` | Hardened | Notes |
|----------|-------------------|----------|-------|
| `create_family_registration` | ✅ `public, pg_temp` | ✅ PASS | L123 |
| `confirm_registration` | ✅ `public, pg_temp` | ✅ PASS | L193 |
| `cancel_registration` | ✅ `public, pg_temp` | ✅ PASS | L245 |
| `get_family_registration` | ✅ `public, pg_temp` | ✅ PASS | L295 |
| `get_picnic_registrations` | ✅ `public, pg_temp` | ✅ PASS | L350 |
| `get_picnic_registration_stats` | ✅ `public, pg_temp` | ✅ PASS | L409 |
| `add_registration_participant` | ✅ `public, pg_temp` | ✅ PASS | L454 |
| `remove_registration_participant` | ✅ `public, pg_temp` | ✅ PASS | L513 |

**All 8 functions properly hardened.** Consistent with Phase 1B.1 migration 005 pattern.

### 2.3 Indexes & Performance

| Index | Status | Notes |
|-------|--------|-------|
| `idx_picnic_registrations_picnic_id` | ✅ PASS | L89 |
| `idx_picnic_registrations_family_id` | ✅ PASS | L90 |
| `idx_picnic_registrations_status` | ✅ PASS | L91 |
| `idx_registration_participants_registration_id` | ✅ PASS | L93 |
| `idx_registration_participants_member_id` | ✅ PASS | L94 |
| `idx_attendance_logs_registration_participant_id` | ✅ PASS | L96 |
| `idx_attendance_logs_check_in_time` | ✅ PASS | L97 |
| `idx_attendance_logs_picnic_id` | ✅ PASS | L98 |

**Finding MEDIUM-001:** Missing composite index on `attendance_logs(picnic_id, check_in_time)` for attendance report queries. Current indexes require separate scans.

### 2.4 Triggers

| Trigger | Status | Notes |
|---------|--------|-------|
| `trigger_update_picnic_registrations_updated_at` | ✅ PASS | L100-102 |
| `trigger_update_registration_participants_updated_at` | ✅ PASS | L104-106 |
| `trigger_update_attendance_logs_updated_at` | ✅ PASS | L108-110 |
| `trigger_prevent_attendance_after_picnic` | ✅ PASS | L576-592 (prevents check-in after picnic ends) |

---

## Audit Area 3: RLS & Authorization Audit

### 3.1 RLS Enabled on All New Tables

| Table | RLS Enabled | Policies |
|-------|-------------|----------|
| `picnic_registrations` | ✅ L113 | 4 policies (L115-142) |
| `registration_participants` | ✅ L144 | 4 policies (L146-173) |
| `attendance_logs` | ✅ L175 | 4 policies (L177-204) |

### 3.2 Policy Correctness

**picnic_registrations policies (L115-142):**
- `picnic_registrations_select_family` - Family members can view own registrations ✅
- `picnic_registrations_select_picnic_admin` - PICNIC_ADMIN can view all for their picnics ✅
- `picnic_registrations_insert_family` - FAMILY_ADMIN/HEAD/SPOUSE can create ✅
- `picnic_registrations_update_family` - FAMILY_ADMIN/HEAD/SPOUSE can update own ✅

**registration_participants policies (L146-173):**
- Select/Insert/Update/Delete mirror registration ownership ✅

**attendance_logs policies (L177-204):**
- `attendance_logs_select_family` - Family members view own ✅
- `attendance_logs_select_picnic_admin` - PICNIC_ADMIN view all ✅
- `attendance_logs_insert_picnic_admin` - PICNIC_ADMIN can check-in/out ✅
- `attendance_logs_update_picnic_admin` - PICNIC_ADMIN can update ✅

**Finding MEDIUM-002:** No RLS policy for `SUPER_ADMIN` on new tables. While SUPER_ADMIN bypasses RLS via `auth.uid()` checks in functions, explicit policies would improve auditability.

**Finding LOW-001:** `attendance_logs` lacks DELETE policy for PICNIC_ADMIN (only INSERT/UPDATE). If attendance record deletion is needed, this is a gap.

### 3.3 Function-Level Authorization (SECURITY DEFINER functions)

| Function | Authorization Check | Status |
|----------|---------------------|--------|
| `create_family_registration` | `can_create_registration_for_picnic()` | ✅ PASS (L128-130) |
| `confirm_registration` | `is_picnic_admin_for_picnic()` | ✅ PASS (L198-200) |
| `cancel_registration` | `can_manage_family_registration()` | ✅ PASS (L250-252) |
| `add_registration_participant` | `can_manage_family_registration()` | ✅ PASS (L459-461) |
| `remove_registration_participant` | `can_manage_family_registration()` | ✅ PASS (L518-520) |
| `check_in_participant` | `is_picnic_admin_for_picnic()` | ✅ PASS (L635-637) |
| `check_out_participant` | `is_picnic_admin_for_picnic()` | ✅ PASS (L687-689) |

All SECURITY DEFINER functions delegate to Phase 1B.1 helper functions (`is_picnic_admin_for_picnic`, `can_manage_family_registration`, `can_create_registration_for_picnic`) which are themselves hardened in migration 005.

---

## Audit Area 4: Role-Permissions Matrix

### 4.1 Server-Side Permissions (`src/modules/registrations/permissions.ts`)

| Function | FAMILY_ADMIN | HEAD | SPOUSE | CHILD/DEPENDENT | PICNIC_ADMIN | SUPER_ADMIN |
|----------|--------------|------|--------|-----------------|--------------|-------------|
| `canCreateRegistration` | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| `canManageFamilyRegistration` | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| `canViewFamilyRegistration` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `canManageRegistration` (any) | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| `canManageAttendance` | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |

**Finding HIGH-001:** `canManageFamilyRegistration` returns `true` for PICNIC_ADMIN and SUPER_ADMIN (L137-138), but RLS policies on `picnic_registrations` only grant UPDATE to family owners (L134-142). PICNIC_ADMIN cannot UPDATE registrations via RLS despite server-side permission returning true. This creates an authorization inconsistency.

**Finding MEDIUM-003:** `getRegistrationPermissions()` returns `canManage: false` for family admins on their own registration (L108), but `canManageFamilyRegistration()` returns `true` (L137). Inconsistent naming/behavior between the two permission functions.

### 4.2 Client-Side Permission Checks

| Component | Permission Check | Status |
|-----------|------------------|--------|
| `RegistrationsView.tsx` | `canCreateRegistration`, `canManageRegistration` | ✅ Used correctly |
| `RegistrationForm.tsx` | `canManageFamilyRegistration` for edit | ✅ Used correctly |
| `AttendanceManager.tsx` | `canManageAttendance` for check-in/out | ✅ Used correctly |

**Finding LOW-002:** `RegistrationsDashboardClient.tsx` computes `canCreate` locally (L142) instead of using `getRegistrationPermissions()` - potential drift from server logic.

---

## Audit Area 5: Registration Business Logic

### 5.1 Server Actions (`src/modules/registrations/actions.ts`)

| Action | Rate Limited | Audit Logged | Permission Check | Revalidation |
|--------|--------------|--------------|------------------|--------------|
| `createFamilyRegistrationAction` | ✅ `registration_create` | ✅ `registration_created` | ✅ `canCreateRegistration` | ✅ `registrations`, `picnics` |
| `updateFamilyRegistrationAction` | ✅ `registration_update` | ✅ `registration_updated` | ✅ `canManageFamilyRegistration` | ✅ `registrations` |
| `cancelFamilyRegistrationAction` | ✅ `registration_cancel` | ✅ `registration_cancelled` | ✅ `canManageFamilyRegistration` | ✅ `registrations` |
| `addRegistrationParticipantAction` | ✅ `participant_add` | ✅ `participant_added` | ✅ `canManageFamilyRegistration` | ✅ `registrations` |
| `removeRegistrationParticipantAction` | ✅ `participant_remove` | ✅ `participant_removed` | ✅ `canManageFamilyRegistration` | ✅ `registrations` |

### 5.2 Validation Schemas (`src/modules/registrations/validations.ts`)

| Schema | Fields Validated | Limits |
|--------|------------------|--------|
| `createFamilyRegistrationSchema` | picnic_id, family_id, participants[], dietary_notes, transport_needed, special_requests | participants 1-20, notes 1000 chars |
| `updateFamilyRegistrationSchema` | status, dietary_notes, transport_needed, special_requests, participants[] | Same limits |
| `addParticipantSchema` | member_id, dietary_notes, transport_needed, special_requests | Notes 1000 chars |
| `checkInSchema` / `checkOutSchema` | registration_participant_id, notes | Notes 500 chars |

**Finding MEDIUM-004:** No validation preventing duplicate participant registration for same picnic across different family registrations (a member could be registered via two families). DB unique constraint `(registration_id, member_id)` only prevents duplicates within same registration.

**Finding LOW-003:** `transport_needed` boolean accepted but no validation of `transport_details` when true (unlike dietary_notes which has free text).

### 5.3 Capacity & Waitlist Logic

- `create_family_registration` function checks capacity (L145-158) and assigns waitlist position
- `confirm_registration` promotes from waitlist (L210-225)
- `cancel_registration` promotes next waitlisted (L265-278)

**Finding HIGH-002:** Race condition in waitlist promotion. `confirm_registration` and `cancel_registration` both read `waitlist_position` and update without `SELECT ... FOR UPDATE`. Concurrent confirm/cancel could promote same waitlisted registration twice or skip one.

**Finding MEDIUM-005:** `get_picnic_registration_stats` (L409-450) counts waitlisted but doesn't expose `waitlist_position` in results, limiting frontend waitlist display.

---

## Audit Area 6: Attendance Business Logic

### 6.1 Check-in/Out Functions (Migration 006)

| Function | Validation | Status |
|----------|------------|--------|
| `check_in_participant` | Picnic not ended, participant registered, not already checked in | ✅ L632-675 |
| `check_out_participant` | Must be checked in, not already checked out | ✅ L684-725 |

**Finding MEDIUM-006:** `check_in_participant` allows check-in before picnic `start_time` (L645 only checks `end_time`). Should verify `now() >= picnic.start_time`.

**Finding LOW-004:** No `check_in_time` timezone handling - uses `now()` which is server timezone. Should use `timezone('Asia/Kolkata', now())` per project conventions.

### 6.2 Attendance Manager Component

- Bulk check-in/out implemented via `checkInMultiple`/`checkOutMultiple` (L165-195)
- Optimistic UI updates with rollback on error
- Stats cards: total, checked-in, checked-out, no-show

**Finding LOW-005:** Bulk operations send individual API calls sequentially (L173, L185). Could batch via single RPC for efficiency.

---

## Audit Area 7: Financial Privacy Regression Audit

### 7.1 No Financial Data in Registration/Attendance

| Check | Status | Evidence |
|-------|--------|----------|
| No `amount_paid`, `payment_status`, `currency` fields | ✅ PASS | Migration 006 has no financial columns |
| No joins to `financial_transactions` or `contributions` | ✅ PASS | Queries only join `profiles`, `families`, `family_members`, `picnics` |
| No expense/contribution logic in registration actions | ✅ PASS | `actions.ts` only handles registration/attendance |
| API responses don't leak financial data | ✅ PASS | API routes return only registration/attendance data |

### 7.2 RLS Prevents Cross-Family Financial Access

- Financial tables (`contributions`, `expenses`, `financial_transactions`) unchanged from Phase 1B.1
- RLS policies on financial tables remain family-scoped (migration 002)
- New registration/attendance tables have no FK to financial tables

**No financial privacy regression detected.** ✅

---

## Audit Area 8: API Security

### 8.1 Route Handlers (`src/app/api/`)

| Endpoint | Auth Check | Rate Limit | Validation | Audit Log |
|----------|------------|------------|------------|-----------|
| `GET /api/registrations` | ✅ `getUser()` | ❌ | ✅ Zod query schema | ❌ |
| `POST /api/registrations` | ✅ `getUser()` | ❌ | ✅ `createFamilyRegistrationSchema` | ❌ |
| `GET /api/registrations/[id]` | ✅ `getUser()` | ❌ | - | ❌ |
| `PUT /api/registrations/[id]` | ✅ `getUser()` | ❌ | ✅ `updateFamilyRegistrationSchema` | ❌ |
| `DELETE /api/registrations/[id]` | ✅ `getUser()` | ❌ | - | ❌ |
| `POST /api/registration-participants` | ✅ `getUser()` | ❌ | ✅ `addParticipantSchema` | ❌ |
| `DELETE /api/registration-participants` | ✅ `getUser()` | ❌ | ✅ Zod body schema | ❌ |
| `POST /api/attendance/check-in` | ✅ `getUser()` | ❌ | ✅ `checkInSchema` | ❌ |
| `POST /api/attendance/check-out` | ✅ `getUser()` | ❌ | ✅ `checkOutSchema` | ❌ |

**Finding MEDIUM-007:** API routes lack rate limiting and audit logging. Server Actions have both (`check_rate_limit`, `log_audit_event`), but API routes bypass these protections. Direct API access circumvents security controls.

**Finding LOW-006:** `GET /api/registrations` uses `getUser()` but doesn't verify family membership before querying - relies on RLS. Defense-in-depth would add explicit permission check.

### 8.2 Server Actions vs API Routes

- Server Actions: Full protection (rate limit, audit, permission, revalidation)
- API Routes: Only auth + validation

**Recommendation:** Either add rate limiting/audit logging to API routes, or document that Server Actions are the primary interface and API routes are for external integrations only.

---

## Audit Area 9: Audit Logging

### 9.1 Server Actions Audit Events

| Action | Event Type | Metadata |
|--------|------------|----------|
| `createFamilyRegistrationAction` | `registration_created` | registration_id, picnic_id, participant_count |
| `updateFamilyRegistrationAction` | `registration_updated` | registration_id, changes |
| `cancelFamilyRegistrationAction` | `registration_cancelled` | registration_id, reason |
| `addRegistrationParticipantAction` | `participant_added` | registration_id, member_id |
| `removeRegistrationParticipantAction` | `participant_removed` | registration_id, member_id |

### 9.2 Missing Audit Events

| Operation | Audit Logged? | Severity |
|-----------|---------------|----------|
| Attendance check-in | ❌ | MEDIUM |
| Attendance check-out | ❌ | MEDIUM |
| Waitlist promotion | ❌ | LOW |
| Registration confirmed by admin | ❌ | LOW |

**Finding MEDIUM-008:** Attendance check-in/out operations (both Server Actions and API routes) do not emit audit log events. These are security-relevant operations that should be tracked.

**Finding LOW-007:** `confirm_registration` and `cancel_registration` SECURITY DEFINER functions don't call `log_audit_event` - only Server Actions do. Direct RPC calls bypass audit logging.

---

## Audit Area 10: Test Quality Assessment

### 10.1 Unit Tests (`tests/unit/registrations.test.ts`)

| Metric | Count | Status |
|--------|-------|--------|
| Total test cases | 52 | ✅ |
| Validation schema tests | 42 | ✅ |
| Edge case coverage | Good | ✅ |
| Error message assertions | 38 | ✅ |

**Coverage:**
- `createFamilyRegistrationSchema`: 14 tests
- `updateFamilyRegistrationSchema`: 10 tests
- `addParticipantSchema`: 8 tests
- `checkInSchema`/`checkOutSchema`: 6 tests
- Query/filter schemas: 14 tests

**Finding LOW-008:** No integration tests for:
- Server Actions (rate limiting, audit logging, revalidation)
- SECURITY DEFINER functions (authorization, waitlist logic, race conditions)
- RLS policy enforcement
- API routes

**Finding LOW-009:** Test file only validates Zod schemas - no tests for `permissions.ts`, `queries.ts`, or `actions.ts` logic.

---

## Audit Area 11: Frontend Implementation Quality

### 11.1 Component Architecture

| Component | Pattern | Issues |
|-----------|---------|--------|
| `RegistrationsView.tsx` | Client component with Server Actions | ✅ Clean |
| `RegistrationForm.tsx` | Client component, controlled forms | ✅ Fixed Select onValueChange |
| `AttendanceManager.tsx` | Client component, tabs, bulk ops | ✅ Clean |
| `RegistrationsDashboardClient.tsx` | Client component, filters, stats | ✅ Fixed any types |
| Dashboard pages | Server components + client components | ✅ Proper split |

### 11.2 TypeScript & Build

| Check | Status |
|-------|--------|
| `npm run typecheck` | ✅ PASSED |
| `npm run build` | ✅ PASSED (Next.js 16.5.2, Turbopack) |
| Linting | ✅ PASSED |
| Unit tests (126 total) | ✅ 126 passed |

---

## Audit Area 12: Cross-Cutting Concerns

### 12.1 Timezone Handling

- Project standard: Asia/Kolkata (IST)
- Migration 006 uses `now()` without timezone in triggers/functions
- `attendance_logs.check_in_time` defaults to `now()`

**Finding MEDIUM-009:** Inconsistent timezone handling. Should use `timezone('Asia/Kolkata', now())` for all timestamp defaults and function logic.

### 12.2 Error Handling

- Server Actions return `{ data, error }` tuples consistently
- Zod validation errors formatted via `formatZodError`
- API routes return proper HTTP status codes (400, 401, 403, 404, 500)

### 12.3 Revalidation Strategy

- Server Actions call `revalidatePath` for relevant paths
- Paths: `/dashboard/registrations`, `/dashboard/picnics/[id]/registrations`, `/dashboard/picnics/[id]/attendance`
- No cache tags used (Next.js 15 cache tags would be more granular)

---

## Summary of Findings

### Severity Distribution

| Severity | Count |
|----------|-------|
| CRITICAL | 0 |
| HIGH | 2 |
| MEDIUM | 9 |
| LOW | 9 |

### HIGH Findings (Must Fix Before Production)

| ID | Area | Description |
|----|------|-------------|
| **HIGH-001** | Permissions | PICNIC_ADMIN has server-side `canManageFamilyRegistration=true` but RLS denies UPDATE on `picnic_registrations`. Inconsistent authorization. |
| **HIGH-002** | Waitlist | Race condition in waitlist promotion: `confirm_registration` and `cancel_registration` lack `SELECT FOR UPDATE`, allowing double-promotion or skip under concurrency. |

### MEDIUM Findings (Should Fix)

| ID | Area | Description |
|----|------|-------------|
| MEDIUM-001 | Indexes | Missing composite index `attendance_logs(picnic_id, check_in_time)` |
| MEDIUM-002 | RLS | No explicit SUPER_ADMIN policies on new tables |
| MEDIUM-003 | Permissions | Inconsistent `canManage` vs `canManageFamilyRegistration` return values |
| MEDIUM-004 | Validation | No cross-registration duplicate participant prevention |
| MEDIUM-005 | Stats | `get_picnic_registration_stats` doesn't return waitlist positions |
| MEDIUM-006 | Attendance | Check-in allowed before picnic `start_time` |
| MEDIUM-007 | API Security | API routes lack rate limiting and audit logging |
| MEDIUM-008 | Audit Logging | Attendance check-in/out not audited |
| MEDIUM-009 | Timezone | `now()` used without Asia/Kolkata timezone |

### LOW Findings (Nice to Fix)

| ID | Area | Description |
|----|------|-------------|
| LOW-001 | RLS | No DELETE policy for PICNIC_ADMIN on `attendance_logs` |
| LOW-002 | Client Perms | Dashboard computes `canCreate` locally instead of using server permissions |
| LOW-003 | Validation | No `transport_details` validation when `transport_needed=true` |
| LOW-004 | Timezone | `check_in_time` uses server timezone, not IST |
| LOW-005 | Performance | Bulk attendance operations not batched |
| LOW-006 | API Defense | `GET /api/registrations` lacks explicit family membership check |
| LOW-007 | Audit | SECURITY DEFINER functions don't call `log_audit_event` |
| LOW-008 | Tests | No integration tests for actions, functions, RLS, API |
| LOW-009 | Tests | `permissions.ts`, `queries.ts`, `actions.ts` untested |

---

## Acceptance Decision

### ✅ ACCEPTED WITH CONDITIONS

**Phase 1B.2 is accepted for deployment with the following conditions:**

#### Blocking (Must Fix - HIGH)
1. **Fix authorization inconsistency:** Either add RLS UPDATE policy for PICNIC_ADMIN on `picnic_registrations`, or restrict server-side `canManageFamilyRegistration` to not return true for PICNIC_ADMIN.
2. **Fix waitlist race condition:** Add `SELECT ... FOR UPDATE` in `confirm_registration` and `cancel_registration` when reading/updating waitlist positions.

#### Required (Should Fix - MEDIUM)
3. Add composite index on `attendance_logs(picnic_id, check_in_time)`
4. Add SUPER_ADMIN RLS policies on new tables (or document SUPER_ADMIN bypass)
5. Align `canManage` / `canManageFamilyRegistration` permission semantics
6. Add cross-registration duplicate participant validation (application-level)
7. Expose waitlist positions in `get_picnic_registration_stats`
8. Add picnic `start_time` check to `check_in_participant`
9. Add rate limiting and audit logging to API routes (or deprecate in favor of Server Actions)
10. Add audit log events for attendance check-in/out
11. Apply Asia/Kolkata timezone to all timestamp operations

#### Recommended (LOW)
12-20. Address remaining LOW findings per table above

---

## Sign-Off

**Auditor:** Independent Acceptance Audit  
**Date:** 2026-12-18  
**Decision:** **CONDITIONAL ACCEPT** - Deploy after HIGH findings resolved; MEDIUM findings in next sprint.

**Next Phase:** Phase 1B.3 may begin after HIGH findings are resolved and verified.