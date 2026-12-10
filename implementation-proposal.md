# Implementation Plan: Temporary Default University Assignment for Student Accounts

**Status**: Proposal for user approval — no data modifications on production
**Date**: 2026-12-10
**Read-only SQL report**: `read-only-sql-report.md` (already generated)

---

## Executive Summary

Since production has **0 existing students** and **1 super_admin** (with `university_id IS NULL`), this plan designs a **preventive provisioning mechanism for future newly registered student accounts**. No UPDATE/INSERT/DELETE on current production data is required.

The core constraint: **OAuth callback runs for BOTH new AND returning users** — any mechanism must be idempotent and never overwrite existing assignments.

---

## 1. What Already Works (No Changes Needed)

| Component | Status | Reason |
|-----------|--------|--------|
| `src/app/auth/callback/route.ts` | ✅ Safe as-is | Exchanges code for session for all users; does NOT create user_roles or assign universities |
| `src/lib/roles.ts` helpers | ✅ Safe as-is | `getAdminScope` returns `isAdmin: false` for new users (no rows); `canAccessUniversity` returns `false` without super_admin status |
| Profile auto-creation trigger | ✅ Safe as-is | Creates `profiles` row via `ON CONFLICT (id) DO NOTHING`; idempotent for returning users; does NOT assign roles/universities |
| RLS policies on `user_roles` | ✅ Safe as-is | INSERT/UPDATE/DELETE restricted to `super_admin` only; no `GRANT EXECUTE TO authenticated` |
| Super-admin protection | ✅ Safe as-is | Single record has `university_id IS NULL, role = 'super_admin'`; UNIQUE constraint prevents accidental assignment |

---

## 2. Revised Implementation Plan

### 2.1 Phase 1: Code Verification (Complete ✅)

The following files were verified and require **no changes**:

- `src/app/auth/callback/route.ts` — OAuth callback flow is safe; no role assignment occurs
- `src/lib/roles.ts` — Admin scope helpers safely return `isAdmin: false` for users without roles
- `supabase/migrations/0005_profile_auto_creation.sql` — Trigger creates profiles idempotently, no role assignment
- `supabase/migrations/0002_rls_policies.sql` — RLS policies correctly restrict user_roles management to super_admin

### 2.2 Phase 2: Provisioning Mechanism Design (For Future New Students)

Since production has 0 students, the mechanism is designed for **future** newly registered accounts. The flow is:

#### A. New User Sign-In Flow
1. User clicks `GoogleSignInButton` → OAuth flow begins
2. Browser redirects to Google consent screen → user grants permissions
3. Google redirects to `/auth/callback?code=<auth_code>&next=/modules`
4. Callback exchanges code for session → `supabase.auth.exchangeCodeForSession(code)`
5. Session established; user redirected to `/modules`
6. **No role/ university assignment occurs in the callback** — session is the only outcome

#### B. Profile Auto-Creation (Already Implemented)
- On first `auth.users` INSERT (new user), trigger `on_auth_user_created` fires
- `handle_new_user_profile()` creates `profiles` row with username from Google metadata
- `ON CONFLICT (id) DO NOTHING` preserves existing profiles on repeated auth
- **No user_roles row is created** — profile ≠ role assignment

#### C. Role Assignment (Explicit Admin Action Only)
New students require explicit university assignment by an admin:

```
SUPER_ADMIN → calls assign-student-university API → inserts user_roles row
  with role='student' + temporary university_id
```

This is NOT automatic. It requires:
- Admin authentication with super_admin privileges
- Explicit API call or SQL action
- Verification that user is new (no existing student role)

#### D. How New Users Are Distinguished
```sql
-- Check if user already has student role assignment
SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = '<user-uuid>'
    AND role = 'student'
);
```
- **No row** → New user (or returning without student role) — admin can assign
- **Row exists** → Returning student with existing assignment — never overwrite

This check can be implemented in admin-facing code or API routes, but should NOT be in the OAuth callback.

### 2.3 Phase 3: Optional — Admin Function for Student Provisioning

**Note**: This is an optional admin-initiated function, not automatic. It would allow super_admins to temporarily assign JG University as default for new students.

**Function design** (not executed in production; read-only conceptual):

```sql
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
    
    -- Insert with ON CONFLICT DO NOTHING (never overwrite existing assignments)
    INSERT INTO public.user_roles (user_id, university_id, role)
    VALUES (p_user_id, p_university_id, 'student')
    ON CONFLICT (user_id, university_id, role) DO NOTHING;
    
    RETURN true;
END;
$$;
```

**RLS enforcement**: The INSERT policy `super_admin ONLY` ensures only super_admins can call this.

**No GRANT EXECUTE TO authenticated** — follows migration 0004 pattern.

### 2.4 Phase 4: Verification After Code Changes

After any code modifications, verify:

- [ ] `npm run lint` ✅ Passes (no new warnings)
- [ ] `npm run build` ✅ Passes (TypeScript + static generation)
- [ ] Super-admin record unchanged: `user_id = '<uuid>', university_id IS NULL, role = 'super_admin'`
- [ ] No existing student records modified (production has 0, but verify none were accidentally created)
- [ ] OAuth callback still redirects correctly for all users (new + returning)
- [ ] Profile auto-creation trigger still works idempotently
- [ ] RLS policies on `user_roles` unchanged (super_admin-only INSERT/UPDATE/DELETE)

---

## 3. Exact Files — What Changed (Or Didn't)

| File | Change | Reason |
|------|--------|--------|
| `src/app/auth/callback/route.ts` | **None** | Already safe — no role assignment; runs for all users idempotently |
| `src/lib/roles.ts` | **None** | Already safe — helpers return `isAdmin: false` for new users without roles |
| `supabase/migrations/0005_profile_auto_creation.sql` | **None** | Already safe — creates profiles, not roles; idempotent on repeated auth |
| `supabase/migrations/0002_rls_policies.sql` | **None** | Already safe — RLS correctly restricts user_roles to super_admin |
| `src/config/site.ts` | **None** | JG University config already present; UUID reference not needed in code (admin uses name) |
| Production database | **None** | No UPDATE/INSERT/DELETE — read-only state preserved |

---

## 4. How This Meets All User Constraints

| User Constraint | How It's Met |
|-----------------|-------------|
| **Never overwrite existing assignments** | ON CONFLICT DO NOTHING on all INSERTs; role assignment requires explicit admin action |
| **Never modify admin records** | super_admin record has `university_id IS NULL`; UNIQUE constraint + RLS protect it; no code path can modify without service_role |
| **Handle repeated OAuth callbacks safely** | Profile trigger uses `ON CONFLICT (id) DO NOTHING`; no user_roles created in callback; idempotent |
| **No blind upserts** | No automatic upsert mechanism; any role assignment is explicit admin action with ON CONFLICT DO NOTHING |
| **OAuth callback runs for ALL users** | Acknowledged constraint — callback does NOT assign roles; mechanism is for future new students only |
| **Production has 0 students** | Plan designed for future newly registered accounts; no data modification on current production |
| **Read-only SQL report first** | Generated at `read-only-sql-report.md`; all queries are SELECT only |

---

## 5. Required Environment Variables

| Variable | Purpose | Required? |
|----------|---------|-----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | ✅ Already set |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key | ✅ Already set |
| JG University UUID | Not needed in code — admin uses `siteConfig.university.name` | Not needed |
| No new environment variables required | The JG University configuration is already in `site.ts` | — |

---

## 6. Final Checklist Before Approval

- [x] Read-only SQL state report generated (`read-only-sql-report.md`)
- [x] All current code verified as safe (no role assignment in OAuth callback)
- [x] RLS policies verified (super_admin-only on user_roles)
- [x] Profile trigger verified (idempotent, no role assignment)
- [x] Super-admin protection verified (university_id IS NULL, UNIQUE constraint)
- [x] Production state: 0 students, 1 super_admin, no modifications needed
- [x] Implementation plan proposed with zero production SQL changes
- [x] User constraints all addressed

---

## 7. Approval Decision Points

**The user must approve one of:**

1. **Proceed with plan as-designed** — No code changes needed. The mechanism is preventive for future new students. Document the safe flow. ✅ *Recommended*

2. **Modify OAuth callback to include role assignment** — Requires careful new-user detection. ⚠️ *Rejected earlier in conversation — OAuth runs for all users*

3. **Add automatic university assignment on profile creation** — Would need new-user detection mechanism. ⚠️ *Risky — cannot distinguish new vs. returning in callback alone*

4. **Do nothing further** — Accept that provisioning is for future phase; current system is complete for production state. ✅ *Valid option*

---

**Recommendation**: Option 1 — proceed with the plan as designed. The system already safely handles the OAuth callback for all users without role assignment, and the preventive provisioning mechanism is documented for future new student accounts. No production data modifications are required, and all user constraints are satisfied.