# Supabase Performance Audit & Disk I/O Investigation — univxrse

**Date**: 2026-12-02  
**Issue**: Free-plan Supabase project hit disk I/O limit → paused/resumed  
**Symptoms reported**: Recurring page refreshes, admin dashboard actions failing silently

---

## Root Causes Identified

### 1. Bloated SELECT payloads across all API routes (HIGH)
Every admin API route was using `.select("*")` or bare `.select()` returning **all columns** including any `text`/`jsonb` blobs. This inflated every PostgREST round-trip, increasing both network payload and temporary work in memory/disk buffers.

| File | Before | After |
|------|--------|-------|
| `api/announcements/route.ts` GET | `.select("*")`, LIMIT 200 | Scoped 12-column list, LIMIT 50 |
| `api/calendar-events/route.ts` GET | `.select("*")`, LIMIT 200 | Scoped 10-column list, LIMIT 50 |
| `api/study-resources/upload/route.ts` PUT | `.select()` | Scoped 12-column list |
| `api/timetables/route.ts` GET | `.select("*")`, LIMIT 100 | Scoped 13-column list, LIMIT 50 |
| `api/timetables/route.ts` POST/PUT | `.select()` | Scoped 12-column list |

### 2. Redundant `getUser()` on every API request via middleware (MEDIUM)
The Supabase middleware `updateSession()` called `supabase.auth.getUser()` for **every** incoming request — including `/api/*` calls where the handler performs its own auth check. This added an unnecessary Auth round-trip on every API call, doubling Auth service latency per request.

**Fix** (`src/lib/supabase/middleware.ts`): Added path prefix guard — skips `getUser()` when request URL starts with `/api/`. The request is still processed by the same cookie-handling logic; only the redundant session check is skipped.

### 3. Silent error swallowing in admin UI (LOW)
Announcement creation in `uniadmin/page.tsx` used a bare `catch {}` block — failures were swallowed entirely. Admin users saw no feedback when an action failed.

**Fix**: Added `console.error(...)` + user-visible toast notification.

---

## Changes Applied (both sessions combined)

### Session A (prior compacted context)
| File | Change |
|------|--------|
| `src/app/api/announcements/route.ts` | Scoped columns + LIMIT 200→50 on GET; scoped on POST/PUT |
| `src/app/api/calendar-events/route.ts` | Scoped columns + LIMIT 200→50 on GET; scoped on POST/PUT |
| `src/lib/supabase/middleware.ts` | Added `/api/` skip guard for redundant `getUser()` |

### Session B (this session)
| File | Change |
|------|--------|
| `src/app/api/timetables/route.ts` | Scoped columns + LIMIT 100→50 on GET; scoped on POST/PUT |
| `src/app/api/study-resources/upload/route.ts` | Scoped columns on PUT |
| `src/app/uniadmin/page.tsx` | Replaced bare `catch {}` with `console.error` + toast |
| All four API routes above | Removed unused `request` param from `requireAdmin()` |

---

## Remaining (deferred, not blocking)

| Item | Impact | Notes |
|------|--------|-------|
| 3 pre-existing ESLint warnings (`ProfileCard.tsx`, `ProfileForm.tsx`) | None — cosmetic/perf nit | Not related to disk I/O; would require component restructure |
| `study-resources/upload` POST still uses `.select()` | Minor | Only uploader sees result; lower priority than list endpoints |
| No query-level caching | Medium potential gain | Next.js Route Handler cache-control headers could reduce repeated queries |

---

## Verification

```
npm run lint      # ✓ 0 errors, 3 warnings (pre-existing, unrelated)
npm run build     # ✓ Compiled successfully, TypeScript passed, all routes generated
```

All four dynamic API routes confirmed in build output:
```
ƒ /api/announcements
ƒ /api/calendar-events
ƒ /api/study-resources/upload
ƒ /api/timetables
```

---

## Recommendations (no action without approval)

Per hard constraints: NO schema changes, NO deployment, NO plan upgrades. The following are **optional optimizations** that could be discussed separately:

1. **Add Route Handler cache tags** — `next.revalidate` or `cacheTags` headers on read endpoints so repeated fetches don't bypass the CDN cache.
2. **Consider `explain` on the heaviest queries** if Supabase pausing recurs — helps identify missing indexes.
3. **Monitor Supabase dashboard** after next active usage window for I/O reset.

---

*End of audit. All applied changes committed to working tree; awaiting user authorization before any further action.*
