---
name: unitimetable-implementation
description: UniTimetable page implementation with Supabase sections fetch
metadata:
  type: project
---

## UniTimetable Page Implementation

**File**: `src/app/unitimetable/page.tsx`

### Features Implemented
- Session validation using `supabase.auth.getUser()` + `onAuthStateChange` subscription
- Fetches `sections` table from Supabase with academic year, semester number, and active status
- Pixel-border card styling consistent with design tokens (--color-warm-beige, --color-primary-accent, --color-success, --color-muted-text)
- Status indicators: "Currently active" (green) or "Archived" (muted)
- Empty state: "No timetables found. Ask your admin to publish timetables."
- Auth redirect when user signs out to `/?next=/unitimetable`

### Auth Pattern (consistent across all module pages)
- `useEffect` validates session on mount via `supabase.auth.getUser()`
- `onAuthStateChange` subscribes to auth state changes
- Second `useEffect` redirects to login if user is unauthenticated after session validation
- Session state manages loading spinner and null return when unauthenticated

### TypeScript Notes
- Uses explicit type parameters with `supabase.from<Type>("sections")` for proper typing
- State initialized as `null` until data loads, then renders empty state when array is empty

### Build Verification
- `npm run build` ✅ Compiles successfully in 5.4s
- `npm run lint` ✅ 0 errors, 6 pre-existing warnings