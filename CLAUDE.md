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