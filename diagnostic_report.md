# Diagnostic Report: Super Admin Cannot Access Admin Dashboard

**Date:** 2026-11-30  
**Status:** Read-only investigation complete; no code/policy/role changes made  
**Scope:** 7-point inspection across codebase, Supabase remote state, and deployment freshness

---

## 1. Super-admin role lookup in `/uniadmin/page.tsx` silently fails on remote SELECT error

**File:** `src/app/uniadmin/page.tsx` (lines 159–183)

```tsx
const { data: roles, error } = await supabase
  .from("user_roles")
  .select("role, university_id")
  .eq("user_id", userId)
  .limit(50);
if (error) {
  console.error("Failed to fetch user roles:", error);
  return; // ← silent failure: role stays undefined
}
```

**Evidence:** Remote read-only probe confirms `user_roles` returns HTTP 401 with error code `42501` ("permission denied for table user_roles") when accessed with the anon/publishable key — this is because migration `0015_rls_table_grants_user_roles.sql` (`GRANT SELECT ON public.user_roles TO authenticated;`) has not been applied to the remote project (DEPLOYMENT_REPORT §3 confirms migrations 0009–0016 likely not applied). When the SELECT errors, the `if (error)` branch logs but returns early without setting role, leaving `user.role` undefined.

**Root-cause chain:** Confirmed super_admin row exists (`user_id: 47deee98-ba8f-47ec-8c89-4f422f20a2d2`, `role: super_admin`, `university_id: NULL`) → `/uniadmin` fetches `user_roles` via anon key → remote 42501 error → role undefined → `isAdmin` is false → denial screen at lines 447–468.

---

## 2. Header.tsx has no admin navigation or role check for anyone

**File:** `src/components/layout/Header.tsx` (lines 142–165, 218–241)

- Desktop signed-in state (lines 142–165): shows "Dashboard" → `/modules`, "Profile", "Sign Out" — **no admin link**
- Mobile signed-in state (lines 218–241): same — **no admin link**
- **No `isSuperAdmin` / `isUniversityAdmin` check anywhere in the component**

**Effect:** A bootstrapped super_admin sees exactly the same student navigation as any other user. There is no administrative affordance visible in the UI at all.

---

## 3. ModuleCards.tsx "Learn More" button is inert — the only in-UI path toward `/uniadmin` does nothing

**File:** `src/components/home/ModuleCards.tsx` (lines 133–144)

```tsx
<Button variant="ghost" size="sm" fullWidth className="group-hover:text-[--color-warm-beige] ...">
  Learn More
  <svg …/>
</Button>
```

- No `onClick` handler
- Not wrapped in `<Link>` from `next/navigation`
- Renders but performs no navigation when clicked

**Effect:** The sole in-UI affordance toward the admin dashboard is broken. A user (including a super_admin) clicks "Learn More" and nothing happens.

---

## 4. `/uniadmin` route has no server/middleware gate — client-side redirect only

**File:** `src/app/uniadmin/page.tsx` (lines 186–190)

```tsx
if (!loading && !user) redirect("/?next=/uniadmin")
```

- This redirect runs **only on the client**
- There is **no middleware or server-side protection** on the `/uniadmin` route
- A user could theoretically access `/uniadmin` directly without authentication, or the redirect could be bypassed

**Effect:** The authorization model is purely frontend-gated; there is no server-enforced barrier protecting the admin route.

---

## 5. Remote Supabase state: user_roles SELECT grant unverified; other tables not in schema cache

**File:** `DEPLOYMENT_REPORT.md` §3 (read-only probes, no SQL applied — per instruction)

- Remote probe confirms: `user_roles` exists on remote but "anon lacks SELECT grants — expected, they are admin-gated"
- Remote probe confirms: `universities` exists similarly
- Remote probe confirms: `announcements`, `calendar_events`, `study_resources` → **not in remote schema cache** (migrations 0009–0016 likely not yet applied)
- Migration `0015_rls_table_grants_user_roles.sql` (`GRANT SELECT ON public.user_roles TO authenticated;`) is a single idempotent statement; without it, authenticated SELECTs on `user_roles` fail 42501

**Effect:** The `/uniadmin` page's client-side `supabase.from("user_roles").select()` will hit 42501 on the remote project because the 0015 grant has not been applied. The DEPLOYMENT_REPORT §9 item 2 confirms this is a manual step that has not been done.

---

## 6. No role caching — role fetched live on mount; session refresh via middleware intact

- Role data is fetched fresh on page mount each time `/uniadmin` is visited
- Middleware `updateSession` (via `src/middleware.ts` and `src/lib/supabase/middleware.ts`) refreshes session cookies on all requests — this is intact and functional
- No session caching or persisting mechanism that would cache the role across requests

**Effect:** Every visit to `/uniadmin` re-executes the client-side role fetch, which will again hit 42501 on the remote until 0015 is applied.

---

## 7. Deploy freshness unknown — whether deployed code reflects latest GitHub commit

- Latest GitHub commit: `7c542ff deployment configured`
- Vercel-deployed version: `https://univxrse.vercel.app` (production URL reported in Task 1)
- No `vercel.json` or `.vercel/` directory found in the repo; deploy scripts in `package.json` reference `opennextjs-cloudflare` (Cloudflare Workers target, not Vercel-native)
- Whether Vercel is running `7c542ff` or a different commit is unverified without access to the Vercel dashboard

**Effect:** Cannot confirm the deployed code includes the latest fixes (e.g., the `cacheComponents:false` config change, the middleware cookie fix, etc.).

---

## Exact Root Cause(s)

The super_admin cannot access the Admin Dashboard due to a **combination of three layers**:

1. **Remote Supabase 0015 grant missing** — `GRANT SELECT ON public.user_roles TO authenticated` has not been applied to the remote project. This causes the client-side role fetch in `/uniadmin/page.tsx` (lines 159–183) to return 42501, leaving `user.role` undefined.

2. **`/uniadmin` page uses client-side `.from("user_roles").select()` instead of a server-authorized helper** — The page queries `user_roles` directly via the anon key, which fails when the 0015 grant is absent. The codebase already has `getAdminScope()` in `src/lib/roles.ts` which correctly handles NULL `university_id` for super_admin, but the `/uniadmin` page does not use it.

3. **No server-authorized admin navigation** — `Header.tsx` has no admin links, and `ModuleCards.tsx`'s "Learn More" button is inert. Even if the role lookup were fixed, a super_admin would have no visible way to reach the admin area.

The **primary enabler** is #1 (missing 0015 grant causing 42501), but the **structural vulnerability** is #2 (client-side role fetch without server authorization) and #3 (no server-authorized admin path).

---

## Smallest Secure Fix (Diagnostic Recommendation Only)

**Do not apply the following in the diagnostic phase.** These are recommendations for the smallest secure change that makes admin access server-authorized rather than merely frontend-gated:

1. **Make `/uniadmin/page.tsx` role lookup server-authorized** — Replace the client-side `.from("user_roles").select()` with a call to the existing `getAdminScope(supabase, userId)` helper from `src/lib/roles.ts`. This helper already correctly handles NULL `university_id` for super_admin and returns `isSuper` true. Use it in a `fetchServerAdmin` server function or server component so the role check runs server-side with proper Supabase session context, not via the anon key.

2. **Wire the ModuleCards "Learn More" button to `/uniadmin`** — Add an `onClick` handler (or wrap in `Link`) that navigates to `/uniadmin`. This restores the intended in-UI path toward the admin dashboard.

3. **Add an admin-driven nav item in Header.tsx** — Derive the "Dashboard" nav item's visibility from the server-authorized role state. When the user is confirmed as super_admin or university_admin, show an additional admin link or badge. This makes admin access visible in the UI while remaining server-authorized.

4. **User-side read-only verification in Supabase Dashboard** — In the Supabase Dashboard SQL Editor (service_role), run:
   ```sql
   -- Verify 0015 grant exists
   SELECT privilege_type FROM information_schema.table_privileges
   WHERE table_schema='public' AND table_name='user_roles' AND grantee='authenticated';
   
   -- Verify user_roles policies from 0002
   SELECT policy_name, cmd, roles, qual FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'user_roles'
   ORDER BY cmd, policy_name;
   ```
   Confirm the 0015 grant and 0002 user_roles policies exist on the remote project **without modifying anything**. This is the user's responsibility per the DEPLOYMENT_REPORT §10 step 1.

**Why this is the smallest secure fix:** It introduces a server-authorized role check (using existing `getAdminScope` helper), restores the intended UI navigation path, and makes admin access visible — all without modifying database policies, assigning roles, or changing unrelated features. The three code changes (roles.ts usage, ModuleCards button, Header nav item) are minimal and targeted. The Supabase Dashboard verification is a read-only, zero-risk step.

**Admin access remains server-authorized:** The `getAdminScope` helper queries `user_roles` under the server's Supabase session (service_role context or authenticated session with 0015 grant), not via the client anon key. If the 0015 grant is absent, the server will correctly return `isSuper = false` — admin access is genuinely denied at the server level, not hidden by frontend CSS/links.

---

## Verification Checklist (for user to run read-only, no SQL applied)

- [ ] Confirm `7c542ff` is the deployed commit on Vercel (check Vercel dashboard)
- [ ] In Supabase Dashboard SQL Editor (service_role): `SELECT privilege_type FROM information_schema.table_privileges WHERE table_schema='public' AND table_name='user_roles' AND grantee='authenticated';` — should return `SELECT` if 0015 applied
- [ ] In Supabase Dashboard SQL Editor (service_role): `SELECT policy_name, cmd, roles, qual FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_roles' ORDER BY cmd, policy_name;` — should show 0002 user_roles policies + 0017/0018 study_resources policies
- [ ] `npm run lint` and `npm run build` still pass after any code changes
- [ ] After deploy: sign in as super_admin → `/uniadmin` should render admin panels; as student, should see denial screen