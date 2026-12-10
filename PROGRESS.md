# PROGRESS — Milestones

_Chronological record. Do not duplicate full handoffs. Never mark work complete without evidence._

## 2026-12-10 — Student registration (e234) + logout role-fetch fix + admin publishing audit (uncommitted)
- **e234 explicit student registration** — committed `f8ecad3`, now FROZEN. Non-automatic role assignment; CTA → `/api/student-register` → RPC `assign_student_default_university()` (migration `0023`). `StudentRegisterCTA.tsx` fail-closed; success navigates via `window.location.href` (intentional, do not change).
- **840d first-time experience refinement** — CTA moved into `StudentOnboarding.tsx` (new untracked file) mounted once below JG info; "all 11 modules" copy; UniAdmin admin-only; working-first ordering.
- **Logout role-fetch fix** (`src/app/unistudy-resources/page.tsx`) — role effect had no stale/unmount guard and no session re-check; `onAuthStateChange` ignored `SIGNED_OUT`. A query fired during sign-out logged an empty `{}` error. Fixed: `SIGNED_OUT` clears user+role silently; re-validate with `getUser()` before the query; `stale` flag discards in-flight responses; `roleFetchedFor` ref; real DB/network errors still logged. Cleaned the IIFE smell.
- **Admin publishing audit** — `src/app/uniadmin/page.tsx` university dropdowns standardized (announcements optional; timetables/calendar required + submit gating; PDF modal untouched). Student PDF-visibility root-cause chain C1–C7; leading hypothesis = production drift (migrations applied manually). Diagnostic SQL `supabase/DIAGNOSTICS_study_resources_visibility.sql` prepared (SELECT/SHOW only — not executed).
- **Social link** — Twitter/X → `https://x.com/univxrsee`; footer `aria-label` updated to "Univxrse on X".
- **.gitignore** — internal working docs (`HANDOFF.md`, `PROGRESS.md`, `implementation-proposal.md`, `read-only-sql-report.md`, `/memory/`) added.
- **Verified:** `npm run lint` 0 errors (4 pre-existing warnings in unchanged files); `npm run build` passes (29 routes).
- **Uncommitted** — per user instruction, no commit/push/deploy.

## 2026-12-05 — Turntable Phase 1.5: visual polish (complete, uncommitted)
- Fixed the last stale-color bug: 8 hard-coded pre-Turntable `rgba()` tints in `DashboardPreview.tsx` remapped to the token hues (coral→`rgba(244,90,77,.2)` ×4, success→`rgba(46,139,107,.2)` ×2, warning→`rgba(183,121,31,.2)` ×2); `rgba\(` sweep of `src/` confirms none remain.
- Removed redundant `active:translate-y-[5px]` from `Button` primary — `.btn-tactile:active` already applies the 5px press (`--btn-press`), incl. reduced-motion neutralization.
- Dropped the `statusStyles` map in `ModuleCards.tsx` (duplicated the Badge's own `info`/`warning`/`success` variant classes; fought the `muted` variant on `planned`, the status of all 11 modules) and the now-unused `cn` import.
- Preserved prior-session polish: pink Modules band, `.tile-tactile` icon tiles, `.card-lift` hover, `font-display` module titles, yellow hard-shadow "planned" chip. Verified no `Card hoverable` transform conflict with `.card-lift` (hoverable adds only `cursor-pointer`).
- **Verified:** `npm run lint` 0 errors (3 pre-existing profile warnings); `npm run build` passes (28 routes); diff inspected; desktop/mobile + focus/reduced-motion checks recorded in HANDOFF.md.
- **Uncommitted** — per user instruction, no commit/push/deploy.

## 2026-12-05 — Turntable Phase 1: token flip + tactile primitives (complete, uncommitted)
- Flipped all design-token **values** to the approved light "cream + ink" world (surfaces cream/white/pink, ink `#21191D` outlines + hard-offset shadows, coral/blue/yellow accents) across `globals.css` (`@theme inline` + `:root`) and `design-tokens.ts` (mirrored). Token names stable — 648 usages untouched.
- Typography: added **Bricolage Grotesque** (`--font-display`) via next/font in `layout.tsx`; all 5 font vars on `<html>`; `themeColor` → `#F5EBDD`.
- Primitives wired to the new system: `Button` `primary` variant uses `.btn-tactile` physics (5px ink shadow default / hover lift −2px / active press +5px / coral focus / disabled static) + cream text on coral; `Card` `pixel` variant = 2px ink border + pixel shadow → hover-shadow step; `Badge` `muted` = cream chip with soft border.
- `site.ts` module colors remapped onto the Turntable palette (coral/coral-deep/warning/success/blue); eliminated near-invisible `#E8D6B8`. `Contributions.tsx` demo-data colors (`#6b9b6b`/`#E8D6B8`/`#B9473D`) remapped to `#2E8B6B`/`#B7791F`/`#D9453A`; hex sweep confirms no stale colors left in `src/`.
- **Verified:** `npm run lint` 0 errors (3 pre-existing profile warnings); `npm run build` passes; built CSS confirms concrete `:root` shadow values win the self-referential `@theme inline` var (no cycle), `.btn-tactile`/Bricolage `@font-face` generated; reduced-motion block neutralizes all transforms/animations.
- **Uncommitted** — per user instruction, no commit/push/deploy this session. Header/Footer adapt automatically via stable token names (warm-beige→ink deliberate).

## 2026-12-05 — Deep Architecture Assessment (read-only, complete)
- Four scoped Explore subagents: app/routing, frontend/components, backend/DB, config/workflow. Synthesis delivered in-session: full architecture map, findings F1–F14, top five, phased roadmap 0–4, explicit not-change list.
- Headline items: **F1 (High, security)** — RLS may be inert on `announcements`/`study_resources`/`calendar_events` if migration 0019 was never applied to the live DB; **F2** — 0014 spec divergence (0011 dropped `file_type`, 0014's `CREATE TABLE IF NOT EXISTS` resurrects it) → forward-only 0020; **F3/F4** — `requireAdmin()` copy-pasted in 4 of 5 API handlers + inline download variant, 4 university-resolution variants; **F5** — ~16 pages hand-roll session/role bootstrap → one `useUser()` hook.
- **No files modified.** No recommendation implemented — awaiting user approval. Phase 0 = user runs the read-only `pg_class` RLS check in the Supabase dashboard.

## 2026-12-05 — Scoped Architecture Review (read-only)
- Mapped `src/app/`, `src/components/`, `src/lib/`, `src/config/`, `src/types/`, `supabase/`, `.claude/`, root config, and Vercel deployment via two Explore subagents.
- Existence checks: `src/hooks/` **does not exist**; `src/styles/` exists but **empty**; `docs/` and `HANDOFF.md` **absent** (both before this task).
- **Verified:** `lint` + `build` green; zero files modified. Review is self-documenting.

## 2026-12-05 — Nine-Pass Unslop Redline
- Passes completed: spacing, color, icons, copy, type, layout, details, visuals, motion — on chrome (Header/Footer), landing (Hero/DashboardPreview/ModuleCards/Contributions), and primitives (Button/Card/Badge).
- **Verified:** `npm run lint` (0 errors), `npm run build` (passes).
- **Committed in `a69383f`** — 20 files: 16 unslop modifications + 9 stale report deletions. Do not deploy.

## 2026-11-27 — Phase 2C.1 Google OAuth (completed)
- `GoogleSignInButton`, `/auth/callback`, `/auth/error`, `/modules` protected page, session middleware + Header auth state.
- **Verified:** lint/build pass; flow checklist recorded in CLAUDE.md.
- Phase 2C.2 deferred per user instruction.

## 2026-11-26 — Phase 2B1.2 Database Security (completed)
- Migrations `0001`–`0019`; RLS hardening; SECURITY DEFINER helpers with empty `search_path`; `p_user_id` removed; seed marked prototype.
- **Verified:** `supabase/AUDIT_REPORT.md` + `REMEDIATION_REPORT.md`; lint/build pass.
