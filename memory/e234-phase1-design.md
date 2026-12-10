# e234 Phase 1 Design: Explicit Student Registration with Temporary JG University Assignment

**Generated**: 2026-12-10  
**Status**: Design proposal for user review — NO files or database modifications made  
**Read-only SQL report**: `read-only-sql-report.md` (already generated, SELECT-only queries)

---

## A. Design Overview

### Explicit Student Registration Flow

Since production has **0 existing students** and **1 super_admin** (with `university_id IS NULL, role = 'super_admin'`), this design implements a **preventive provisioning mechanism for future newly registered student accounts**. The core constraint is that **OAuth callback runs for BOTH new AND returning users** — any mechanism must be idempotent and never overwrite existing assignments.

**Flow**: After Google OAuth authentication, users without an existing `student` role in `user_roles` are offered an explicit "Register as Student at JG University" CTA. Google authentication and student authorization remain separate steps.

**Key principles**:
1. OAuth callback only establishes session — NO role/ university assignment
2. Student registration is an **explicit, opt-in action** after authentication
3. Mechanism is idempotent — safe against repeated submissions and concurrent requests
4. Super-admin record (`university_id IS NULL, role = 'super_admin'`) is **never modified**
5. No blind upserts — always check existing state before inserting

### Separation of Concerns

| Concern | Handling |
|---------|----------|
| Google OAuth authentication | Standard flow via `GoogleSignInButton` → `/auth/callback` |
| Session establishment | `supabase.auth.exchangeCodeForSession(code)` — runs for all users |
| Role/ university assignment | **Only** via explicit `/api/student-register` POST after user opts in |
| Super-admin protection | `is_super_admin()` checks `university_id IS NULL AND role = 'super_admin'` — permanently protected |
| Existing assignments | Check `user_roles` before offering registration; never overwrite |

---

## B. Files to Change (code-side; one new migration 0023 required — see §C decision point)

### 1. New API Route: `src/app/api/student-register/route.ts`

**POST only**, server-side provisioning operation (Option (b) — recommended):

- Uses the shared server client factory: `const supabase = await createClient();` from `@/lib/supabase/server` (`@supabase/ssr` `createServerClient` + `cookies()` store, **publishable** key — no anon/service-role key exists in this repo; the factory is **async**)
- Gets session via `supabase.auth.getSession()` / `supabase.auth.getUser()` — derives user ID from **verified server-side session only**, NOT from any client-supplied parameter; 401 if unauthenticated
- Invokes `supabase.rpc('assign_student_default_university')` (no arguments) — the SECURITY DEFINER function (0023, §C) performs, server-side in Postgres: existing-role guard, JG University resolution (`name = 'JG University' AND is_active = true`), and the idempotent `INSERT ... ON CONFLICT (user_id, university_id, role) DO NOTHING`
- Maps the function's return: `'registered'` → `{ success: true, already_registered: false }`; `'already_has_role'` → `{ success: true, already_registered: true }`; RPC error → 401 (auth required) / 404 (university missing) / 500 as appropriate
- No client-supplied parameters for `user_id` or `university_id` anywhere in the flow
- **Option (a) fallback:** if the user approves a scoped RLS self-INSERT policy + base `GRANT INSERT` instead, the route performs the same checks in app code (session → `SELECT` own `user_roles` → `SELECT` JG University → `.from('user_roles').insert(...)` with `ON CONFLICT ... DO NOTHING`), and still derives everything from the verified session

### 2. UI Component: Add Student Registration CTA in Header

- Show "Register as Student" CTA **only** for authenticated users who do **NOT** have a student role in `user_roles`
- CTA explains: `"JG University is the temporary default university during this phase"`
- On click, calls the new `/api/student-register` endpoint
- Shows loading state during server-side provisioning
- On success: shows success message + user email + "Sign Out" in Header (student role now active)
- On failure: shows friendly error message; handles authentication errors, university not found, duplicate submission, server error
- **Do NOT show CTA** for users who already have any role (student, university_admin, super_admin) — retain existing UI
- **Do NOT** add unrelated onboarding fields (no bio, no full name, no username — those are for profile later)
- **Do NOT** redesign existing authentication interface (GoogleSignInButton remains unchanged)

### 3. Possibly Modify `src/app/auth/callback/route.ts`

- **No changes needed** — already safe as-is; runs for all users without modifying roles
- The callback exchanges code for session and validates redirect; does NOT create user_roles or assign universities
- This is the correct behavior per the core constraint

### 4. Possibly Modify `src/lib/roles.ts`

- **No changes needed** — helpers safely return `isAdmin: false` for users without roles
- `getAdminScope` queries `user_roles` — returns empty array for new users → `isAdmin: false, isSuper: false`
- `canAccessUniversity` — returns `false` if not super_admin and no uni admin universities
- This is correct: new students start with no roles, admins assign later

---

## C. Database Changes — CRITICAL: A New Migration (0023) IS Genuinely Required

### The INSERT Blocker (verified against live migrations)

**A plain app-client `INSERT` into `user_roles` will be rejected.** Two independent layers block it:

1. **Base-privilege layer (42501 — PostgREST enforces privileges *before* RLS):**
   `supabase/migrations/0015_rls_table_grants_user_roles.sql` grants `authenticated` **SELECT only** on `public.user_roles`. No base `INSERT` privilege has ever been granted to `authenticated` (nor to any non-admin role). A publishable-key client (role `authenticated`) issuing `.from('user_roles').insert(...)` fails with `42501` (insufficient privileges) before RLS is even evaluated.

2. **RLS layer (independently rejects non-admins):**
   `supabase/migrations/0002_rls_policies.sql` (recreated in `0004_security_function_hardening.sql`) defines the only `INSERT` policy on `user_roles` as:
   ```sql
   CREATE POLICY "Super admins can assign roles"
     ON user_roles FOR INSERT TO authenticated
     WITH CHECK (is_super_admin());
   ```
   Even if base INSERT privileges existed, `WITH CHECK (is_super_admin())` rejects any caller who is not the `university_id IS NULL` super_admin. A role-less Google user cannot pass this.

**Consequence:** the API-route sample in §G that performs a bare `.from('user_roles').insert(...)` will **fail at runtime** in production. This is a defect in the original Phase 1 draft (which claimed "no database changes are required"). That claim is **invalid**.

### Two ways to make a working self-service student registration

**Option (a) — scoped self-INSERT RLS policy + base INSERT grant:**
```sql
-- New migration 0023
CREATE POLICY "Users can self-register as student"
  ON user_roles FOR INSERT TO authenticated
  WITH CHECK (
    new.user_id = auth.uid()
    AND new.role = 'student'
    AND new.university_id IS NOT NULL
  );
GRANT INSERT ON public.user_roles TO authenticated;
```
- The scoped `WITH CHECK` is strict: a user may only insert their own row, only with `role = 'student'`, only for a concrete (non-NULL) university. It can never create/alter a `super_admin` (which requires `university_id IS NULL`) or any other role.
- **Risk:** the base `GRANT INSERT` gives `authenticated` a *table-level* write capability. Its scope is then defined entirely by RLS. The `WITH CHECK` above is narrow, but any future loosening of that policy widens the blast radius. This is the reason the e234 constraints warn against "granting broad INSERT/UPDATE privileges to authenticated users."

**Option (b) — SECURITY DEFINER RPC (0004-pattern, recommended):**
```sql
-- New migration 0023
CREATE OR REPLACE FUNCTION public.assign_student_default_university()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    caller uuid := auth.uid();
    jg_univ uuid;
BEGIN
    IF caller IS NULL THEN
        RAISE EXCEPTION 'auth required';
    END IF;

    -- Reject if the caller already holds ANY role (never silently add a 2nd role;
    -- never touches existing super_admin / university_admin / student rows)
    IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = caller) THEN
        RETURN 'already_has_role';
    END IF;

    -- Resolve the temporary default university server-side (no client input)
    SELECT id INTO jg_univ
      FROM public.universities
     WHERE name = 'JG University' AND is_active = true
     LIMIT 1;
    IF jg_univ IS NULL THEN
        RAISE EXCEPTION 'JG University not found or inactive';
    END IF;

    -- Idempotent insert; ON CONFLICT (user_id, university_id, role) DO NOTHING
    -- handles concurrent/duplicate submissions without ever overwriting.
    INSERT INTO public.user_roles (user_id, university_id, role)
    VALUES (caller, jg_univ, 'student')
    ON CONFLICT (user_id, university_id, role) DO NOTHING;

    RETURN 'registered';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.assign_student_default_university() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_student_default_university() TO authenticated;
COMMENT ON FUNCTION public.assign_student_default_university() IS
  'SECURITY DEFINER: explicit student self-registration for role-less users. Derives caller from auth.uid() (no caller-supplied user_id). SET search_path = ''. Rejects callers with any existing role. Idempotent via ON CONFLICT DO NOTHING.';
```
- **No caller-supplied `user_id`** — the function derives the caller from `auth.uid()` internally (satisfies "no client-supplied user ID" and "derive user ID from verified server-side session only" at the DB layer, not just the app layer).
- **No `p_university_id` parameter** — the JG University ID is resolved inside the function; a client cannot steer a user onto another university.
- **Never touches the super-admin record:** the "already holds ANY role" guard returns `already_has_role` before any write, so the single `university_id IS NULL, role='super_admin'` row is unreachable by this path. It also satisfies "reject provisioning for existing super_admin or university_admin" and "users with existing roles must not be silently assigned another role."
- **Idempotent:** `ON CONFLICT (user_id, university_id, role) DO NOTHING` is safe against repeated and concurrent submissions.
- **Grant scope is minimal:** `REVOKE ... FROM PUBLIC; GRANT EXECUTE ... TO authenticated` follows the exact `0004_security_function_hardening.sql` pattern. It grants execute on *this one* function only — it does **not** broaden any base table privileges on `user_roles` (no `GRANT INSERT`), so the existing super-admin-only INSERT/UPDATE/DELETE RLS policies are unchanged.

### Recommendation

**Option (b)** is recommended: it touches **zero** RLS policies and grants **no base table write privilege** to `authenticated`; all safety logic (role guard, university resolution, idempotency) is centralized in a single audited `SECURITY DEFINER` function that the API route calls via `supabase.rpc('assign_student_default_university')`. Option (a) is a viable fallback if the user prefers policy-based over function-based, but it introduces a base `GRANT INSERT` that the e234 constraints explicitly caution against.

### DECISION POINT — conflicts with the "No migrations / No production SQL changes" constraint

Both working options require **exactly one new migration (0023)** that must be applied in the Supabase SQL Editor (service_role), because:
- the publishable-key client cannot self-INSERT into `user_roles` today (no base INSERT grant + super-admin-only INSERT policy);
- the OAuth callback must remain session-only, so the insert cannot be smuggled into the callback.

The user's standing constraint is verbatim: **"No migrations. No production SQL changes."** This is the key blocking decision:

- **(i) Approve one new migration (0023)** — either Option (b) [recommended] or Option (a). This is a *new* file `supabase/migrations/0023_student_self_registration.sql`; it does not alter or re-run any existing migration and does not modify any existing row, RLS policy, or grant (Option b). It is applied manually by the user in the Supabase Dashboard, exactly as the super-admin bootstrap row was.
- **(ii) Defer the feature** — implementation stays code-only and the registration CTA is disabled/hidden until the migration can be applied. No files or DB are modified now.

Until this is resolved, **no implementation (Phase 2) and no database change** occurs. The design doc itself (this file) is the only artifact corrected in Phase 1.

### Verified constraint & role set (corrections to the original draft)

**Unique constraint** (from `0001_initial_schema.sql`, lines 94–107) — confirmed as the constraint used by `ON CONFLICT`:
```sql
CREATE UNIQUE INDEX idx_user_roles_unique ON user_roles (user_id, university_id, role);
```

**Role set:** the DB-level CHECK in `0001` still reads `('student','moderator','university_admin','super_admin')`, **but** `0010_remove_moderator_role.sql` deleted all `moderator` rows and narrowed `has_role(text, uuid)` to validate against `('student','university_admin','super_admin')`. **Use `('student','university_admin','super_admin')` in all design prose and app logic**; do not treat `moderator` as a live role. (Note: no migration has dropped the `moderator` value from the `0001` CHECK constraint text, so a raw literal `'moderator'` would not be rejected by the CHECK — but no live code path produces it, and `has_role` rejects it.)

---

## D. Security Rationale (addressing all 7 e234 security requirements)

### 1. Do not trust client-supplied user ID or university ID

- User ID derived from **verified server-side session** via `supabase.auth.getSession()`
- University ID resolved from `public.universities` by name `'JG University'` AND `is_active = true` — **query-only**, no client input
- No `user_id` or `university_id` accepted from client in the registration flow

### 2. Do not expose service-role credentials to browser

- All operations are **server-side only** in the API route
- Client never sees service-role credentials or connection strings
- API route uses the shared `createClient()` from `@/lib/supabase/server` (publishable key + `cookies()` store); no service-role key exists in the repo
- The recommended `SECURITY DEFINER` function runs in Postgres under the function owner's role for that single transaction — it is invoked by the app client with the **publishable key**, not by service-role code

### 3. Do not weaken existing RLS policies

- **Option (b, recommended): zero RLS policies are created, dropped, or altered.** The four live `user_roles` policies (0002/0004) are untouched, as are all base table grants (0015 SELECT-only stays as-is)
- **Option (a):** adds one new scoped INSERT policy and one new base `GRANT INSERT`; existing policies are still not modified or weakened — but a new, narrow write path for `authenticated` is introduced

### 4. Do not grant broad INSERT/UPDATE privileges to authenticated users

- **Option (b) grants no base table privilege** on `user_roles`. It grants `EXECUTE` on exactly one function only, following the established `0004_security_function_hardening.sql` pattern (`REVOKE ... FROM PUBLIC; GRANT EXECUTE ... TO authenticated` — the same grants already exist for `has_role`, `is_super_admin`, `is_university_admin`, `is_university_member`)
- The function's own `WITH CHECK`-equivalent logic is narrow: caller = `auth.uid()`, rejects any caller with an existing role row, fixed role value `'student'`, server-resolved `university_id`
- **Option (a) would grant `INSERT` on the table** — permissible only because the scoped policy's `WITH CHECK` limits it to self/student/non-NULL-university rows; it is the weaker option for exactly this reason

### 5. SECURITY DEFINER function — caller authorization validation (option b)

- `assign_student_default_university()` takes **no arguments**: no `p_user_id` (0004 removed caller-supplied user IDs from all security functions), no `p_university_id`
- Derives the caller via `auth.uid()`; raises if `NULL` (unauthenticated RPC call)
- Rejects provisioning when the caller **already has any `user_roles` row** — this simultaneously enforces: never overwrite existing roles, reject super_admin/university_admin callers, and "users with existing roles must not be silently assigned another role"
- `SET search_path = ''` (empty, per 0004 hardening); all table references schema-qualified `public.`

### 6. Inspect actual unique constraints on user_roles before writing conflict-handling logic

- **Verified from `supabase/migrations/0001_initial_schema.sql`**: Unique index `idx_user_roles_unique` on `user_roles(user_id, university_id, role)`
- Design uses `ON CONFLICT (user_id, university_id, role) DO NOTHING` — matches the verified constraint exactly
- **Do not assume** `ON CONFLICT (user_id, university_id, role)` is correct without inspecting migration 0001 — this has been done

### 7. Do not assume ON CONFLICT (user_id, university_id, role) is the correct constraint

- **Inspected from migration 0001**: The constraint is `idx_user_roles_unique` on `(user_id, university_id, role)`
- Design explicitly references this constraint name and column order
- `ON CONFLICT (user_id, university_id, role) DO NOTHING` is designed to match this exact constraint

### Summary of Security Rationale

| Requirement | How It's Met |
|-------------|-------------|
| No client-supplied user/university ID | User ID from `auth.uid()` (DB) and `getSession()` (app layer); university resolved server-side in the function |
| No service-role credentials in browser | Publishable-key app client + `SECURITY DEFINER` RPC; no service_role key in repo |
| RLS policies not weakened | Option (b) alters none; option (a) only adds a narrow self-INSERT policy |
| No broad INSERT/UPDATE to authenticated users | Option (b) grants no base table privilege; option (a) grants table INSERT bounded by a strict scoped policy |
| SECURITY DEFINER validation | `assign_student_default_university()`: no args, `auth.uid()`, existing-role guard, `SET search_path = ''`, 0004-style REVOKE/GRANT |
| Unique constraint inspection | Verified from migration 0001: `idx_user_roles_unique` on `(user_id, university_id, role)` |
| Not assuming constraint | Design explicitly references the verified constraint name and columns |

---

## E. UI Requirements (addressing all 6 e234 UI requirements)

### 1. Add a clear Student registration option for users who have authenticated but do not have a role

- CTA appears in Header for authenticated users without a student role
- Label: `"Register as Student at JG University"`
- Tooltip/explanation: `"JG University is the temporary default university during this phase"`

### 2. Explain that JG University is the temporary default university during this phase

- CTA includes explanatory text
- No university selection UI — JG University is the fixed temporary default
- This is explicitly temporary; future phases may add university selection

### 3. Show a clear success state after registration

- On successful provisioning: toast/success message showing user email and "Student role activated"
- Header updates to show user email + "Sign Out" (student role now active)
- User redirected to `/modules` with student role functional

### 4. Handle existing assignments (users who already have a role must not be silently assigned another role)

- API route checks `user_roles` for existing student role before inserting
- If student row exists: returns `{ already_registered: true }`; UI shows message "You are already registered as a student at JG University"
- If user has **other** role (university_admin, super_admin): CTA not shown; existing role preserved
- **Never** silently overwrite existing assignments

### 5. Handle authentication failures gracefully

- If user not authenticated: return 401, show login prompt
- If session validation fails: show friendly error, do not crash
- OAuth errors handled by existing `/auth/error` page

### 6. Handle duplicate submissions gracefully (idempotent ON CONFLICT DO NOTHING)

- `ON CONFLICT (user_id, university_id, role) DO NOTHING` on INSERT
- Safe against repeated submissions and concurrent requests
- API returns `{ already_registered: true }` on conflict (even if first INSERT didn't execute due to race)

### Additional UI Handling

- **Server errors**: Show friendly error message; log details server-side
- **University not found**: Return 404 with message "JG University not found — contact administrator"
- **Do not add unrelated onboarding fields**: No bio, full name, username in this phase
- **Do not automatically assign student role to every Google account**: User must explicitly click CTA
- **Do not change the OAuth callback to blindly assign roles**: Callback remains session-only
- **Do not modify the existing super-admin record**: Protection verified via `is_super_admin()` check
- **Do not introduce university selection yet**: JG University is the temporary default
- **Do not deploy or modify production data without explicit approval**: Phase 1 is design-only

---

## F. Key Design Decisions

### 1. New User Flow: Google OAuth → Session → Student Registration CTA → Explicit Registration

```
1. User clicks GoogleSignInButton → OAuth flow begins
2. Browser redirects to Google consent screen → user grants permissions
3. Google redirects to /auth/callback?code=<auth_code>&next=/modules
4. Callback exchanges code for session → supabase.auth.exchangeCodeForSession(code)
5. Session established; user redirected to /modules
6. Header checks user_roles: if no student role → show "Register as Student" CTA
7. User clicks CTA → calls POST /api/student-register
8. API verifies the session, then invokes the SECURITY DEFINER RPC
   assign_student_default_university() (migration 0023, option b):
   the function rejects callers with any existing role, resolves JG
   University server-side, and INSERTs idempotently
9. Result 'registered' → clear success state; result 'already_has_role'
   → existing assignment preserved (idempotent outcome)
10. User sees success message; redirected to /modules
```

### 2. Returning User Flow: Google OAuth → Session → Check Existing Role → Skip or Retain

```
1. User clicks GoogleSignInButton → OAuth flow begins
2. Browser redirects to Google consent screen → user grants permissions
3. Google redirects to /auth/callback?code=<auth_code>&next=/modules
4. Callback exchanges code for session → session established
5. Header checks user_roles for existing role:
   - If student role exists → skip registration offer, retain existing assignments
   - If other role (university_admin/super_admin) → show appropriate UI, do NOT assign student role
   - If no role → show "Register as Student" CTA (new user or returning without student role)
6. User interacts with UI as appropriate
```

### 3. Super-Admin Protection

- super_admin record has `university_id IS NULL, role = 'super_admin'`
- UNIQUE constraint on `(user_id, university_id, role)` with `university_id IS NULL` prevents accidental university assignment
- `is_super_admin()` checks `university_id IS NULL AND role = 'super_admin'` — the single super-admin record is permanently protected
- No code path can modify this record without service_role

### 4. Idempotency

- `ON CONFLICT (user_id, university_id, role) DO NOTHING` on user_roles INSERT
- Safe against repeated submissions and concurrent requests
- If two requests arrive simultaneously: first inserts, second meets conflict → DO NOTHING → no duplicate row
- API returns `{ already_registered: true }` on conflict

### 5. JG University Verification

- Query `public.universities WHERE name = 'JG University' AND is_active = true` → get UUID
- If not found: return error; this is read-only verification, no grants modified
- University config already in `src/config/site.ts`: `{name: "JG University", shortName: "JGU", location}`

### 6. New vs. Returning User Distinction

- Check if `user_roles` row exists for that `user_id` with `role = 'student'`
- **No row exists** → New user (or returning without student role) → can offer registration
- **Row exists** → Returning student with existing assignment → never overwrite (ON CONFLICT DO NOTHING)
- This check is in the **registration API / SECURITY DEFINER function**, NOT in the OAuth callback

### 7. Role Escalation Prevention

- Live RLS policies restrict `user_roles` UPDATE/DELETE to `super_admin` only; INSERT to `super_admin` (until 0023 lands, at which point option (b) adds the scoped RPC path without touching any policy)
- No `GRANT EXECUTE TO PUBLIC` on any security function; 0004/0010 pattern: `REVOKE ... FROM PUBLIC; GRANT ... TO authenticated`
- `has_role()` validates role against the live approved set (`'student', 'university_admin', 'super_admin'` — per migration 0010)
- The recommended function rejects callers holding **any** existing role row, so no role can be stacked or altered via the self-registration path

---

## G. API Route Design (proposed for `src/app/api/student-register/route.ts`)

```typescript
// POST /api/student-register
// Server-side provisioning: explicit student registration with temporary JG University assignment
// Option (b) — SECURITY DEFINER RPC (recommended; requires migration 0023 per §C)

import { createClient } from "@/lib/supabase/server"; // async factory, publishable key + cookies()
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  // 1. Shared server client (publishable key; session cookies from next/headers store)
  const supabase = await createClient();

  // 2. Verified server-side session — user ID comes from the session only
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  // 3. Existing-role guard at the app layer (fast fail + friendly message;
  //    the function re-enforces this authoritatively in Postgres)
  const { data: existingRoles } = await supabase
    .from("user_roles")
    .select("role, university_id")
    .eq("user_id", user.id);
  if (existingRoles && existingRoles.length > 0) {
    return NextResponse.json({
      success: true,
      already_registered: true,
      message: "You already have a role on Univxrse; existing assignments are preserved.",
      user_role: existingRoles[0],
    });
  }

  // 4. Invoke the SECURITY DEFINER function — no arguments.
  //    It derives the caller from auth.uid(), rejects any existing-role caller,
  //    resolves JG University server-side, and INSERTs idempotently
  //    (ON CONFLICT (user_id, university_id, role) DO NOTHING).
  const { data, error: rpcError } = await supabase
    .rpc("assign_student_default_university");

  if (rpcError) {
    // Map Postgres raise conditions to friendly HTTP codes
    const msg = rpcError.message ?? "";
    if (msg.includes("auth required")) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (msg.includes("not found or inactive")) {
      return NextResponse.json(
        { error: "JG University not found — contact administrator" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Failed to register student role", details: msg },
      { status: 500 }
    );
  }

  if (data === "already_has_role") {
    // Concurrent duplicate: a role row already exists (first request won the race)
    return NextResponse.json({
      success: true,
      already_registered: true,
      message: "You are already registered.",
    });
  }

  // data === 'registered'
  return NextResponse.json({
    success: true,
    already_registered: false,
    message: "Student role activated at JG University.",
  });
}
```

**Option (a) variant (only if user approves the scoped RLS self-INSERT policy):** replace step 4 with an app-level sequence against the session client:
1. `SELECT` JG University: `.from("universities").select("id").eq("name", "JG University").eq("is_active", true).single()` → 404 if missing
2. `.from("user_roles").insert({ user_id: user.id, university_id: uni.id, role: "student" })` — PostgREST applies the scoped self-INSERT policy; a `23505` (unique violation) is treated as `already_registered: true` (idempotent outcome)
3. No client-supplied IDs in any step

---

## H. UI Component Design (proposed for `src/components/layout/StudentRegisterCTA.tsx`)

### Auth/role state — use the real client factory (no fictional imports)

The draft's `useSupacheck` from `@/lib/auth` **does not exist in this repo**. The component must use the same pattern as `src/components/layout/Header.tsx`: `createClient()` from `@/lib/supabase/client` (browser client, publishable key), `supabase.auth.getSession()` for initial state, and `supabase.auth.onAuthStateChange()` for live updates. Own-role visibility comes from the live self-SELECT RLS policy on `user_roles` (0002/0004: `user_id = auth.uid()`); the browser client queries its **own** rows only.

### Student Registration CTA Component

```tsx
// src/components/layout/StudentRegisterCTA.tsx
"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export function StudentRegisterCTA() {
  const [supabase] = useState(() => createClient());
  const [signedIn, setSignedIn] = useState(false);
  const [roles, setRoles] = useState<string[]>([]);
  const [checking, setChecking] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
  const [result, setResult] = useState<null | "registered" | "already" | "error">(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      setSignedIn(!!session);
      if (!session) {
        setRoles([]);
        setChecking(false);
        return;
      }
      // Self-SELECT policy (0002/0004): a user may read their own user_roles rows
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);
      if (!active) return;
      setRoles((data ?? []).map((r) => r.role));
      setChecking(false);
    };
    load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      load();
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const registerAsStudent = async () => {
    setIsRegistering(true);
    setResult(null);
    try {
      const response = await fetch("/api/student-register", {
        method: "POST",
        credentials: "include",
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Student registration failed");
      }
      setResult(payload.already_registered ? "already" : "registered");
      if (!payload.already_registered) {
        // Clear success state per e234; student role now active
        window.location.href = "/modules";
      }
    } catch (error) {
      console.error("Student registration failed:", error);
      setResult("error");
    } finally {
      setIsRegistering(false);
    }
  };

  // Hidden when unauthenticated or when the user already holds ANY role
  // (student, university_admin, super_admin — existing assignments preserved)
  if (checking || !signedIn || roles.length > 0) return null;

  return (
    <Card variant="pixel" className="p-4">
      <h2 className="font-mono text-sm text-[--color-warm-beige]">
        Activate your student role
      </h2>
      <p className="mt-1 text-xs text-[--color-muted-text]">
        JG University is the temporary default university during this phase.
        Registering explicitly assigns your student role — it is not automatic.
      </p>
      <Button
        variant="primary"
        size="sm"
        className="mt-3"
        onClick={registerAsStudent}
        disabled={isRegistering}
      >
        {isRegistering ? "Registering..." : "Register as Student at JG University"}
      </Button>
      {result === "already" && (
        <p className="mt-2 text-xs">
          You are already registered — your existing assignment is preserved.
        </p>
      )}
      {result === "error" && (
        <p className="mt-2 text-xs">
          Registration failed. Please try again, or contact an administrator.
        </p>
      )}
    </Card>
  );
}
```

### Placement

- **Primary:** `/modules` dashboard (the protected page already reached after OAuth with `next=/modules`). A role-less authenticated user lands there and sees the CTA card until registration succeeds, after which they are redirected back to `/modules` with the student role functional.
- **Secondary (optional):** Header desktop action bar / mobile action bar slot — the same component instance; the `roles.length > 0` guard means it self-hides for admins and existing students, so existing Header UI (Dashboard / Sign Out / GoogleSignInButton) is unchanged for them.
- No university selection UI, no onboarding fields (bio, full name, username) — per e234 scope.

---

## I. What MUST NOT Be Done (per e234 explicit restrictions)

| Restriction | Why |
|-------------|-----|
| **Do not automatically assign student role to every Google account** | OAuth callback only establishes session; role assignment requires explicit user action |
| **Do not change the OAuth callback to blindly assign roles on every login** | Callback runs for ALL users (new + returning); any role assignment must be explicit and idempotent |
| **Do not modify the existing super-admin record** (university_id IS NULL, role = super_admin) | UNIQUE constraint + `is_super_admin()` protection permanently protects this record |
| **Do not introduce university selection yet** | JG University is the temporary default during this phase; university selection is for future phases |
| **Do not deploy or modify production data without explicit approval** | Phase 1 is audit and design only; no production modifications |
| **Do not trust client-supplied user ID or university ID** | Derive user ID from verified server-side session only; resolve university from database by name |
| **Do not weaken existing RLS policies** | All RLS policies on user_roles remain: authenticated SELECT own, university_admin SELECT own univ, super_admin ALL |
| **Do not grant broad INSERT/UPDATE privileges to authenticated users** | Base-table INSERT/UPDATE/DELETE on `user_roles` remains super-admin-only (RLS) and no base-table write privilege is granted to `authenticated`. Migration 0023 adds exactly ONE scoped function grant: `EXECUTE` on `assign_student_default_university()`, following the established 0004/0010 pattern (`REVOKE ... FROM PUBLIC; GRANT ... TO authenticated` — the same restriction already applies to `has_role`, `is_super_admin`, `is_university_admin`, `is_university_member`) |
| **Do not assume ON CONFLICT (user_id, university_id, role) is the correct constraint** | Verified from migration 0001: constraint is `idx_user_roles_unique` on `(user_id, university_id, role)` |
| **Do not add unrelated onboarding fields** | No bio, full name, username in this phase — those are for profile creation (Phase 2C.2, deferred) |
| **Do not redesign existing authentication interface** | GoogleSignInButton remains unchanged; only add CTA for students without roles |

---

## J. Verification Checklist (for Phase 3 later)

### Code-Level Verification

- [ ] `npm run lint` passes (no new warnings)
- [ ] `npm run build` passes (TypeScript + static generation)
- [ ] New API route `/api/student-register` validated
- [ ] **Gating: migration 0023 applied (Option b: SECURITY DEFINER RPC; Option a: scoped self-INSERT policy) OR feature deferred (Option ii) — no code ships without one of these**
- [ ] API invokes the no-argument RPC `supabase.rpc("assign_student_default_university")` (Option b); result mapping: `'registered'` → success, `'already_has_role'` → already_registered true; RPC errors mapped 401 ("auth required") / 404 ("not found or inactive") / 500
- [ ] Server-side existing-role guard verified: the 0023 function rejects any caller that already holds ANY `user_roles` row before attempting the INSERT
- [ ] StudentRegisterCTA component renders correctly (Header-pattern auth: `createClient()` from `@/lib/supabase/client`, own-role SELECT via RLS)
- [ ] CTA only shows for signed-in users with NO role rows (student, university_admin, super_admin all hide it)
- [ ] ON CONFLICT (user_id, university_id, role) DO NOTHING logic matches verified constraint `idx_user_roles_unique` (enforced inside the 0023 function)
- [ ] JG University resolution happens server-side inside the function (Option b): active JG University found, or 404 surfaced
- [ ] Session validation uses server-side `createClient()` + `supabase.auth.getUser()` only

### Functional Verification (actual production browser/database — saved for later phases)

- [ ] **New user registering as student**: API route works, user gets role=student + university_id=JGU
- [ ] **Existing student signing in again**: retains existing student assignment, no duplicate row (ON CONFLICT DO NOTHING)
- [ ] **Existing super-admin signing in**: super-admin record untouched (university_id IS NULL, role = super_admin)
- [ ] **Existing university admin signing in**: retains existing assignments, no student role assigned
- [ ] **Existing user with another role (university_admin/super_admin) attempting student registration**: rejected by the 0023 function guard, existing role preserved, CTA not shown
- [ ] **Duplicate and concurrent registration submissions**: idempotent, ON CONFLICT DO NOTHING, no duplicate rows
- [ ] **Unauthenticated provisioning attempts**: returns 401, no database changes
- [ ] **JG University not found error**: returns 404, graceful handling

### Security Verification

- [ ] No client-supplied user_id or university_id in API route
- [ ] No service-role credentials exposed to browser
- [ ] RLS policies unchanged and still enforce properly
- [ ] Super-admin record completely untouched
- [ ] OAuth callback still runs for all users without modifying roles
- [ ] No `GRANT EXECUTE ... TO PUBLIC` on any function; 0023 follows the 0004/0010 pattern (REVOKE PUBLIC; GRANT `authenticated`) — one scoped function grant only, no base-table INSERT/UPDATE/DELETE privilege to `authenticated`

### Compliance Verification

- [ ] All 7 e234 security requirements addressed in design
- [ ] All 6 e234 UI requirements addressed in design
- [ ] No production SQL changes executed
- [ ] All existing uncommitted work preserved
- [ ] Read-only SQL report generated and verified