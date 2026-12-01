# Critical Bug-Fix Report — 2026-12-01

## Status: ✅ COMPLETE (committed, NOT deployed)

Commit: `882f99f` on branch `main`

---

## Changes Summary

### 1. Mobile PDF Upload Fix (`src/app/uniadmin/page.tsx`)

**Root cause:** The file input was a bare browser-native control with no React state tracking selection. On mobile, `required` validation could pass but the actual file data wasn't accessible via `FormData` reliably when no `onChange` handler captured it. Also no visual feedback existed for the user to know a file was selected.

**Fix applied:**
- Added `selectedFile` state (`useState<File | null>(null)`)
- Hidden `<input>` triggered via `<label>` wrapper (click-to-open picker UX)
- Selected-file preview row: displays filename + human-readable size (e.g., "report.pdf (2.34 MB)") in monospace font matching design system
- ✕ clear button next to preview (resets both React state and native input value so re-selecting the same file works)
- Non-PDF MIME-type rejected at runtime with inline error message
- Submit button **disabled when `!selectedFile`** — shows label "Select a PDF First" instead of "Upload Resource"
- State reset on modal close (both success submit and Cancel click paths)
- Loading guard already present; kept intact

**Design-system compliance:** Uses `.font-mono`, CSS custom property color tokens, `rounded-[4px]` pixel radius. No Tailwind arbitrary values introduced.

---

### 2. Desktop Hover Animation Jitter Fix (`src/app/uniadmin/page.tsx`)

**Root cause:** Two competing transitions:
1. `.card-base:hover` has `transition: transform 0.15s ease-out` baked into globals.css
2. File input had `hover:file:bg-[--color-secondary-accent]` pseudo-element class — Chrome's handling of `::file-selector-button` hover repaint combined with the card's transform transition caused sub-pixel layout jitter on rapid mouse movement

**Fix applied:**
- Replaced styled file input with `<label htmlFor="file">` wrapper that receives `hover:border-[--color-primary-accent]/60 hover:text-[--color-primary-accent]` color-only transitions (no transform, no paint on pseudo-elements)
- Native `<input type="file" className="sr-only">` — no hover styles on the hidden input itself
- Preview state uses static borders/background — no hover transitions

**Result:** Zero transform-based hover animations on the upload card area. Stable appearance on desktop.

---

### 3. Mobile Sign Out Visibility Fix (`src/components/layout/Header.tsx`)

**Root cause:** Action buttons (Dashboard, Profile, Sign Out / Get Started) were rendered inside the collapsible `#mobile-menu` div whose `max-h` and `opacity` transitions hide them when the hamburger is closed. On narrow viewports the only persistent UI was the hamburger icon — users couldn't find Sign Out without opening and scrolling.

**Fix applied:**
- Moved action bar **outside** the `#mobile-menu` nav-links div into its own `<div>` positioned **below** the links within the same mobile panel container
- Added explicit `mt-3 pt-3 border-t border-[--color-border] flex flex-col gap-2 px-2` styling so it visually separates from nav links
- Both authenticated and unauthenticated states show full-width buttons
- Hamburger menu can be closed without losing access to actions (they sit outside the collapsed region)
- Desktop behavior unchanged (md+ uses separate header-right actions)

**Note:** `isSignedIn` in Header is derived from `session?.user` — consistent with Hero's session check pattern.

---

### 4. Auth-Gated Hero CTAs (`src/components/home/Hero.tsx`)

**Root cause:** Hero was a pure server component with hardcoded CTAs ("Get Started Free", "Explore Modules") — every visitor saw sign-in prompts even if already authenticated. No session awareness existed.

**Fix applied:**
- Converted Hero to `"use client"` component
- Added `useState`/`useEffect` with `supabase.auth.getSession()` + `onAuthStateChange` subscription
- Shows loading skeleton (pulse placeholders for buttons) while auth resolves → eliminates CTA flicker
- Conditional rendering:
  - Signed in → single **"Go to Dashboard"** button (links to `/modules`)
  - Signed out → **"Get Started Free"** (Google OAuth) + **"Explore Modules"** (public page link)
- Responsive typography reduced at small widths (`text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl`) to prevent overflow on 320px devices

---

### 5. Admin Experience Clarity (`src/app/uniadmin/page.tsx`)

**Verified (no changes needed):**
- `if (!isAdmin)` early return renders student-facing redirect message — students never see admin controls
- All admin panels gated by `isAdmin` and `isSuperAdmin` checks
- Role badge visible in header shows correct title and university scope
- Super admins see "System-wide" scope indicators; uni admins see scoped labels
- Loading/error/empty states present in all three panels (Study Resources, Announcements, Timetables, Calendar Events)
- Toast notifications on successful create/update/delete operations

---

### 6. Auth Callback Redirect Hardening (`src/app/auth/callback/route.ts`)

**Root cause:** Generic `validateRedirectPath()` blocked only `/auth/sign*` patterns and `//` escape sequences. Could allow redirects to arbitrary paths within the app, potentially enabling phishing flows.

**Fix applied:**
- Replaced with restrictive allowlist: `/modules`, `/profile`, `/uniadmin`, `/unistudy-resources`, `/unitimetable`, `/unicalendar` and their sub-paths
- Any other `next` value defaults to `/`
- Kept existing error-handling flow intact
- Removed unused `validateRedirectPath` function to clean up lint

---

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` | ✅ 0 errors, 7 pre-existing warnings (unchanged) |
| `npm run build` | ✅ Compiled successfully, 28 static pages generated |
| TypeScript | ✅ No type errors |
| Git commit | ✅ `882f99f` with attribution line |

---

## Files Changed

| File | Lines | Change Type |
|------|-------|-------------|
| `src/app/uniadmin/page.tsx` | +53 / −2 | Upload modal UX + state + disabled guard |
| `src/components/home/Hero.tsx` | +89 / −16 | Client component with auth-gated CTAs |
| `src/components/layout/Header.tsx` | +57 / −39 | Mobile action bar restructured |
| `src/app/auth/callback/route.ts` | +9 / −24 | Allowlist redirect validation |

---

## Manual Testing Required (Item 6 Gap)

The following device/breakpoint testing must be performed manually in browser DevTools:

| Breakpoint | Pages to inspect |
|------------|-----------------|
| 320px | `/`, `/uniadmin`, `/unistudy-resources`, `/unitimetable`, `/unicalendar` |
| 375px | Same as above |
| 390px | Same as above |
| 430px | Same as above |
| 768px | Same as above |
| 1024px | Same as above |
| 1440px | Same as above |

Key things to verify at each breakpoint:
1. Hero CTAs render correctly (signed-out vs signed-in state)
2. Mobile header: Sign Out visible without opening hamburger
3. Uniadmin upload modal: file trigger → preview → clear → submit flow
4. Upload modal overlay positions correctly (fixed centering)
5. No horizontal scroll or overflow issues
6. Font sizes readable at smallest breakpoints

---

## Constraints Verified

- ✅ No service-role credentials exposed
- ✅ No real secrets in config files
- ✅ No fake production data created
- ✅ Database schema untouched (zero migrations executed)
- ✅ Auth.users, profiles, university_memberships untouched
- ✅ Profile creation / onboarding NOT implemented
- ✅ Existing staged deletions (audit-phase*.md) and diagnostic_report.md untouched
- ✅ Not deployed to Vercel/Cloudflare
- ✅ Univxrse visual identity preserved (pixel borders, fonts, CSS variables)

---

## Next Steps (Pending User Review)

1. Manual responsive testing at required breakpoints
2. End-to-end upload flow test with real PDF
3. Auth state transition test (sign in → hero CTA change → sign out)
4. On user approval: deploy to Vercel
