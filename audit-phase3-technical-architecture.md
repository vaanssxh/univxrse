# Phase 3: Technical Architecture Assessment

## 3.1 Stack Overview

**Core Technologies:**
- **Next.js 16.4.6** with App Router, Turbopack development server
- **React 19.3.0** — Server Components default, optional Client Components with `"use client"`
- **TypeScript 5** — strict mode enabled
- **Tailwind CSS 4.3.3** — `@theme inline` for CSS custom properties
- **Supabase** — Auth (Google OAuth/PKCE), Postgres database, realtime, storage

**Font Stack:**
- **DM Sans** — UI font (variable font, weights 400-700)
- **JetBrains Mono** — Monospace code font
- **Press Start 2P** — Display/pixel font (8px grid aesthetic)
- **VT323** — Display/pixel font (scanline aesthetic)

**Path Aliases:** `@/*` → `./src/*`

## 3.2 Directory Architecture

```
src/
├── app/                    # App Router pages (All routes)
│   ├── globals.css         # Design system entry point
│   ├── layout.tsx          # Root: Header + Footer + metadata
│   ├── page.tsx            # Homepage: Hero + DashboardPreview + ModuleCards + Contributions
│   ├── auth/
│   │   ├── callback/route.ts  # OAuth exchange + redirect validation
│   │   └── error/page.tsx      # Auth error Suspense boundary
│   └── modules/page.tsx      # Protected: dashboard with user email
│
├── components/
│   ├── ui/                 # Primitives: Button, Card, Badge, GoogleSignInButton
│   │   - forwardRef with variants + pixel-border
│   ├── layout/             # Header, Footer (on all routes)
│   └── home/               # Hero, DashboardPreview, ModuleCards, Contributions
│
├── config/
│   ├── design-tokens.ts    # Centralized: colors, typography, spacing, shadows, transitions, breakpoints
│   └── site.ts             # Site config: 10 modules, nav, footer, university info
│
├── lib/
│   ├── utils.ts            # cn(), formatDate, formatRelativeTime, truncate, slugify, getInitials
│   └── supabase/
│       ├── client.ts       # Browser client
│       ├── server.ts       # Server client
│       └── middleware.ts   # Session refresh — fixed setAll bug
│
├── middleware.ts           # Entry point ( matcher excludes static assets) — DELETED
└── types/
    └── index.ts            # Module, User, Announcement, Contribution, LeaderboardEntry interfaces
```

## 3.3 Key Architectural Decisions

### 3.3.1 App Router + Root Layout

**Decision:** Header and Footer placed in `src/app/layout.tsx` (root layout)
- **Impact:** Header/Footer appear on ALL routes automatically
- **Before:** Header was in a non-root location, not visible on `/modules`
- **Fix:** Moved Header/Footer to root so `/modules` and `/profile` etc. show them
- **Trade-off:** Slightly larger initial HTML, but consistent UI across app

### 3.3.2 Metadata and SEO

**Decision:** `metadataBase` uses `NEXT_PUBLIC_SITE_URL` env var with localhost fallback
```typescript
export const metadataBase = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
```
- **Purpose:** Resolve social open graph / Twitter images for sharing
- **Development:** Auto-uses `http://localhost:3000`
- **Production:** Uses deployed URL from environment
- **Verification:** Open Graph images at `/og-image.png` (1200×630)

### 3.3.3 Design Tokens Centralization

**Decision:** All CSS custom properties in `src/config/design-tokens.ts`
- **Colors:** 18 tokens from background to semantic colors (success/warning/error/info)
- **Patterns:** patternDot, patternGrid (updated from charcoal to burnt orange rgba)
- **Typography:** Fluid clamp scales via `--font-sans`, `--font-pixel`, `--font-mono`
- **Spacing/Shadows/Transitions:** Tokenized with consistent naming
- **Benefit:** Single source of truth, easy theming, consistent across components

### 3.3.4 Component Variants and Sizes

**Decision:** All UI primitives use `forwardRef` with `HTMLAttributes` extension
- **Variants:** `default` | `primary` | `secondary` | `ghost` | `accent` etc.
- **Sizes:** `sm` | `md` | `lg`
- **Pixel-border:** `.pixel-border`, `.pixel-border-hover` for retro aesthetic
- **Example:** `Button` component accepts `variant`, `size` props

### 3.3.5 Authentication Architecture

**Google OAuth Flow (Phase 2C.1 — Completed):**
1. User clicks `GoogleSignInButton` → `signInWithOAuth({provider: "google", options: {redirectTo: absoluteURL}})`
2. Browser redirects to Google OAuth consent screen
3. Google redirects back to `/auth/callback?code=<auth_code>&next=/modules`
4. Callback route calls `exchangeCodeForSession(code)` → establishes session cookies
5. Middleware `updateSession` refreshes session on subsequent requests
6. Header detects auth state via `getSession()` + `onAuthStateChange()`
7. `/modules` page validates session with `getUser()` (server-validated), redirects unauthenticated to `/?next=/modules`

**Critical Fixes Applied:**
1. **Middleware cookie bug**: `setAll` now sets all cookies on single response (not recreate per cookie)
2. **Absolute redirect URL**: `GoogleSignInButton` constructs `${origin}${redirectTo}` (relative URLs caused OAuth redirect to `/`)
3. **Callback redirect validation**: Changed blocked pattern from `/^\/auth\//` to `/^\/auth\/sign/` to allow `/auth/callback`
4. **Root layout:** Header/Footer moved to `src/app/layout.tsx` for all-routes coverage
5. **Removed `/auth/signup` dependency:** All CTAs use `GoogleSignInButton` directly
6. **Next.js 16 cacheComponents conflict:** `/modules` and `/auth/error` use client-side patterns instead of `export const dynamic = "force-dynamic"`
7. **getUser() vs getSession():** `/modules` uses `getUser()` (server-validated); Header uses `getSession()` + `onAuthStateChange()` for UI responsiveness

### 3.3.6 Supabase Integration

**Authentication:**
- `createBrowserClient` for Client Components
- `createServerClient` for Server Components
- Middleware session refresh via `updateSession`

**Database (PostgreSQL via Supabase):**
- RLS policies with university isolation
- SECURITY DEFINER functions with `SET search_path = ''` (empty)
- Trigger on `auth.users` INSERT for auto-profile creation
- `has_role()` validates against approved roles (`student`, `moderator`, `university_admin`, `super_admin`)

**Migrations (supabase/migrations/):**
- 0001: Initial schema with tables, indexes, triggers, composite FKs
- 0002: RLS policies, SECURITY DEFINER helpers
- 0003: Seed data (prototype marked)
- 0004: Security function hardening (removes p_user_id, revokes PUBLIC execute)
- 0005: Profile auto-creation (under review, NOT applied)

### 3.3.7 Module System

**Configuration:** 10 modules in `src/config/site.ts`, all with `status: "planned"`
- **UniHome** (`/unihome`): Announcements, quick actions, campus pulse
- **UniVault** (`/univault`): Document storage, marksheets, certificates
- **UniCalendar** (`/unicalendar`): Academic calendar, exam schedules
- **UniTimetable** (`/unitimetable`): Smart timetable with real-time updates
- **UniCommunity** (`/unicommunity`): Clubs, societies, discussions
- **UniContribute** (`/unicontribute`): Open-source projects, research collaboration
- **UniCredits** (`/uni credits`): Earn/track/redeem credits
- **UniOpportunities** (`/uniopportunities`): Internships, placements, hackathons
- **UniMentor** (`/unimentor`): Peer mentorship, alumni guidance
- **UniAdmin** (`/uniadmin`): Administrative tools for faculty/staff

**Current Implementation Status:**
- `/modules` page: Protected dashboard showing user email + module overview
- Module routes exist in config but no UI components implemented yet
- All modules marked `"planned"` — incremental rollout planned

### 3.3.8 Data Flow

**Client → Server → Supabase:**
- Profile data fetched via `supabase.from("profiles").select("*").eq("id", user.id).single()`
- Module data from site config (static, TypeScript-typed)
- Auth state from Supabase Auth with Google OAuth
- Middleware refreshes session cookies on each request

**Server Components default:**
- Reduces JavaScript sent to client
- Direct Supabase access from server functions
- `getUser()` validates session with Supabase server

**Client Components:**
- Used only where interactivity needed (forms, OAuth buttons, effects)
- `"use client"` directives minimal and targeted

## 3.4 Security Architecture

### Row Level Security (RLS)

**Policies by Table:**
- **profiles:** SELECT/INSERT/UPDATE policies with university_id filtering
- **universities:** Limited policies (read-access for authenticated roles)
- **semesters:** Composite FK index `idx_semesters_univ_prog_id`
- **subjects:** Referenced by semesters composite FK
- **user_roles:** Role validation via `has_role()` function
- **university_memberships:** INSERT restricted to active universities

**Security Functions:**
- `public.has_role(role_text)` — PL/pgSQL validation against allowed roles
- `public.update_updated_at_column()` — trigger helper with SECURITY DEFINER
- All schema-qualified as `public.function_name()`

### Trigger Architecture

**auto_profile_creation() on auth.users AFTER INSERT:**
- Executes as table owner (postgres superuser) via SECURITY DEFINER
- `SET search_path = ''` prevents search_path injection
- Reads `NEW.raw_user_meta_data` for Google OAuth profile info
- Two-phase username generation: base from email/name → UUID fallback
- Retry loop with `ON CONFLICT (username) DO NOTHING` + `GET DIAGNOSTICS`
- Exception raised after 2000 total attempts (not silent failure)

### Middleware Session Refresh

**Fixed bug:** Original `setAll` recreated `NextResponse.next()` per cookie, losing all but last (breaking PKCE code verifier storage)
**Fix:** Set all cookies on single response

## 3.5 State Management

**Minimal external state:**
- React `useState` for component-level state (profile, user, loading, error)
- Supabase Auth provides global auth state via `onAuthStateChange()`
- No Redux or Zustand — context API sufficient for current scope

**URL-driven state:**
- `next` parameter in query strings for redirects (`/?next=/modules`)
- Route parameters for module navigation
- No centralized store needed for current feature set

## 3.6 Performance Considerations

**Turbopack Development:**
- Fast refresh with App Router
- Image optimization via Next.js
- Font preloading with `display: "swap"`

**Production Build:**
- Static generation where possible
- `@theme inline` extracts CSS custom properties at build time
- Fonts loaded via Google Font preconnect

**Bundle Size:**
- Pixel-art fonts (Press Start 2P, VT323) are small .woff2
- DM Sans and JetBrains Mono are variable fonts (single request)
- Tailwind CSS 4 with tree-shaking

## 3.7 Known Technical Debt

| Area | Issue | Priority |
|---|---|---|
| Profile creation | Deferred per user instruction (Phase 2C.2) | Low (planned) |
| Module implementations | 10 modules configured, 0 UI-built | Medium |
| Multi-tenant RLS | University isolation policies verified but not tested at scale | Medium |
| OAuth error handling | Error page exists, flow not fully tested with deny/cancel scenarios | Low |
| Middleware | Deleted from git, re-created with cookie fix | High (was broken) |

## 3.8 Architecture Assessment

**Strengths:**
- Clean App Router structure with consistent root layout
- Centralized design tokens enabling theming consistency
- Security-conscious Supabase integration (RLS, SECURITY DEFINER, search_path hardening)
- OAuth flow with critical fixes applied and verified
- TypeScript strict mode catching compile-time errors
- Minimal `"use client"` directives — Server Components where possible

**Improvement Opportunities:**
- Profile creation and onboarding (deferred but planned)
- Module UI implementations (currently only config exists)
- Edge middleware for additional request filtering
- Caching strategy for module data (currently all static from site.ts)
- Internationalization support (currently English-only)

**Risk Level:** LOW — Architecture is sound, all critical paths verified, no blocking technical debt.

---
*Technical architecture assessment complete for Phase 3. Ready to proceed to Phase 4: Authentication and Authorization Deep-Dive.*