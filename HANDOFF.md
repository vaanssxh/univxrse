# HANDOFF — Current State

_Last updated: 2026-12-10_

## Active Objective
Univxrse — multi-university student ecosystem for JG University, Ahmedabad. All prior visual work (Turntable Phase 1 / 1.5) is now **committed** through `f8ecad3`. This session's work is **uncommitted** in the working tree. Do not commit, push, or deploy without explicit user go-ahead.

## Completed Work (this session)

### e234 — Explicit student registration (COMPLETED 2026-12-09, committed `f8ecad3` — FROZEN)
- Role assignment is **not automatic on sign-in**. A signed-in user with no `user_roles` row sees the CTA "Register as Student at JG University"; clicking POSTs to `/api/student-register` → SECURITY DEFINER RPC `assign_student_default_university()` (migration `0023`, `SET search_path=''`, caller from `auth.uid()` only, rejects existing roles, requires seeded JG UUID active, `ON CONFLICT DO NOTHING`, EXECUTE to `authenticated` only). On success the client navigates via `window.location.href = "/modules"` (intentional — do not change).
- `StudentRegisterCTA.tsx` is fail-closed (hidden on role-query error or when any role exists).
- **Do not modify the e234 files or migration 0023 / the RPC.**

### 840d — First-time student-experience refinement (COMPLETED, uncommitted)
- Moved the registration CTA into the first-time onboarding banner `StudentOnboarding.tsx` (rendered by `ModuleCards.tsx`), mounted once below the JG University info — no duplicate mount.
- Registration button visible without scroll; JG-is-only-university copy present; stale "all 10 modules" → "all 11 modules"; UniAdmin shown as admin-only; working-first + planned-module ordering preserved.
- **`src/components/home/StudentOnboarding.tsx` is a NEW untracked file** — must be staged before commit.

### Admin publishing workflow audit (COMPLETED 2026-12-10, uncommitted)
- `src/app/uniadmin/page.tsx`: all three free-text UUID inputs replaced by a shared controlled `renderUniversitySelect` dropdown (announcements optional / timetables + calendar required with submit-button gating; PDF upload modal selector untouched; state reset on submit/Cancel).
- **`src/app/unistudy-resources/page.tsx` — logout role-fetch fix (this session):** root cause was the role-fetch `useEffect` having no unmount/stale guard and no session re-check before the authenticated `user_roles` query, and the `onAuthStateChange` handler not handling `SIGNED_OUT` / not clearing loaded role state — a query fired during sign-out resolved with no valid session and logged the empty-error `{}` at line 86. Fix: special-case `SIGNED_OUT` (clear `user` + role, reset marker, log nothing); re-validate session with `getUser()` before the query; `stale` cleanup flag discards in-flight responses after sign-out/unmount; `roleFetchedFor` ref so role fetches once per user id and refetches after a sign-out/sign-in cycle; genuine DB/network errors still logged, expected missing-session is silent. Cleaned the IIFE + redundant `user?.id ?? ""`.
- Student PDF-visibility root-cause chain C1–C7 documented; **leading hypothesis = production drift** (migrations applied manually in the Dashboard). No new repo migration needed; applying the existing migrations is the fix path.
- Read-only diagnostic `supabase/DIAGNOSTICS_study_resources_visibility.sql` prepared (SELECT/SHOW only — NOT a migration; run only with user approval).

### Social link (this session)
- `src/config/site.ts` — Twitter/X link → `https://x.com/univxrsee`; `Footer.tsx` icon `aria-label` "Univxrse on Twitter" → "Univxrse on X".

### .gitignore (this session)
- Internal working docs added: `HANDOFF.md`, `PROGRESS.md`, `implementation-proposal.md`, `read-only-sql-report.md`, `/memory/`. `README.md`, `CLAUDE.md`, and `supabase/*.md` remain tracked (supabase reports are referenced by `CLAUDE.md`).

## Verification Results
- `npm run lint` — **0 errors**, 4 pre-existing warnings (`StudentRegisterCTA.tsx:116`, `ProfileCard.tsx:35`, `ProfileForm.tsx:98` + `:226`) — none in the files changed this session.
- `npm run build` — **passes** (TypeScript + static generation, 29 routes).

## Outstanding / STOP state
- **Uncommitted work to preserve** (latest commit `f8ecad3`, branch `main`): `M` on `CLAUDE.md`, `src/app/layout.tsx`, `src/app/modules/page.tsx`, `src/app/privacy/page.tsx`, `src/app/profile/edit/page.tsx`, `src/app/profile/page.tsx`, `src/app/terms/page.tsx`, `src/app/uniadmin/page.tsx`, `src/app/unistudy-resources/page.tsx`, `src/components/home/Hero.tsx`, `src/components/home/ModuleCards.tsx`, `src/components/layout/Footer.tsx`, `src/components/layout/Header.tsx`, `src/config/site.ts`, `supabase/README.md`; `?? src/components/home/StudentOnboarding.tsx`, `?? supabase/DIAGNOSTICS_study_resources_visibility.sql`.
- **Do not** commit, push, deploy, stage, or run production SQL/migrations without explicit approval.
- **Do not** weaken RLS, expose the private `study-resources` bucket, delete production records, or insert demo content.
- **Do not** change migration 0023 / the student-registration RPC; leave `window.location.href` in `StudentRegisterCTA.tsx` unchanged.
- If a database migration is genuinely needed later, prepare it locally and explain before asking for approval.

## Important Decisions
- STOP before deployment — no deploys without explicit go-ahead.
- The e234 explicit-registration contract and migration 0023 are frozen.

## Exact Next Action
Await user review / go-ahead before any commit, push, or deploy.
