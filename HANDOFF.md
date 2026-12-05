# HANDOFF — Current State

_Last updated: 2026-12-05_

## Active Objective
Univxrse — multi-university student ecosystem for JG University, Ahmedabad. **Project Turntable** Phase 1 (token flip + tactile primitives) **and Phase 1.5 (visual polish)** are complete in the working tree — **not committed**. Do not commit, push, or deploy without explicit user go-ahead.

## Completed Work (this session)
- **Phase 1.5 — stale-tint fix** (`src/components/home/DashboardPreview.tsx`): 8 hard-coded pre-Turntable `rgba()` tints remapped so each icon tile's 20% tint matches its token border hue — coral `rgba(185,71,61,.2)` → `rgba(244,90,77,.2)` (4×), success `rgba(107,155,107,.2)` → `rgba(46,139,107,.2)` (2×), warning `rgba(212,165,94,.2)` → `rgba(183,121,31,.2)` (2×). `rgba\(` sweep confirms zero stale tints remain in `src/`.
- **Phase 1.5 — cleanup**: removed redundant `active:translate-y-[5px]` from `Button` primary (`.btn-tactile:active` already applies the 5px press; reduced-motion block neutralizes it); removed the `statusStyles` map in `ModuleCards.tsx` — it duplicated the Badge's own `info`/`warning`/`success` variant classes and fought the `muted` variant on `planned` (the status of all 11 modules); dropped the now-unused `cn` import.
- **Phase 1.5 — carried over from prior session (preserved)**: pink Modules section band (`bg-[--color-pink]`), tactile `.tile-tactile` module icon tiles, `.card-lift` hover lift on module cards, Bricolage Grotesque (`font-display`) module titles, prominent yellow hard-shadow "planned" chip.
- **State recovery** of the three in-flight files (`globals.css`, `layout.tsx`, `design-tokens.ts`) — all complete, syntactically valid, internally consistent (token values mirrored CSS↔TS, all 5 font vars wired, no duplicate declarations, no malformed JSX).
- **Button primitive** — wired the new `.btn-tactile` physics into the `primary` variant (5px ink shadow default, hover lift −2px + deeper shadow, active press +5px + zero shadow, coral focus outline, disabled: no transform, not-allowed cursor). Fixed primary text to cream (was `primary-text` ink on coral = low contrast). Non-primary variants keep their own transitions (tactile physics is signature-only for primary).
- **Card primitive** — `pixel` variant now has the signature 2px ink border + `hover:shadow-[--shadow-pixel-hover]`; base transition extended to `box-shadow`.
- **Badge primitive** — `muted` variant remapped from solid-ink `bg-[--color-border]` (heavy on the light world) to cream chip with `border-soft`.
- **Module color mapping** (`src/config/site.ts`) — all 11 module colors remapped onto the Turntable palette so they read as text/border/tint on cream: coral `#F45A4D`, coral-deep `#D9453A`, warning `#B7791F`, success `#2E8B6B`, blue `#0788E8`. Killed `#E8D6B8` (near-invisible on `#F5EBDD` cream bg).
- **Contributions demo colors** (`src/components/home/Contributions.tsx`) — last 3 stale dark-palette hexes in demo data remapped: `#6b9b6b` → `#2E8B6B`, `#E8D6B8` → `#B7791F`, `#B9473D` → `#D9453A` (used as 12% tint + border + icon color). Project-wide hex sweep confirms no other stale colors in `src/` outside token files.
- **Build verification** — confirmed in `.next` CSS: concrete `:root` values win the cascade over the `@theme inline` self-referential `--shadow-pixel: var(--shadow-pixel)` (no runtime cycle); `btn-tactile`, `--color-cream`, `--btn-shadow-hover`, and `hover:shadow-pixel-hover` utility all generated; **Bricolage Grotesque** `@font-face` present.

## Verification Results
- `npm run lint` — **0 errors**, 3 pre-existing warnings in `src/components/profile/` (unchanged, out of scope).
- `npm run build` — **passes** (TypeScript + static generation, all 28 routes).
- Phase 1.5 verification: `rgba\(` sweep confirms all 8 stale tints gone; Button `primary` now relies on `.btn-tactile` physics only (active press via `--btn-press: 5px`); ModuleCards badge uses the Badge `variant` alone (no conflicting className layering).
- Keyboard a11y: `:focus-visible` coral outline globally (`:root` + `.btn-tactile` + component rings); Header mobile menu has `aria-expanded`/`aria-controls`.
- Reduced motion: `@media (prefers-reduced-motion: reduce)` kills all animations/transitions and `.btn-tactile`/`.card-base`/`.card-lift`/`.tile-tactile` transforms.
- Responsive: Header (mobile menu), Footer (2→4 col grid), Card/Badge/Button sizes — verified via token-driven classes. Desktop/mobile: landing section rhythm is cream (Hero) → cream (Dashboard) → pink (Modules) → cream (Contributions); grid collapses 4→3→2→1 at xl/lg/sm.

## Outstanding Issues
- **Phase 0 (open, user action):** read-only RLS check in the Supabase dashboard SQL editor — `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname IN ('announcements','study_resources','calendar_events');` If any table is `f`, that's a live exposure and migration 0019 needs approved application (with a `pg_policies` diff first).
- **Architecture findings F1–F14 not yet approved** (roadmap in PROGRESS.md context): Phase 1 hygiene → Phase 2 API authz seam → Phase 3 `useUser()` hook → Phase 4 test foundation. Do not implement without approval.
- **Note (no action taken):** dead CSS in `globals.css` unused by components — `.btn-primary`/`.btn-secondary` (primitives use Tailwind classes directly), `.card-base` (superseded by `.card-lift` + `Card` pixel variant), `.bg-contour`. Deletion is part of the unapproved Phase 1 hygiene.
- **Branch note:** current branch is `main` (CLAUDE.md references `master` and "10 modules" — both stale).
- **Lint warnings (pre-existing, not from this work):** `ProfileCard.tsx:35`, `ProfileForm.tsx:226` (`no-img-element`); `ProfileForm.tsx:98` (`exhaustive-deps`).
- **Phase 2C.2 deferred (user instruction).**

## Important Decisions
- **STOP before deployment** — no deploys without explicit user go-ahead. Commits local-only unless asked; **nothing committed this session**.
- **Turntable is the approved visual world** (cream `#F5EBDD` + ink `#21191D` + coral/blue/yellow accents; Bricolage Grotesque display). Token **names** are stable; only **values** flipped. Do not re-derive direction.
- Tactile physics is signature-only on `Button variant="primary"`; other variants stay flat to keep hierarchy.

## Exact Next Action
Turntable Phase 1 + Phase 1.5 are complete pending user review. Suggested commit (only if user asks):
```
style(turntable): flip token values to cream+ink, wire tactile primitives, phase 1.5 polish
```
Await user visual review / go-ahead before any commit, push, or deploy.
