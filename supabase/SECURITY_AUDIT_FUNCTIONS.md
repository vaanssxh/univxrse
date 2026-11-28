# Univxrse — Supabase SECURITY DEFINER Functions Security Audit

**Date:** 2026-11-26  
**Scope:** Audit of four SECURITY DEFINER helper functions (+ `is_moderator`) in `0002_rls_policies.sql`  
**Status:** Analysis Complete — Findings Documented Below

---

## Executive Summary

All five SECURITY DEFINER helper functions (`is_university_member`, `has_role`, `is_super_admin`, `is_university_admin`, `is_moderator`) are **exclusively invoked by RLS policies** within the same migration file. No application code, RPC calls, or other database objects reference these functions.

**Critical Finding:** The `DEFAULT auth.uid()` parameter on `p_user_id` allows any authenticated caller to specify another user's UUID, enabling potential information disclosure (role probing, membership status checking for arbitrary users). While current RLS policies invoke these functions without explicit `p_user_id` (relying on the default), the function signatures themselves expose this attack surface.

---

## 1. Complete Inventory of Functions

| Function | Parameters | Language | Returns | Current Invocation Context |
|----------|------------|----------|---------|---------------------------|
| `is_university_member(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())` | 2 (1 required, 1 default) | SQL | boolean | RLS policies only |
| `has_role(p_role text, p_university_id uuid DEFAULT NULL, p_user_id uuid DEFAULT auth.uid())` | 3 (1 required, 2 defaults) | PL/pgSQL | boolean | RLS policies only |
| `is_super_admin(p_user_id uuid DEFAULT auth.uid())` | 1 (0 required, 1 default) | SQL | boolean | RLS policies only |
| `is_university_admin(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())` | 2 (1 required, 1 default) | SQL | boolean | RLS policies only |
| `is_moderator(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())` | 2 (1 required, 1 default) | SQL | boolean | **Not currently used in any RLS policy** |

---

## 2. Invocation Analysis

### 2.1 RLS Policy Invocations (All in `0002_rls_policies.sql`)

All invocations are **schema-qualified** (`public.function_name()`) and **pass no explicit `p_user_id`** — they rely on the default `auth.uid()`:

```sql
-- Examples from migration:
public.is_university_member(university_id)           -- p_user_id defaults to auth.uid()
public.has_role('university_admin', university_id)   -- p_user_id defaults to auth.uid()
public.is_super_admin()                              -- p_user_id defaults to auth.uid()
public.is_university_admin(university_id)            -- p_user_id defaults to auth.uid()
```

**No RLS policy passes an explicit `p_user_id` argument.**

### 2.2 Application Code References

**ZERO references** in `src/` directory:
- No RPC calls (`supabase.rpc()`)
- No direct SQL execution
- No PostgREST function invocations
- No middleware or server actions calling these functions

### 2.3 Database Object References

**ZERO references** from other database objects:
- No other functions call these
- No views reference these
- No triggers call these
- Only RLS policies invoke them

### 2.4 `is_moderator` — Unused Function

The `is_moderator(p_university_id, p_user_id)` function is **defined but never invoked** by any RLS policy. It exists in the migration but has zero callers.

---

## 3. Security Findings

### Finding 1: Caller-Controllable `p_user_id` Parameter (HIGH)

**Location:** All 5 function definitions, `p_user_id uuid DEFAULT auth.uid()`

**Issue:** The `DEFAULT auth.uid()` makes `p_user_id` **optional and caller-overridable**. Any authenticated user can execute:
```sql
SELECT public.is_university_member('univ-uuid', 'target-user-uuid');
SELECT public.has_role('super_admin', NULL, 'target-user-uuid');
SELECT public.is_super_admin('target-user-uuid');
SELECT public.is_university_admin('univ-uuid', 'target-user-uuid');
SELECT public.is_moderator('univ-uuid', 'target-user-uuid');
```

**Impact:**
- **Information disclosure**: Enumerate which users are members of which universities
- **Role probing**: Check if specific users hold privileged roles (super_admin, university_admin, moderator)
- **Reconnaissance**: Map university membership and role assignments across users

**Current Mitigation:** RLS policies don't pass explicit `p_user_id`, but the **function signature itself** permits this. Since EXECUTE grants are commented out but default PUBLIC execute permissions exist on SECURITY DEFINER functions, any authenticated role can call these directly.

**Evidence from Audit Report (Phase 2B1.1):**
> "A malicious caller could invoke `has_role('super_admin', NULL, 'target-user-uuid')` to probe for super admins (information disclosure)." — AUDIT_REPORT.md:232

---

### Finding 2: Default PUBLIC EXECUTE on SECURITY DEFINER Functions (MEDIUM)

**Location:** Lines 95-99 of `0002_rls_policies.sql` (commented GRANT statements)

**Issue:** SECURITY DEFINER functions default to `EXECUTE` permission for `PUBLIC` (which includes `anon`, `authenticated`, `service_role`). The commented `GRANT EXECUTE TO authenticated` statements suggest intent to grant, but **absence of explicit REVOKE means PUBLIC retains execute**.

**Current State:**
```sql
-- GRANT EXECUTE ON FUNCTION public.is_university_member(uuid, uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.has_role(text, uuid, uuid) TO authenticated;
-- ... (all 5 functions)
```

**Risk:** Even though RLS policies invoke these as table owner (postgres), direct caller execution is possible unless explicitly revoked.

**Recommendation:** Add explicit `REVOKE EXECUTE ON FUNCTION ... FROM PUBLIC;` for all five functions.

---

### Finding 3: `has_role()` Accepts Arbitrary Role Strings — PARTIALLY MITIGATED (MEDIUM)

**Location:** `has_role()` function, lines 28-46

**Status:** **Validation added** in remediation (PL/pgSQL with approved role check):
```sql
IF p_role NOT IN ('student', 'moderator', 'university_admin', 'super_admin') THEN
    RETURN false;
END IF;
```

**Residual Risk:** While role validation prevents arbitrary string probing, the `p_user_id` override (Finding 1) still allows checking if a *specific target user* has any of the four valid roles.

---

### Finding 4: `is_moderator()` Defined But Unused (LOW/INFO)

**Location:** Lines 79-91

**Issue:** Function exists but no RLS policy invokes it. Dead code increases attack surface.

**Recommendation:** Remove if not needed, or add policies that use it (e.g., for content moderation features in Phase 2B2+).

---

### Finding 5: RLS Policy on `user_roles` — Potential Recursion (LOW)

**Location:** Policy "University admins can view university roles" (lines 219-229)

```sql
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

**Analysis:** This policy queries `user_roles` (the same table) in a subquery. However, because the helper functions are `SECURITY DEFINER`, they execute with elevated privileges and **do not re-evaluate RLS policies** — avoiding infinite recursion.

**Status:** Safe due to SECURITY DEFINER, but the subquery pattern is fragile. The remediation correctly migrated other policies to use `public.is_university_admin(university_id)` helper instead. This policy should be updated for consistency.

---

## 4. Recommended Corrections

### 4.1 Primary Fix: Remove `p_user_id` Parameters Entirely (RECOMMENDED)

**Change all 5 functions** to use `auth.uid()` internally with **no caller-controllable parameter**:

```sql
-- is_university_member
CREATE OR REPLACE FUNCTION public.is_university_member(p_university_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.university_memberships
        WHERE user_id = auth.uid()  -- Hardcoded, not parameterized
        AND university_id = p_university_id
        AND membership_status = 'active'
        AND verification_status = 'verified'
    );
$$;

-- has_role (PL/pgSQL)
CREATE OR REPLACE FUNCTION public.has_role(p_role text, p_university_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF p_role NOT IN ('student', 'moderator', 'university_admin', 'super_admin') THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid()  -- Hardcoded
        AND role = p_role
        AND (university_id = p_university_id OR (p_university_id IS NULL AND university_id IS NULL))
    );
END;
$$;

-- is_super_admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid()  -- Hardcoded
        AND role = 'super_admin'
        AND university_id IS NULL
    );
$$;

-- is_university_admin
CREATE OR REPLACE FUNCTION public.is_university_admin(p_university_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid()  -- Hardcoded
        AND university_id = p_university_id
        AND role = 'university_admin'
    );
$$;

-- is_moderator (if kept)
CREATE OR REPLACE FUNCTION public.is_moderator(p_university_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid()  -- Hardcoded
        AND university_id = p_university_id
        AND role = 'moderator'
    );
$$;
```

**Benefits:**
- Eliminates information disclosure via caller-specified `p_user_id`
- Simplifies function signatures
- Aligns with principle of least privilege
- No compatibility impact on current RLS policies (they already use defaults)

---

### 4.2 Alternative Fix (If Caller-Specified User ID Is Required for Future Admin Tooling)

If future admin dashboards/RPC need to check other users' roles:

```sql
-- Keep p_user_id but make it NON-DEFAULT and add explicit REVOKE
CREATE OR REPLACE FUNCTION public.has_role(p_role text, p_university_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Caller MUST explicitly provide all three parameters
    IF p_role NOT IN ('student', 'moderator', 'university_admin', 'super_admin') THEN
        RETURN false;
    END IF;
    RETURN EXISTS (...);
END;
$$;

-- Explicitly revoke PUBLIC execute (RLS policies work via SECURITY DEFINER without grants)
REVOKE EXECUTE ON FUNCTION public.has_role(text, uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_university_member(uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_university_admin(uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_moderator(uuid, uuid) FROM PUBLIC;

-- Grant ONLY to specific roles that need it (e.g., a future admin_rpc role)
-- GRANT EXECUTE ON FUNCTION ... TO admin_rpc;
```

**Trade-off:** Preserves flexibility for admin tooling but requires careful grant management.

---

### 4.3 Additional Required Changes

| Change | Priority | Description |
|--------|----------|-------------|
| `REVOKE EXECUTE ... FROM PUBLIC` on all 5 functions | HIGH | Eliminate default execute permission |
| Remove `is_moderator` or add policies using it | LOW | Remove dead code or implement |
| Update `user_roles` policy to use `public.is_university_admin()` helper | MEDIUM | Consistency, avoid subquery fragility |
| Document why `p_user_id` was removed | LOW | Future maintainability |

---

## 5. Compatibility Risk Assessment

### Changes That BREAK Compatibility (if `p_user_id` removed):

| Consumer | Impact | Mitigation |
|----------|--------|------------|
| **Current RLS policies** | **NONE** — They already omit `p_user_id` and rely on default | No change needed |
| **Future RPC/admin endpoints** | **BREAKING** — Would need to call a different function or use service_role | Create separate `admin_has_role(target_user_id, ...)` with restricted grants |
| **Direct SQL queries by developers** | **BREAKING** — Ad-hoc queries checking other users fail | Document; use service_role for admin tasks |
| **Supabase Dashboard / CLI testing** | **BREAKING** — Can't test as another user | Use `SET ROLE` or service_role |

### Changes That PRESERVE Compatibility (if keeping `p_user_id` with REVOKE):

| Consumer | Impact |
|----------|--------|
| Current RLS policies | None |
| Future admin RPC | Works with explicit grants |
| Direct testing | Requires explicit grant to testing role |

---

## 6. Final Recommendation

**Adopt Fix 4.1 (Remove `p_user_id` parameters entirely).**

**Rationale:**
1. **Zero current consumers** require caller-specified `p_user_id` — all RLS policies use defaults
2. **Eliminates entire class** of information disclosure vulnerabilities
3. **Simplifies security model** — functions can only answer "what about ME?" not "what about USER X?"
4. **Future admin tooling** should use `service_role` (bypasses RLS) or dedicated admin RPC functions with explicit grants, not these helper functions
5. **Aligns with Phase 2B1.2 remediation philosophy** — least privilege, no unnecessary attack surface

**Implementation Order:**
1. Apply corrected function definitions (remove `p_user_id` defaults)
2. Add `REVOKE EXECUTE ... FROM PUBLIC` for defense-in-depth
3. Remove `is_moderator` (unused) or add moderation policies if Phase 2B2 needs them
4. Update `user_roles` SELECT policy to use `public.is_university_admin()` helper
5. Verify `npm run lint` and `npm run build` still pass
6. Test RLS policies with various authenticated users

---

## 7. Verification Checklist

After applying fixes, verify:

- [ ] All 5 functions have no `p_user_id` parameter (or it's non-default with REVOKE)
- [ ] `REVOKE EXECUTE ON FUNCTION ... FROM PUBLIC` executed for all 5
- [ ] RLS policies still work: authenticated users can only see their own data
- [ ] University admins can manage their university's data
- [ ] Super admins have global access
- [ ] `is_moderator` either removed or has active policies
- [ ] `user_roles` policy uses `public.is_university_admin()` helper
- [ ] `npm run lint` ✅
- [ ] `npm run build` ✅
- [ ] Manual test: `SELECT public.is_university_member('univ-uuid', 'other-user-uuid')` → ERROR (function signature mismatch) or no row returned

---

**Report Prepared By:** Security Audit (Phase 2B1.2 Follow-up)  
**Next Review:** Post-remediation verification before Phase 2B2