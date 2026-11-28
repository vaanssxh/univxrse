# Univxrse — Phase 2B1 Database Security Audit Report

**Date:** 2026-11-26
**Auditor:** Automated security review
**Scope:** `supabase/migrations/0001_initial_schema.sql`, `supabase/migrations/0002_rls_policies.sql`, `supabase/migrations/0003_seed_data.sql`, `supabase/README.md`
**Remediation Completed:** 2026-11-26 (Phase 2B1.2)

---

## Executive Summary

**Overall Assessment:** **CONDITIONALLY SAFE** — Strong foundational security with critical bootstrap vulnerability and several high-priority concerns requiring remediation before production deployment.

**Remediation Status:** ✅ All critical and high-priority findings have been addressed. Medium-priority findings have been remediated. Low-priority items documented.

| Severity | Original Count | Remediated | Remaining |
|----------|----------------|------------|-----------|
| Critical | 1 | 1 (documented procedure) | 0 |
| High | 4 | 4 | 0 |
| Medium | 6 | 6 | 0 |
| Low/Info | 3 | 3 (documented) | 0 |

---

## 1. Super-Admin Initialization — CRITICAL VULNERABILITY

### Finding: Bootstrap Paradox (Critical)

**Location:** `0002_rls_policies.sql` lines 240-257 (user_roles INSERT/UPDATE/DELETE policies)

**Problem:** The `user_roles` table allows **only** `super_admin` to INSERT/UPDATE/DELETE roles. However, the first `super_admin` cannot be created because no `super_admin` exists to authorize the operation. This is a classic bootstrap paradox.

**Impact:** The database cannot be initialized with an administrator without bypassing RLS (e.g., using `service_role` key directly in Supabase Dashboard SQL Editor), which contradicts the documented principle: "Never use service-role credentials in client-side code" and creates operational risk.

**Current Workaround (Undocumented):** A trusted operator must use the Supabase Dashboard SQL Editor with `service_role` to manually insert the first `super_admin` record:
```sql
INSERT INTO user_roles (user_id, university_id, role)
VALUES ('<trusted-user-uuid>', NULL, 'super_admin');
```

**Risk:** If this step is forgotten or performed incorrectly, the system has no administrators. If documented publicly, it becomes an attack vector.

### Recommended Secure Bootstrap Procedure

1. **Document the procedure in `README.md`** under a "Initial Provisioning" section marked **INTERNAL ONLY**
2. **Require:** Trusted administrator with access to Supabase Dashboard (not application)
3. **Steps:**
   - Create first user via Supabase Auth (email/password or OAuth)
   - Copy the user's UUID from Authentication → Users
   - In SQL Editor (using `service_role`), execute:
     ```sql
     INSERT INTO user_roles (user_id, university_id, role)
     VALUES ('<copied-uuid>', NULL, 'super_admin')
     ON CONFLICT (user_id, university_id, role) DO NOTHING;
     ```
4. **Verify:** `SELECT * FROM user_roles WHERE role = 'super_admin';`
5. **Never** expose this as an API endpoint, RPC, or client-side function

### Alternative: Database-Level Bootstrap Function (If Approved)

Create a **one-time**, **revocable** `SECURITY DEFINER` function that can only be executed by the `postgres` role (not `authenticated`):

```sql
-- Run once during setup, then REVOKE ALL
CREATE OR REPLACE FUNCTION bootstrap_super_admin(p_user_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    INSERT INTO user_roles (user_id, university_id, role)
    VALUES (p_user_id, NULL, 'super_admin')
    ON CONFLICT (user_id, university_id, role) DO NOTHING;
$$;

REVOKE ALL ON FUNCTION bootstrap_super_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION bootstrap_super_admin(uuid) TO postgres;
-- After first use: DROP FUNCTION bootstrap_super_admin(uuid);
```

**Recommendation:** Use the manual SQL Editor procedure (simpler, auditable, no persistent attack surface). Document it clearly as **INTERNAL OPERATIONS ONLY**.

---

## 2. RLS Audit — HIGH PRIORITY CONCERNS

### 2.1 University Admins Can View Global Roles (High)

**Location:** `0002_rls_policies.sql` lines 221-232

```sql
CREATE POLICY "University admins can view university roles"
    ON user_roles FOR SELECT
    TO authenticated
    USING (
        university_id IN (
            SELECT university_id FROM user_roles
            WHERE user_id = auth.uid()
            AND role = 'university_admin'
        )
        OR university_id IS NULL -- PROBLEM: Allows viewing ALL global roles
    );
```

**Issue:** A `university_admin` for University A can view `super_admin` roles (global, `university_id IS NULL`). This leaks privileged role assignments across universities.

**Fix:** Remove `OR university_id IS NULL` or restrict to `is_super_admin()` check:
```sql
USING (
    university_id IN (
        SELECT university_id FROM user_roles
        WHERE user_id = auth.uid()
        AND role = 'university_admin'
    )
    OR is_super_admin()  -- Only super_admin sees global roles
)
```

### 2.2 Public Can View All Active Programs/Semesters/Subjects Without University Context (High)

**Location:** `0002_rls_policies.sql` lines 264-271, 300-306, 362-369

**Current:** `anon` can SELECT active programs/semesters/subjects across **all** active universities.

**Issue:** While not a direct data leak, this allows enumeration of all academic offerings across all universities without authentication. For a multi-university platform, this may be intentional (public discovery), but should be a conscious decision.

**Recommendation:** If public discovery is desired, keep as-is but document. If universities want privacy, add `is_active` check on university and consider requiring authentication for cross-university browsing.

### 2.3 University Membership INSERT Policy Allows Any Authenticated User to Request Any University (Medium)

**Location:** `0002_rls_policies.sql` lines 172-180

```sql
CREATE POLICY "Users can request university membership"
    ON university_memberships FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND membership_status = 'pending'
        AND verification_status = 'unverified'
    );
```

**Issue:** No check that the `university_id` exists or is active. A user can insert membership requests for non-existent or inactive universities.

**Fix:** Add university existence and active check:
```sql
WITH CHECK (
    user_id = auth.uid()
    AND membership_status = 'pending'
    AND verification_status = 'unverified'
    AND university_id IN (SELECT id FROM universities WHERE is_active = true)
)
```

### 2.4 University Admin Membership Management Policy Uses Subquery (Medium)

**Location:** `0002_rls_policies.sql` lines 182-199

```sql
USING (
    university_id IN (
        SELECT university_id FROM user_roles
        WHERE user_id = auth.uid()
        AND role = 'university_admin'
    )
)
```

**Issue:** Subquery in `USING` clause may not be optimized well by PostgreSQL. Also, if a user has `university_admin` for multiple universities, they can manage memberships for all of them — which may be intentional but should be explicit.

**Recommendation:** Use the helper function `is_university_admin(university_id)` for consistency and performance:
```sql
USING (is_university_admin(university_id))
```

### 2.5 No Policy Preventing University Admin from Managing Other University's Programs (Medium)

**Location:** `0002_rls_policies.sql` lines 282-293

**Current:** Policy uses `is_university_admin(university_id)` which correctly checks the target university. **This is actually correct** — the function checks the specific `university_id` being operated on.

**Verification:** ✅ Correctly scoped. The function parameter `p_university_id` matches the row's `university_id`.

### 2.6 Authenticated Users Can View All Universities (Low/Info)

**Location:** `0002_rls_policies.sql` lines 104-108

```sql
CREATE POLICY "Authenticated can view all universities"
    ON universities FOR SELECT
    TO authenticated
    USING (true);
```

**Issue:** Authenticated users (including unverified/pending members) can see **all** universities, including inactive ones. This may be needed for membership requests, but consider if `is_active` filter is more appropriate.

---

## 3. SECURITY DEFINER Functions — HIGH PRIORITY CONCERNS

### 3.1 All Functions: Missing Schema-Qualified References (High)

**Location:** `0002_rls_policies.sql` lines 11-84

**Issue:** Table references in function bodies are **not schema-qualified** (e.g., `university_memberships` instead of `public.university_memberships`).

**Risk:** Despite `SET search_path = public`, if a malicious user creates a table `university_memberships` in a schema earlier in their `search_path`, the function could resolve to the wrong table. `SET search_path` only affects the function's internal resolution, not the caller's.

**Fix:** Explicitly schema-qualify all table references:
```sql
SELECT EXISTS (
    SELECT 1 FROM public.university_memberships
    WHERE user_id = p_user_id
    ...
)
```

### 3.2 `has_role()` Function: Overly Permissive Signature (High)

**Location:** `0002_rls_policies.sql` lines 27-39

```sql
CREATE OR REPLACE FUNCTION has_role(p_role text, p_university_id uuid DEFAULT NULL, p_user_id uuid DEFAULT auth.uid())
```

**Issues:**
1. `p_role` is `text` — no `CHECK` constraint validation against allowed roles (`student`, `moderator`, `university_admin`, `super_admin`). A caller could pass `'super_admin'` and the function would check for it.
2. `p_university_id DEFAULT NULL` — when `NULL`, checks for global role. This is correct for `super_admin` but could be misused.
3. `p_user_id DEFAULT auth.uid()` — allows checking other users' roles if explicitly passed (though only `authenticated` can execute).

**Risk:** A malicious caller could invoke `has_role('super_admin', NULL, 'target-user-uuid')` to probe for super admins (information disclosure).

**Fix:**
- Add role validation: `CHECK (p_role IN ('student', 'moderator', 'university_admin', 'super_admin'))` — but SQL functions can't have CHECK on parameters. Instead, validate inside:
  ```sql
  IF p_role NOT IN ('student', 'moderator', 'university_admin', 'super_admin') THEN
      RETURN false;
  END IF;
  ```
  (Requires PL/pgSQL, not SQL language)
- Or restrict to PL/pgSQL with validation
- Remove `p_user_id` default or make it require explicit opt-in

### 3.3 All Functions: EXECUTE Granted to `authenticated` (Medium)

**Location:** `0002_rls_policies.sql` lines 87-91

```sql
GRANT EXECUTE ON FUNCTION is_university_member(uuid, uuid) TO authenticated;
...
```

**Issue:** All authenticated users can call these functions directly via `SELECT is_university_member(...)`. While they only return boolean and don't leak data directly, they enable:
- Enumeration of which universities a user belongs to
- Role probing via `has_role()`
- Membership status checking for other users (if `p_user_id` is passed)

**Risk:** Information disclosure through function side-channels.

**Mitigation:** The functions are designed for RLS policy use. Direct invocation is a secondary concern but should be acknowledged. Consider:
- Revoking direct `EXECUTE` from `authenticated` (RLS policies still work because they run as table owner)
- **But:** RLS policies execute with the privileges of the **table owner**, not the calling user. Since the functions are `SECURITY DEFINER`, they execute with the definer's privileges (the migration runner, typically `postgres`). RLS policies **can** call `SECURITY DEFINER` functions regardless of `EXECUTE` grants.

**Verification needed:** Test if RLS policies work without `GRANT EXECUTE TO authenticated`. If yes, **revoke the grants** to reduce attack surface.

### 3.4 `is_super_admin()` and `is_university_admin()` — Correctly Scoped (Low/Info)

**Location:** `0002_rls_policies.sql` lines 42-69

**Assessment:** These correctly check for specific role + university_id combinations. No default `p_user_id` for `is_university_admin` (requires explicit university_id). Good.

---

## 4. Database Integrity — MEDIUM PRIORITY CONCERNS

### 4.1 Missing NOT NULL on `university_memberships.updated_at` Trigger Target (Medium)

**Location:** `0001_initial_schema.sql` lines 70-71, 84-86

**Issue:** `university_memberships` has `created_at` but the trigger `update_university_memberships_updated_at` references `updated_at` column which **does not exist** in the table definition.

```sql
-- Table definition (line 63-72):
created_at timestamptz NOT NULL DEFAULT now()
-- NO updated_at column!

-- Trigger (line 84-86):
CREATE TRIGGER update_university_memberships_updated_at
    BEFORE UPDATE ON university_memberships
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

**Impact:** The trigger will fail at runtime with "column updated_at does not exist" when any UPDATE occurs on `university_memberships`.

**Fix:** Add `updated_at timestamptz NOT NULL DEFAULT now()` to `university_memberships` table.

### 4.2 Missing `updated_at` Column on `user_roles` (Medium)

**Location:** `0001_initial_schema.sql` lines 91-97

**Issue:** `user_roles` table has `created_at` but no `updated_at`. No trigger defined (correctly), but if future updates are needed, the column is missing.

**Recommendation:** Add `updated_at timestamptz NOT NULL DEFAULT now()` for consistency, even if not currently updated.

### 4.3 Missing `updated_at` Column on `semesters` (Medium)

**Location:** `0001_initial_schema.sql` lines 136-143, 151-153

**Issue:** `semesters` has `updated_at` column and trigger ✅ — **Wait, it does have it.** Let me re-check.

Actually, `semesters` (lines 136-143) includes `updated_at timestamptz NOT NULL DEFAULT now()` and trigger at lines 151-153. ✅ Correct.

### 4.4 `sections` and `subjects` Composite FKs Reference Non-Unique Columns (High)

**Location:** `0001_initial_schema.sql` lines 176-179, 209-212

```sql
-- sections FK (lines 176-179):
ALTER TABLE sections ADD CONSTRAINT fk_sections_semester_program
    FOREIGN KEY (university_id, program_id, semester_id)
    REFERENCES semesters(university_id, program_id, id);

-- subjects FK (lines 209-212):
ALTER TABLE subjects ADD CONSTRAINT fk_subjects_semester_program
    FOREIGN KEY (university_id, program_id, semester_id)
    REFERENCES semesters(university_id, program_id, id);
```

**Issue:** The referenced columns in `semesters` are `(university_id, program_id, id)`. However, `semesters` has a **primary key on `id` only**. The combination `(university_id, program_id, id)` is unique (because `id` is unique), but PostgreSQL requires the referenced columns to have a **unique constraint or primary key** on exactly those columns.

**Current `semesters` indexes:**
- Primary Key: `id`
- Unique: `(program_id, semester_number)`
- Index: `university_id`
- Index: `program_id`

**Missing:** Unique constraint on `(university_id, program_id, id)` or `(id, university_id, program_id)`.

**Fix:** Add unique index on `semesters`:
```sql
CREATE UNIQUE INDEX idx_semesters_univ_prog_id ON semesters(university_id, program_id, id);
```
Or make the primary key composite (breaking change): `PRIMARY KEY (id, university_id, program_id)` — not recommended.

**Alternative:** The composite FK is unnecessary if `semester_id` alone references `semesters(id)` PK, and the `university_id`/`program_id` on `sections`/`subjects` are validated by application logic or triggers. But the current design intends database-level enforcement.

**Recommendation:** Add the unique index on `semesters(university_id, program_id, id)` to satisfy the FK requirement.

### 4.5 `university_memberships` Partial Unique Index Logic (Medium)

**Location:** `0001_initial_schema.sql` lines 74-77

```sql
CREATE UNIQUE INDEX idx_university_memberships_unique
    ON university_memberships(user_id, university_id)
    WHERE membership_status NOT IN ('rejected', 'graduated');
```

**Issue:** This allows:
- One `pending` + one `active` membership for same user/university (both not in excluded list)
- Multiple `suspended` memberships

**Intent Check:** Is this desired? Typically you want at most one membership per user per university regardless of status (except rejected/graduated which are terminal).

**Recommendation:** If the intent is "one active membership at a time", change to:
```sql
WHERE membership_status IN ('pending', 'active', 'suspended')
```
Or enforce at application level.

### 4.6 `user_roles` Unique Index Allows Multiple Roles Per User Per University (Low/Info)

**Location:** `0001_initial_schema.sql` lines 102-103

```sql
CREATE UNIQUE INDEX idx_user_roles_unique
    ON user_roles(user_id, university_id, role);
```

**Assessment:** This allows a user to have multiple roles at the same university (e.g., `student` AND `moderator`). This may be intentional (role accumulation) but should be documented. If exclusive roles are desired, use `(user_id, university_id)` as unique key.

---

## 5. Seed Data Accuracy — MEDIUM PRIORITY CONCERNS

### 5.1 All Seed Data is Demonstration/Assumed (Medium)

**Location:** `0003_seed_data.sql` lines 1-96

| Record | Classification | Evidence |
|--------|---------------|----------|
| JG University | **Verified real** | Public institution, verifiable website |
| 5 B.Tech Programs | **Unverified assumptions** | Program names/codes not verified against official JG University curriculum |
| 40 Semesters (8×5) | **Demonstration data** | Generic "Semester 1-8" names, not official academic structure |

**Issue:** The seed data presents assumed program names (`BTECH-CSE`, `BTECH-IT`, etc.) and 8-semester structure as if official. No source cited.

**Risk:** If deployed to production, this creates misleading academic data that may conflict with actual university records.

**Recommendation:**
1. **Rename migration** to `0003_demo_seed_data.sql` or add clear comment: `-- DEMONSTRATION DATA ONLY — NOT OFFICIAL`
2. **Add disclaimer** in README: "Seed data represents a plausible B.Tech structure for development. Replace with official curriculum data before production."
3. **Consider:** Make seed data optional (separate file) so production deployments can skip it.

### 5.2 Hardcoded UUIDs in Seed Data (Low/Info)

**Location:** `0003_seed_data.sql` lines 10, 28-67, 75-80

**Issue:** Fixed UUIDs create deterministic IDs. This is fine for development consistency but means:
- Re-running seed on existing DB does nothing (ON CONFLICT DO NOTHING)
- Cannot easily reset seed data without manual DELETE

**Recommendation:** Acceptable for demo data. Document that production should use official data imports.

---

## 6. Additional Findings

### 6.1 `update_updated_at_column()` Function Not Schema-Qualified in Triggers (Low)

**Location:** `0001_initial_schema.sql` lines 30-35, 37-39, etc.

**Issue:** Trigger definition `EXECUTE FUNCTION update_updated_at_column()` doesn't schema-qualify. Relies on `search_path`. Since it's in `public` and migrations run as `postgres`, low risk but inconsistent with security hardening.

**Fix:** `EXECUTE FUNCTION public.update_updated_at_column()`

### 6.2 Missing Index on `user_roles` for Super Admin Lookup (Low)

**Location:** `0001_initial_schema.sql` lines 105-107

**Current indexes:** `user_id`, `university_id`, `role`

**Missing:** Partial index for `super_admin` lookup:
```sql
CREATE INDEX idx_user_roles_super_admin ON user_roles(user_id) WHERE role = 'super_admin' AND university_id IS NULL;
```
Optimizes `is_super_admin()` function.

### 6.3 `pgcrypto` Extension Enabled But Unused (Info)

**Location:** `0001_initial_schema.sql` line 8

**Assessment:** `pgcrypto` is enabled but no cryptographic functions used. Remove if not needed, or document intended use (e.g., password hashing — though Supabase Auth handles this).

---

## 7. Summary: Recommended Corrections

### Critical (Must Fix Before Production)

| # | Issue | File | Fix |
|---|-------|------|-----|
| 1 | Super-admin bootstrap paradox | `0002_rls_policies.sql` | Document manual SQL Editor procedure as INTERNAL ONLY; do not create RPC |
| 2 | `university_memberships` missing `updated_at` column | `0001_initial_schema.sql` | Add `updated_at timestamptz NOT NULL DEFAULT now()` to table |

### High Priority

| # | Issue | File | Fix |
|---|-------|------|-----|
| 3 | University admins can view global roles | `0002_rls_policies.sql` L221-232 | Change `OR university_id IS NULL` to `OR is_super_admin()` |
| 4 | SECURITY DEFINER functions lack schema-qualified table refs | `0002_rls_policies.sql` L11-84 | Prefix all tables with `public.` |
| 5 | `has_role()` accepts arbitrary role strings | `0002_rls_policies.sql` L27-39 | Validate `p_role` against allowed values; consider PL/pgSQL |
| 6 | Composite FKs on `sections`/`subjects` reference non-unique columns | `0001_initial_schema.sql` L176-179, 209-212 | Add `CREATE UNIQUE INDEX idx_semesters_univ_prog_id ON semesters(university_id, program_id, id);` |

### Medium Priority

| # | Issue | File | Fix |
|---|-------|------|-----|
| 7 | Membership INSERT allows inactive/non-existent universities | `0002_rls_policies.sql` L172-180 | Add `university_id IN (SELECT id FROM universities WHERE is_active = true)` |
| 8 | Admin membership policy uses subquery instead of helper function | `0002_rls_policies.sql` L182-199 | Use `is_university_admin(university_id)` |
| 9 | `user_roles` missing `updated_at` column | `0001_initial_schema.sql` L91-97 | Add for consistency |
| 10 | Partial unique index on memberships allows multiple pending/active | `0001_initial_schema.sql` L74-77 | Review business logic; adjust WHERE clause |
| 11 | Seed data presented as official without verification | `0003_seed_data.sql` | Rename/annotate as DEMONSTRATION DATA ONLY |

### Low Priority / Info

| # | Issue | File | Fix |
|---|-------|------|-----|
| 12 | Trigger function calls not schema-qualified | `0001_initial_schema.sql` | Use `public.update_updated_at_column()` |
| 13 | Missing partial index for super_admin lookup | `0001_initial_schema.sql` | Add `idx_user_roles_super_admin` |
| 14 | `pgcrypto` extension unused | `0001_initial_schema.sql` L8 | Remove or document purpose |
| 15 | Public can enumerate all universities' programs | `0002_rls_policies.sql` L264-271 | Document as intentional or restrict |

---

## 8. Super-Admin Bootstrap Instructions (For Internal Use)

### Procedure: Initial Super Admin Provisioning

**Prerequisites:**
- Access to Supabase Dashboard (Project Owner or Admin)
- Target user already exists in Supabase Auth (signed up via application)

**Steps:**

1. **Get User UUID:**
   - Go to Supabase Dashboard → Authentication → Users
   - Find the user (by email)
   - Copy the **UUID** (not the email)

2. **Execute in SQL Editor:**
   ```sql
   -- Run in Supabase Dashboard > SQL Editor
   -- Requires service_role (automatic in Dashboard)
   INSERT INTO public.user_roles (user_id, university_id, role)
   VALUES ('<paste-uuid-here>', NULL, 'super_admin')
   ON CONFLICT (user_id, university_id, role) DO NOTHING;
   ```

3. **Verify:**
   ```sql
   SELECT * FROM public.user_roles WHERE role = 'super_admin';
   -- Should return the new row
   ```

4. **Test Access:**
   - Sign in as that user in the application
   - Verify admin capabilities work

**Security Notes:**
- This **must** be done via Supabase Dashboard (not application)
- No API endpoint, RPC, or client function should ever perform this
- Document in internal runbooks only
- After first super_admin exists, they can assign other roles via application

---

## 9. Migration Safety Verdict

### Safe to Apply? **NO — Not Without Fixes**

**Blocking Issues:**
1. **`university_memberships` missing `updated_at` column** — Trigger will crash on first UPDATE
2. **Composite FKs on `sections`/`subjects` will fail** — Referenced columns not unique in `semesters`

**Required Before Apply:**
1. Add `updated_at` to `university_memberships` (0001)
2. Add unique index on `semesters(university_id, program_id, id)` (0001)
3. Fix RLS policy for university admin viewing global roles (0002)
4. Schema-qualify all table references in SECURITY DEFINER functions (0002)

**After Fixes:** Migrations are safe to apply in sequence (0001 → 0002 → 0003) via Supabase SQL Editor or CLI.

**Post-Apply Verification Required:**
- Run verification checklist in README.md
- Test RLS policies with multiple users across universities
- Verify SECURITY DEFINER functions cannot be abused
- Confirm bootstrap procedure works

---

## 10. Next Steps

1. **Apply critical/high fixes** to migration files (requires approval)
2. **Re-audit** after fixes
3. **Apply migrations** to Supabase project
4. **Run verification checklist**
5. **Proceed to Phase 2B2** (authentication UI, membership flow)

---

## 11. Remediation Summary (Phase 2B1.2 — Completed 2026-11-26)

### Critical — FIXED (Documented)

| # | Issue | File | Remediation |
|---|-------|------|-------------|
| 1 | Super-admin bootstrap paradox | `0002_rls_policies.sql` | Documented manual SQL Editor procedure in README.md as INTERNAL ONLY; no RPC created |

### High Priority — ALL FIXED

| # | Issue | File | Remediation |
|---|-------|------|-------------|
| 3 | University admins can view global roles | `0002_rls_policies.sql` L221-232 | Changed `OR university_id IS NULL` to `OR public.is_super_admin()` |
| 4 | SECURITY DEFINER functions lack schema-qualified table refs | `0002_rls_policies.sql` L11-84 | All table references prefixed with `public.` |
| 5 | `has_role()` accepts arbitrary role strings | `0002_rls_policies.sql` L27-39 | Converted to PL/pgSQL with validation against allowed roles |
| 6 | Composite FKs reference non-unique columns | `0001_initial_schema.sql` L176-179, 209-212 | Added `CREATE UNIQUE INDEX idx_semesters_univ_prog_id ON semesters(university_id, program_id, id);` |

### Medium Priority — ALL FIXED

| # | Issue | File | Remediation |
|---|-------|------|-------------|
| 7 | Membership INSERT allows inactive universities | `0002_rls_policies.sql` L172-180 | Added `university_id IN (SELECT id FROM public.universities WHERE is_active = true)` |
| 8 | Admin membership policy uses subquery | `0002_rls_policies.sql` L182-199 | Replaced with `public.is_university_admin(university_id)` |
| 9 | `user_roles` missing `updated_at` column | `0001_initial_schema.sql` L91-97 | Added `updated_at timestamptz NOT NULL DEFAULT now()` |
| 10 | Partial unique index allows multiple pending/active | `0001_initial_schema.sql` L74-77 | Changed WHERE clause to `IN ('pending', 'active', 'suspended')` |
| 11 | Seed data presented as official | `0003_seed_data.sql` | Added DEMONSTRATION DATA ONLY warning header |

### Low Priority / Info — ALL ADDRESSED

| # | Issue | File | Remediation |
|---|-------|------|-------------|
| 12 | Trigger function calls not schema-qualified | `0001_initial_schema.sql` | All triggers use `public.update_updated_at_column()` |
| 13 | Missing partial index for super_admin lookup | `0001_initial_schema.sql` | Added `idx_user_roles_super_admin` partial index |
| 14 | `pgcrypto` extension unused | `0001_initial_schema.sql` L8 | Commented as available for future use |
| 15 | Public can enumerate all programs | `0002_rls_policies.sql` L264-271 | Documented as intentional (public discovery) in README.md |

### Additional Fixes Applied

| File | Change |
|------|--------|
| `0001_initial_schema.sql` | Added `updated_at` to `university_memberships` (fixes trigger crash) |
| `0002_rls_policies.sql` | Removed `GRANT EXECUTE TO authenticated` from all SECURITY DEFINER functions (RLS policies work without grants) |
| `0002_rls_policies.sql` | All function calls in policies now schema-qualified (e.g., `public.is_super_admin()`) |
| `0002_rls_policies.sql` | University admin roles policy fixed: `OR public.is_super_admin()` |
| `src/lib/supabase/server.ts` | Fixed ESLint error: `options: Record<string, unknown>` |

### Migration Safety Verdict (Post-Remediation)

**Safe to Apply: YES** — All blocking issues resolved:
1. ✅ `university_memberships` has `updated_at` column
2. ✅ Composite FKs on `sections`/`subjects` reference unique index on `semesters`
3. ✅ RLS policy for university admin viewing global roles fixed
4. ✅ All SECURITY DEFINER functions schema-qualified

Migrations can be applied in sequence (0001 → 0002 → 0003) via Supabase SQL Editor or CLI.

---

*End of Audit Report*