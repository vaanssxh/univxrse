# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Univxrse — a multi-university student ecosystem targeting JG University, Ahmedabad. Built with Next.js 16+ App Router, TypeScript strict mode, Tailwind CSS 4, and a retro pixel-art visual identity.

## Commands

```bash
npm run dev      # Start development server (Turbopack)
npm run build    # Production build (TypeScript + static generation)
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Architecture

**Stack:** Next.js 16.4.6 (App Router, Turbopack) • React 19.3.0 (Server Components default) • TypeScript 5 (strict) • Tailwind CSS 4.3.3 (CSS custom properties via `@theme inline`)

**Fonts:** DM Sans (UI), JetBrains Mono (monospace), Press Start 2P & VT323 (display/pixel)

**Path aliases:** `@/*` → `./src/*`

### Key Directories

```
src/
├── app/                    # App Router pages
│   ├── globals.css         # Design system: CSS custom properties, base styles, utilities
│   ├── layout.tsx          # Root layout, font loading, metadata
│   ├── page.tsx            # Homepage composing all sections
│   ├── auth/
│   │   ├── callback/route.ts   # OAuth callback handler (exchangeCodeForSession)
│   │   └── error/page.tsx      # Auth error page with Suspense
│   └── modules/page.tsx        # Protected modules dashboard (client-side auth check)
├── components/
│   ├── ui/                 # Primitives: Button, Card, Badge, GoogleSignInButton (forwardRef, variants, pixel-border)
│   ├── layout/             # Header, Footer (in root layout)
│   └── home/               # Hero, DashboardPreview, ModuleCards, Contributions
├── config/
│   ├── design-tokens.ts    # Centralized tokens: colors, typography, spacing, shadows, transitions, breakpoints
│   └── site.ts             # Site config: 10 modules, nav items, footer links, university info
├── lib/
│   ├── utils.ts            # cn(), formatDate, formatRelativeTime, truncate, slugify, getInitials
│   └── supabase/
│       ├── client.ts       # createBrowserClient for Client Components
│       ├── server.ts       # createServerClient for Server Components
│       └── middleware.ts   # updateSession for middleware session refresh
├── middleware.ts           # Middleware entry point (matcher excludes static assets)
└── types/
    └── index.ts            # Module, User, Announcement, Contribution, LeaderboardEntry interfaces
```

### Design System (globals.css + design-tokens.ts)

- **Colors:** Deep charcoal bg, warm beige text, burnt orange accent, semantic colors (success/warning/error/info)
- **Pixel utilities:** `.pixel-border`, `.pixel-border-hover`, `--shadow-pixel`, `--shadow-pixel-hover`
- **Typography:** Fluid clamp scales, font families via CSS variables
- **Spacing/Shadows/Transitions:** Tokenized with CSS custom properties

### Component Patterns

- All UI primitives use `forwardRef` with `HTMLAttributes` extension
- Variants via `variant` prop (`default` | `primary` | `secondary` | `ghost` | `accent` etc.)
- Sizes via `size` prop (`sm` | `md` | `lg`)
- Pixel-border variant on Card (`variant="pixel"`) for retro aesthetic
- Client components marked with `"use client"` only where needed (interactivity)

### Data & Content

- All 10 modules defined in `config/site.ts` with `status: "planned"`
- Demo data in DashboardPreview/Contributions uses fixed reference dates (`2024-01-16T12:00:00Z`) to avoid hydration mismatches in static generation
- Components clearly marked as prototype with "Demo Data" badges

## Git

- Main branch: `master`
- Remote: `https://github.com/vaanssxh/univxrse.git`
- Push requires GitHub PAT (HTTPS) or SSH key setup

## Database Security (Phase 2B1.2 — Completed 2026-11-26)

### Supabase Migrations
```
supabase/
├── migrations/
│   ├── 0001_initial_schema.sql   # Tables, indexes, triggers, composite FKs
│   ├── 0002_rls_policies.sql     # RLS policies, SECURITY DEFINER helpers
│   ├── 0003_seed_data.sql        # JG University demo data (marked prototype)
│   └── 0004_security_function_hardening.sql  # Removes p_user_id, revokes PUBLIC execute
├── README.md                      # Architecture + bootstrap procedure
├── AUDIT_REPORT.md               # Security audit with remediation status
└── REMEDIATION_REPORT.md         # Detailed fix documentation
```

### Key Security Fixes Applied
- **SECURITY DEFINER functions**: All schema-qualified with `SET search_path = ''` (empty)
- **Role validation**: `has_role()` validates against approved roles (`student`, `moderator`, `university_admin`, `super_admin`)
- **No direct EXECUTE grants**: RLS policies invoke helpers without `GRANT EXECUTE TO authenticated`
- **Composite FKs enabled**: Unique index `idx_semesters_univ_prog_id` on `semesters(university_id, program_id, id)`
- **University admin policies**: Use `public.is_super_admin()` not `OR university_id IS NULL`
- **Membership INSERT**: Restricted to active universities only
- **All trigger calls**: Schema-qualified as `public.update_updated_at_column()`
- **Missing columns added**: `updated_at` on `university_memberships` and `user_roles`
- **Seed data**: Marked as `DEMONSTRATION / PROTOTYPE DATA ONLY`
- **p_user_id removed**: Security functions only use `auth.uid()` internally (no caller-controllable user ID)

### Super-Admin Bootstrap (CRITICAL)
**Must be done manually in Supabase Dashboard SQL Editor (service_role):**
```sql
INSERT INTO user_roles (user_id, university_id, role)
VALUES ('<user-uuid>', NULL, 'super_admin')
ON CONFLICT (user_id, university_id, role) DO NOTHING;
```
Documented in `supabase/README.md` — no API/RPC/client function exists for this.

### Verification
```bash
npm run lint   # ✅ Passes
npm run build  # ✅ Passes (TypeScript + static generation)
```

## Google OAuth Authentication (Phase 2C.1 — Completed 2026-11-27)

### Implementation Summary

**OAuth Flow:**
1. User clicks `GoogleSignInButton` → `signInWithOAuth({provider: "google", options: {redirectTo: absoluteURL}})`
2. Browser redirects to Google OAuth consent screen
3. Google redirects back to `/auth/callback?code=<auth_code>&next=/modules`
4. Callback route calls `exchangeCodeForSession(code)` → establishes session cookies
5. Middleware `updateSession` refreshes session on subsequent requests
6. Header detects auth state via `getSession()` + `onAuthStateChange()`
6. `/modules` page validates session with `getUser()` (server-validated), redirects unauthenticated to `/?next=/modules`

### Key Files

| File | Purpose |
|------|---------|
| `src/components/ui/GoogleSignInButton.tsx` | Client component; accepts `redirectTo`, `children` (custom text), `variant`, `size`, `fullWidth`. Constructs **absolute** redirect URL using `window.location.origin`. |
| `src/app/auth/callback/route.ts` | Server route; exchanges code for session via `exchangeCodeForSession`; validates redirect with `validateRedirectPath` (blocks `/auth/sign*`, `//`, `\`, `/api/`, `/_next/`, `/static/`); redirects to safe destination. |
| `src/app/auth/error/page.tsx` | Error page wrapped in `Suspense` for `useSearchParams()` compatibility; displays friendly error messages. |
| `src/app/modules/page.tsx` | Protected page (client component); uses `getUser()` for server-validated session check; redirects unauthenticated users to `/?next=/modules`. |
| `src/middleware.ts` + `src/lib/supabase/middleware.ts` | Session refresh on all routes; **fixed cookie handling bug** — `setAll` now sets all cookies on single response instead of recreating response per cookie. |
| `src/components/layout/Header.tsx` | Reads auth state via `supabase.auth.getSession()` + `onAuthStateChange()`; shows "Sign Out" + "Dashboard" when signed in, `GoogleSignInButton` when signed out. |
| `src/app/layout.tsx` | Root layout includes `<Header />` and `<Footer />` so they appear on **all routes**. |

### Critical Fixes Applied

1. **Middleware cookie bug**: `setAll` was recreating `NextResponse.next()` for each cookie, losing all but the last (breaking PKCE code verifier storage). Fixed to set all cookies on single response.

2. **Absolute redirect URL**: `GoogleSignInButton` now constructs absolute URL (`${origin}${redirectTo}`) — relative URLs caused OAuth to redirect to root `/` instead of `/auth/callback`.

3. **Callback redirect validation**: Changed blocked pattern from `/^\/auth\//` to `/^\/auth\/sign/` to allow `/auth/callback` as valid redirect destination.

4. **Root layout**: Moved `Header`/`Footer` to `src/app/layout.tsx` so they appear on `/modules` and all other routes.

5. **Removed `/auth/signup` dependency**: All sign-in CTAs now use `GoogleSignInButton` directly (no Link wrappers that navigated to non-existent route).

6. **Next.js 16 cacheComponents conflict**: `/modules` and `/auth/error` use client-side patterns (`useEffect` + `redirect`, `Suspense` wrapper) instead of `export const dynamic = "force-dynamic"` which conflicts with `cacheComponents: true` in `next.config.ts`.

7. **getUser() vs getSession()**: `/modules` uses `getUser()` (server-validated) for security; Header uses `getSession()` + `onAuthStateChange()` for responsive UI updates.

### Supabase Dashboard Configuration Required

- **Site URL**: `http://localhost:3000`
- **Redirect URLs**: Must include `http://localhost:3000/auth/callback`

### Verification Checklist (Post-Deploy)

- [ ] `npm run lint` ✅ Passes
- [ ] `npm run build` ✅ Passes
- [ ] Homepage loads with Header showing "Get Started" button
- [ ] Click "Get Started" → Google OAuth → redirects to `/modules`
- [ ] `/modules` shows dashboard with user email + "Sign Out" in Header
- [ ] Click "Sign Out" → Header shows "Get Started" again
- [ ] Direct navigation to `/modules` when signed out → redirects to `/?next=/modules`
- [ ] OAuth error (cancel/deny) → `/auth/error` page with friendly message

### Next Phase (2C.2 — Deferred per User Instruction)

> "Do not proceed to profile creation or onboarding yet"

Phase 2C.2 will implement:
- Profile creation on first sign-in (upsert to `profiles` table)
- University membership request flow (insert to `university_memberships` with `pending` status)
- Role assignment interface (super_admin only)
- Onboarding wizard

## Explicit Student Registration — e234 (Completed 2026-12-09, committed f8ecad3 — FROZEN)

Role assignment is **not automatic on sign-in**. A signed-in user who holds no `user_roles` row sees the explicit CTA ("Register as Student at JG University") on `/modules`; clicking it POSTs to `/api/student-register`, which invokes the SECURITY DEFINER RPC `assign_student_default_university()` (migration `0023_assign_student_default_university.sql`): no arguments, `SET search_path = ''`, caller from `auth.uid()` only, rejects users holding any existing role (`already_has_role`), requires the seeded JG University UUID (`a1b2c3d4-e5f6-7890-abcd-ef1234567890`) to be active, `ON CONFLICT DO NOTHING`, EXECUTE granted to `authenticated` only. On success the client navigates to `/modules` via `window.location.href` (intentional — do not change).

| File | Purpose |
|------|---------|
| `src/components/layout/StudentRegisterCTA.tsx` | Client CTA; hidden when signed out or when the user holds any role; **fail-closed** — on role-query error the CTA is hidden (not shown); `inFlight` ref guard against duplicate submits |
| `src/app/api/student-register/route.ts` | `getUser()` fast path; maps RPC errors: "auth required"→401, "not found or inactive"→404, else generic 500 (raw Postgres errors are logged server-side, never echoed to the client) |
| `src/app/modules/page.tsx` | Renders `<ModuleCards />` + `<StudentRegisterCTA />` after server-validated session check |
| `supabase/migrations/0023_assign_student_default_university.sql` | The RPC itself; applied manually in the Supabase Dashboard (like all migrations) |

**Constraint: do not modify the e234 files or migration 0023 / the RPC.**

## Admin Publishing Workflow Audit (Completed 2026-12-10 — changes UNCOMMITTED)

Scope: audit + local fixes for the admin publishing workflows (announcements, study resources/PDFs, timetables, calendar events), university selector consistency, and student-facing PDF visibility. Verification performed: `npm run lint` (0 errors, 4 pre-existing warnings outside the changed files) and `npm run build` (success, 29 routes). End-to-end scenarios were verified by code inspection + local runtime only; **no production tests were performed** and no production claims are made.

### §2 — University dropdowns (DONE, uncommitted)

`src/app/uniadmin/page.tsx` (the only modified file, ~138+/33−): all three free-text UUID inputs are replaced by a shared controlled `renderUniversitySelect` dropdown (fetches active universities from `public.universities`, loading/error/empty/retry states, submits the UUID, never manual UUID entry):

- **Announcements** — optional; empty = system-wide (`university_id` omitted)
- **Timetables** — required for super admins; submit button gated
- **Calendar events** — required for super admins; submit button gated
- **PDF upload modal selector — untouched** (preserved per instruction; it was already working)
- University admins are unaffected: the APIs force their own university regardless of payload. Controlled select state is reset on submit and Cancel (`form.reset()` does not reset React-controlled selects).

### §3 — Student PDF visibility root-cause chain (leading hypotheses, pending production diagnostics)

Student visibility of study resources is **role-linked**, while announcements/calendar student visibility is **status-only** — that asymmetry is why announcements work but PDFs don't appear. A PDF is invisible when any link in this chain is broken:

- **C1** base SELECT on `study_resources` for `authenticated` (0021) — PostgREST enforces this BEFORE RLS
- **C2** RLS enabled on `study_resources` (0019)
- **C3** student SELECT policy "Students view approved resources" (0017/0020) — `status='approved' AND (university_id IS NULL OR EXISTS user_roles match)`
- **C4** SELECT on `user_roles` for `authenticated` (0015) — the policy's subquery depends on it
- **C5** row status must be `approved` — uploads default to `pending` (invisible by design; do not silently approve)
- **C6** the student must hold a `user_roles` row (`role='student'`, matching university) — obtainable ONLY via the 0023 RPC through `/api/student-register`
- **C7** `storage.objects` SELECT policy for the private `study-resources` bucket (0018) — the signed-URL download path

**Leading hypothesis: PRODUCTION DRIFT** — migrations are applied manually in the Supabase Dashboard, so 0015/0017/0018/0019/0020/0021/0022 may be missing in production (0022 specifically matches the observed "incomplete university selection" symptom). Secondary causes: rows stuck in `pending`, or the student lacking a role row (F5 = 0). **No new repo migration is needed; applying the existing migrations in the Dashboard is the fix path.**

### §4/§5 — Timetables & calendar events (code inspection PASS)

Timetables are `study_resources` rows with `category='exam_timetable'` (never `calendar_events` rows). `publish` flag → `status: publish ? "approved" : "pending"`; publishing archives previously approved exam timetables for that university. Calendar events: `university_id` NOT NULL (super-admin falls back to own university, else 400), `Date.parse` validation, status defaults to `draft` and is published via PUT. No fake or demo content introduced.

### Read-only diagnostic prepared (NOT executed)

`supabase/DIAGNOSTICS_study_resources_visibility.sql` — ONLY SELECT/SHOW statements; NOT a migration; run in the Supabase Dashboard SQL Editor **only with the user's explicit approval**. Sections A–F map each check to C1–C7 and the observed symptom, with an interpretation summary at the bottom.

### Proposed commit message (for the user's approval — do not commit without it)

```
fix(admin): standardize university selection across publishing workflows

- Replace manual UUID text inputs with controlled university dropdown in
  announcements, timetables, and calendar event publishing forms
- Share active universities fetch, loading, error, and retry states across
  all admin publishing forms
- Enforce required university selection with submit button gating for
  super admins on timetables and calendar events
- Allow optional university selection for announcements (defaults to
  system-wide)
- Reset controlled university state on form submission and cancellation
- Preserve existing PDF upload modal university selector behavior
- Add read-only diagnostic SQL script for study resource visibility

Co-Authored-By: Claude Code <noreply@anthropic.com>
```

### STOP state (per user instruction)

- Uncommitted work to preserve: `M src/app/uniadmin/page.tsx` + `?? supabase/DIAGNOSTICS_study_resources_visibility.sql` (latest commit `f8ecad3`, branch `main`)
- Do not commit, push, deploy, or run production SQL / migrations without explicit approval
- Do not disable or weaken RLS, expose the private `study-resources` bucket, delete production records, or insert demo content
- Do not change migration 0023 / the student registration RPC; leave `window.location.href` in `StudentRegisterCTA.tsx` unchanged
- If a database migration is genuinely necessary later, prepare it locally and explain why before asking for approval