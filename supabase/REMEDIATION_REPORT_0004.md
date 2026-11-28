# Univxrse — Security Function Hardening Remediation Report (Migration 0004)

**Date:** 2026-11-26  
**Migration:** `0004_security_function_hardening.sql`  
**Scope:** Hardening of 5 SECURITY DEFINER helper functions from `0002_rls_policies.sql`  
**Trigger:** Security audit finding — caller-controllable `p_user_id` parameters enabling information disclosure

---

## Executive Summary

This remediation addresses a **critical information disclosure vulnerability** in the SECURITY DEFINER helper functions where the `p_user_id uuid DEFAULT auth.uid()` parameter allowed any authenticated caller to specify another user's UUID and probe their membership status and role assignments.

**Files Changed:**
- `supabase/migrations/0004_security_function_hardening.sql` (new migration)
- `supabase/README.md` (updated function signatures and security notes)

**Verifications:**
- ✅ `npm run lint` passes
- ✅ `npm run build` passes (TypeScript + static generation)

---

## Vulnerability Details

### CVE-Class: Information Disclosure / User Enumeration

**Root Cause:** All five SECURITY DEFINER functions accepted an optional `p_user_id` parameter defaulting to `auth.uid()`:

```sql
-- Original vulnerable signatures (0002_rls_policies.sql)
CREATE OR REPLACE FUNCTION public.is_university_member(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())
CREATE OR REPLACE FUNCTION public.has_role(p_role text, p_university_id uuid DEFAULT NULL, p_user_id uuid DEFAULT auth.uid())
CREATE OR REPLACE FUNCTION public.is_super_admin(p_user_id uuid DEFAULT auth.uid())
CREATE OR REPLACE FUNCTION public.is_university_admin(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())
CREATE OR REPLACE FUNCTION public.is_moderator(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())
```

**Attack Vector:** Any authenticated user could execute:
```sql
SELECT public.is_university_member('univ-uuid', 'target-user-uuid');
SELECT public.has_role('super_admin', NULL, 'target-user-uuid');
SELECT public.is_super_admin('target-user-uuid');
SELECT public.is_university_admin('univ-uuid', 'target-user-uuid');
SELECT public.is_moderator('univ-uuid', 'target-user-uuid');
```

**Impact:**
- **User enumeration**: Determine which users belong to which universities
- **Role probing**: Check if specific users hold privileged roles (super_admin, university_admin, moderator)
- **Reconnaissance**: Map university membership and role assignments across the user base

**Evidence from Phase 2B1.1 Audit Report:**
> "A malicious caller could invoke `has_role('super_admin', NULL, 'target-user-uuid')` to probe for super admins (information disclosure)." — AUDIT_REPORT.md:232

---

## Remediation Applied

### 1. Removed `p_user_id` Parameters Entirely (Primary Fix)

All four retained functions now use `auth.uid()` internally with **no caller-controllable parameter**:

| Function | Old Signature | New Signature |
|----------|---------------|---------------|
| `is_university_member` | `(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())` | `(p_university_id uuid)` |
| `has_role` | `(p_role text, p_university_id uuid DEFAULT NULL, p_user_id uuid DEFAULT auth.uid())` | `(p_role text, p_university_id uuid DEFAULT NULL)` |
| `is_super_admin` | `(p_user_id uuid DEFAULT auth.uid())` | `()` |
| `is_university_admin` | `(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())` | `(p_university_id uuid)` |

**Code Example (is_university_member):**
```sql
CREATE OR REPLACE FUNCTION public.is_university_member(p_university_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.university_memberships
        WHERE user_id = auth.uid()  -- Hardcoded, not parameterized
        AND university_id = p_university_id
        AND membership_status = 'active'
        AND verification_status = 'verified'
    );
$$;
```

### 2. Removed Unused `is_moderator()` Function

The `is_moderator()` function was defined in `0002_rls_policies.sql` but had **zero callers** — no RLS policy, view, trigger, or other function referenced it. Removing it eliminates dead attack surface.

```sql
DROP FUNCTION IF EXISTS public.is_moderator(uuid, uuid);
```

### 3. Revoked PUBLIC EXECUTE + Granted AUTHENTICATED EXECUTE

SECURITY DEFINER functions default to `EXECUTE` for `PUBLIC` (includes `anon`, `authenticated`, `service_role`). The original migration had commented `GRANT` statements but no explicit `REVOKE`.

```sql
-- Revoke from PUBLIC (defense-in-depth)
REVOKE EXECUTE ON FUNCTION public.is_university_member(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_university_admin(uuid) FROM PUBLIC;

-- Grant to authenticated (RLS policies invoke as table owner via SECURITY DEFINER)
GRANT EXECUTE ON FUNCTION public.is_university_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_university_admin(uuid) TO authenticated;
```

**Note:** `anon` is NOT granted EXECUTE — no RLS policy targeting `anon` uses these functions. `service_role` bypasses RLS entirely.

### 4. Hardened `SET search_path = ''` (Empty)

Changed from `SET search_path = public` to `SET search_path = ''` (empty string) on all functions. This prevents search_path injection attacks by ensuring no unqualified names can resolve to unexpected schemas.

### 5. Updated `user_roles` SELECT Policy

The original policy used a fragile self-referential subquery:
```sql
-- OLD (0002_rls_policies.sql lines 219-229)
CREATE POLICY "University admins can view university roles"
    ON user_roles FOR SELECT
    TO authenticated
    USING (
        university_id IN (
            SELECT university_id FROM public.user_roles
            WHERE user_id = auth.uid()
            AND role = 'university_admin'
        )
        OR public.is_super_admin()
    );
```

**New policy uses the hardened helper function:**
```sql
-- NEW (0004_security_function_hardening.sql)
DROP POLICY IF EXISTS "University admins can view university roles" ON public.user_roles;

CREATE POLICY "University admins can view university roles"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    );
```

Benefits: Cleaner, more maintainable, consistent with all other admin policies (programs, semesters, sections, subjects all use `public.is_university_admin()`).

---

## Compatibility Analysis

### Changes That BREAK Compatibility

| Consumer | Impact | Mitigation |
|----------|--------|------------|
| **Current RLS policies** | **NONE** — They already omit `p_user_id` and rely on default | No change needed |
| **Future RPC/admin endpoints** | **BREAKING** — Would need to call a different function or use `service_role` | Create separate `admin_has_role(target_user_id, ...)` with restricted grants |
| **Direct SQL queries by developers** | **BREAKING** — Ad-hoc queries checking other users fail | Document; use `service_role` for admin tasks |
| **Supabase Dashboard / CLI testing** | **BREAKING** — Can't test as another user | Use `SET ROLE` or `service_role` |

### Changes That PRESERVE Compatibility

| Consumer | Impact |
|----------|--------|
| All 29 existing RLS policies | None — signatures match invocation patterns |

**Verification:** All RLS policies in `0002_rls_policies.sql` invoke functions as:
```sql
public.is_university_member(university_id)
public.has_role('university_admin', university_id)
public.is_super_admin()
public.is_university_admin(university_id)
```
These calls match the new signatures exactly.

---

## Verification Checklist

Post-migration verification (manual, run in Supabase SQL Editor):

- [ ] **Function signatures:** All 4 retained functions have 0-1 parameters (no `p_user_id`)
- [ ] **is_moderator removed:** `SELECT * FROM pg_proc WHERE proname = 'is_moderator'` returns 0 rows
- [ ] **EXECUTE grants:** `PUBLIC` has no execute; `authenticated` has execute on all 4 functions
- [ ] **RLS policies work:** Authenticated users can only see their own data
- [ ] **University admins:** Can manage their university's data via `public.is_university_admin()`
- [ ] **Super admins:** Have global access via `public.is_super_admin()`
- [ ] **user_roles policy:** Uses `public.is_university_admin()` helper (not subquery)
- [ ] **Lint passes:** `npm run lint` ✅
- [ ] **Build passes:** `npm run build` ✅
- [ ] **Negative test:** `SELECT public.is_university_member('univ-uuid', 'other-user-uuid')` → ERROR (function does not exist)

---

## Security Posture Improvement

| Metric | Before | After |
|--------|--------|-------|
| Functions with caller-controllable user_id | 5 | 0 |
| Functions with default PUBLIC execute | 5 | 0 (revoked) |
| Unused functions in attack surface | 1 (`is_moderator`) | 0 |
| Search path injection protection | `SET search_path = public` | `SET search_path = ''` (empty) |
| Policy consistency (admin checks) | Mixed (subquery + helper) | Uniform (helper only) |

---

## Related Documentation

- **Audit Report:** `supabase/SECURITY_AUDIT_FUNCTIONS.md` — Complete analysis with findings
- **Migration:** `supabase/migrations/0004_security_function_hardening.sql` — Executable SQL
- **Architecture:** `supabase/README.md` — Updated function signatures and security notes
- **Previous Remediation:** `supabase/REMEDIATION_REPORT.md` — Phase 2B1.2 (schema, RLS, composite FKs)

---

**Prepared By:** Security Audit Follow-up (Phase 2B1.2+)  
**Next Review:** Pre-Phase 2B2 authentication implementation