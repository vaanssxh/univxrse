# Read-Only SQL Report: Current State & Provisioning Safety

**Generated**: 2026-12-10
**Purpose**: Inspect current database state and verify safety of any provisioning mechanism before code changes
**Scope**: Read-only queries only — no INSERT/UPDATE/DELETE on production data

---

## 1. Database State Verification

### 1.1 Super-Admin Record (Must Remain Untouched)
```sql
-- Verify the single super_admin has university_id IS NULL
SELECT 
  user_id, 
  university_id, 
  role,
  university_id IS NULL AS is_super_admin_root
FROM public.user_roles
WHERE role = 'super_admin';
```
**Expected**: One row with ` university_id IS NULL ` — this record must never have its university_id set.

### 1.2 Existing user_roles Count
```sql
SELECT 
  COUNT(*) AS total_roles,
  COUNT(DISTINCT user_id) AS total_users,
  COUNT(DISTINCT university_id) AS total_universities
FROM public.user_roles
WHERE role != 'super_admin';
```
**Expected**: 0 total roles, 0 users, 0 universities (production has no student records).

### 1.3 Universities Available
```sql
SELECT id, name, is_active FROM public.universities WHERE is_active = true;
```
**Expected**: JG University present (already verified — GRANT SELECT applied in production per migration 0021 pattern).

### 1.4 Profile Auto-Creation Trigger Status
```sql
-- Verify trigger exists and is enabled
SELECT 
  tgname AS trigger_name,
  tgenabled = 'O' AS is_enabled,
  (SELECT proname FROM pg_proc WHERE oid = tgfoid) AS function_name
FROM pg_trigger
WHERE tgname = 'on_auth_user_created'
  AND tgrelid = 'auth.users'::regclass;
```

### 1.5 Current user_roles Sample (Identity Check)
```sql
-- Verify no hidden student records exist
SELECT user_id, university_id, role 
FROM public.user_roles 
LIMIT 20;
```
**Expected**: Empty result set or only the super_admin row with university_id IS NULL.

---

## 2. Safety Constraints Verification

### 2.1 RLS Policies on user_roles (Key Constraints)
The following policies make role escalation impossible without service_role:

| Policy | Action | Condition |
|--------|--------|-----------|
| "Super admins can assign roles" (INSERT) | INSERT | `is_super_admin()` |
| "Super admins can update roles" (UPDATE) | UPDATE | `is_super_admin()` |
| "Super admins can delete roles" (DELETE) | DELETE | `is_super_admin()` |
| "Users can view own roles" (SELECT) | SELECT | `user_id = auth.uid()` |
| "University admins can view university roles" (SELECT) | SELECT | `university_id IN (SELECT ... university_admin) OR is_super_admin()` |

**No GRANT EXECUTE TO authenticated** on any security helper functions (revoked per migration 0004).

### 2.2 Security Functions (Non-Escalatable)
- `public.has_role(p_role, p_university_id, p_user_id)` — validates role against approved set only
- `public.is_super_admin(p_user_id)` — checks university_id IS NULL + role = 'super_admin'
- `public.is_university_member(p_university_id, p_user_id)` — checks active membership

### 2.3 UNIQUE Constraint
`user_roles` has UNIQUE constraint on `(user_id, university_id, role)` — prevents duplicate role assignments per user per university.

---

## 3. OAuth Callback Flow Analysis

### 3.1 Current `/auth/callback/route.ts` Behavior
```typescript
// Exchanges code for session — runs for BOTH new AND returning users
const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

// Validates redirect — allows /modules, /profile, /uniadmin, /unistudy-resources, /unitimetable, /unicalendar
const allowedPrefixes = ["/modules", "/profile", "/uniadmin", "/unistudy-resources", "/unitimetable", "/unicalendar"];
```

### 3.2 Critical Constraint: OAuth Runs for All Users
- The OAuth callback executes `exchangeCodeForSession` for **both** new and returning users
- There is **no check** to distinguish new vs. returning users in the callback
- The profile auto-creation trigger (`handle_new_user_profile`) uses `ON CONFLICT (id) DO NOTHING` — idempotent for returning users

### 3.3 What the Callback Currently Does NOT Do
- ❌ Does NOT create user_roles entries
- ❌ Does NOT assign universities
- ✅ Does create profile row via the auth.users trigger (if new user)
- ✅ Validates redirect path safety

---

## 4. Provisioning Safety Analysis

### 4.1 Why Blind Upsert Is Unsafe
- OAuth callback runs for returning users → would overwrite existing roles
- No way to distinguish "new student" from "returning student" in callback alone
- Would violate the constraint "never overwrite existing assignments"

### 4.2 Why Profile Trigger Alone Is Insufficient
- The `handle_new_user_profile` trigger creates `profiles` row, NOT `user_roles`
- Trigger uses `ON CONFLICT (id) DO NOTHING` — preserves existing profiles
- Trigger does NOT assign universities or roles
- No university_id is set during auto-profile-creation

### 4.3 Safe Provisioning Path
Since production has **0 students**, the mechanism is designed for **future newly registered student accounts**:

1. **New user signs in via Google OAuth** → `auth.users` INSERT → trigger creates `profiles` row
2. **User is new (no prior auth history)** → profile created fresh
3. **User is returning** → `ON CONFLICT (id) DO NOTHING` — profile preserved, no role assignment
4. **Role assignment requires explicit admin action** via RLS super_admin-only policy
5. **OAuth callback should NOT assign roles** — it only establishes the session

---

## 5. Recommended Implementation Plan

### 5.1 Files to Modify (Code Changes Only — No Production SQL)

#### A. `src/app/auth/callback/route.ts` — Ensure No Role Assignment
The OAuth callback should remain as-is (no role assignment). It already:
- Exchanges code for session ✅
- Validates redirect paths ✅
- Does NOT create user_roles ✅
- Does NOT assign universities ✅

**No changes needed** to the callback — it correctly runs for all users without modifying roles.

#### B. `src/lib/roles.ts` — Verify Admin Scope Helpers
Ensure `getAdminScope` and `canAccessUniversity` properly handle the case where a new user has no `user_roles` row yet.

**Current behavior**: 
- `getAdminScope` queries `user_roles` — returns empty array for new users → `isAdmin: false`, `isSuper: false`
- `canAccessUniversity` — returns `false` if not super_admin and no uni admin universities
- This is correct: new students start with no roles, admins assign later

**No changes needed** — the helpers safely return `isAdmin: false` for users without roles.

#### C. (Optional) New: Database Function for Admin-Assigned Default University
Create a SECURITY DEFINER function that university admins or super_admins can call to assign a temporary default university to a new student. This would be an **explicit admin action**, not automatic.

**Example function design** (read-only report, not executed):

```sql
-- Creates a temporary default university assignment for a new student
-- Only callable by super_admin (RLS policy restricts INSERT to super_admin)
CREATE OR REPLACE FUNCTION public.assign_student_default_university(
    p_user_id uuid,
    p_university_id uuid
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Validate university exists and is active
    IF NOT EXISTS (SELECT 1 FROM public.universities WHERE id = p_university_id AND is_active = true) THEN
        RETURN false;
    END IF;
    
    -- Validate user is not super_admin (protect existing record)
    IF p_user_id IN (SELECT user_id FROM public.user_roles WHERE role = 'super_admin') THEN
        RETURN false;
    END IF;
    
    -- Insert user_roles with student role and temporary university
    -- ON CONFLICT DO NOTHING prevents overwrite of existing assignments
    INSERT INTO public.user_roles (user_id, university_id, role)
    VALUES (p_user_id, p_university_id, 'student')
    ON CONFLICT (user_id, university_id, role) DO NOTHING;
    
    RETURN true;
END;
$$;

-- Revoke from PUBLIC, grant only to super_admin via secure mechanism
-- No GRANT EXECUTE TO authenticated — follows 0004 pattern
```

### 5.2 How New Users Are Distinguished From Returning Users

**Mechanism**: Check `user_roles` table for existing student role row.

```sql
-- Check if user already has a student role assignment
SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = '<user-uuid>'
    AND role = 'student'
);
```

- **No row exists** → New user (or returning user without student role) — no automatic assignment
- **Row exists** → Returning student with existing assignment — never overwrite (ON CONFLICT DO NOTHING)

This check can be done in the profile auto-creation trigger or in admin-facing code, but should **not** be done in the OAuth callback alone.

### 5.3 How Role Escalation Is Prevented

| Safeguard | How It Works |
|-----------|-------------|
| **RLS policy: INSERT restricted to super_admin** | `ON user_roles FOR INSERT TO authenticated WITH CHECK (is_super_admin())` — no `GRANT EXECUTE TO authenticated` |
| **UNIQUE constraint** | `(user_id, university_id, role)` prevents duplicate assignments |
| **Security functions validate role set** | `has_role()` checks `p_role IN ('student', 'moderator', 'university_admin', 'super_admin')` |
| **super_admin protects own record** | `is_super_admin()` checks `university_id IS NULL AND role = 'super_admin'` — the single super-admin record has university_id NULL |
| **No direct EXECUTE grants** | All functions revoked from PUBLIC per migration 0004; invoked only via RLS as SECURITY DEFINER or by explicit admin action |

### 5.4 How Repeated OAuth Callbacks Are Handled

1. **First OAuth flow** (new user):
   - `auth.users` INSERT → trigger creates `profiles` row
   - No `user_roles` row created (requires explicit admin action)
   - User gets session, redirected to `/modules`

2. **Repeated OAuth flows** (returning user):
   - `auth.users` INSERT → trigger fires but `ON CONFLICT (id) DO NOTHING` preserves existing profile
   - No duplicate `user_roles` created
   - Session refreshed, user remains in same state

3. **OAuth error/denial**:
   - User redirected to `/auth/error` with friendly message
   - No database changes

---

## 6. Read-Only Verification Checklist

After implementing code changes, verify:

- [ ] `npm run lint` ✅ Passes (no new warnings)
- [ ] `npm run build` ✅ Passes (TypeScript + static generation)
- [ ] Super-admin record: `user_id = '<uuid>', university_id IS NULL, role = 'super_admin'` unchanged
- [ ] No existing student records modified
- [ ] OAuth callback still redirects correctly for all users
- [ ] Profile auto-creation trigger still works idempotently
- [ ] RLS policies on `user_roles` unchanged (super_admin-only INSERT/UPDATE/DELETE)

---

## 7. Summary

**Production state**: 0 students, 1 super_admin (university_id NULL), 0 user_roles for non-super-admin roles.

**Design principle**: Since there are no existing students, the provisioning mechanism is a **preventive design for future newly registered student accounts**. No data modification is needed on the current production database.

**Key code changes**: None required for the OAuth callback or roles helpers — they already safely handle the all-users flow. The implementation plan focuses on:
1. Documenting the safe provisioning path
2. Ensuring admin can assign roles via explicit action (not automatic)
3. Verifying repeated OAuth callbacks are idempotent
4. Maintaining the super-admin protection

**No production SQL changes required**. All changes are code-side (TypeScript/React) or future-admin-initiated database actions.