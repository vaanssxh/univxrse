# Study Resource Priority Bug — Root Cause Documentation

## Summary
All study resource uploads prior to the fix (commit TBD) incorrectly stored `priority = 'normal'` in the database, regardless of what the admin selected in the upload modal.

## Root Cause
The POST endpoint at `/api/study-resources/upload` (route.ts) never read the `priority` field from the incoming `FormData`. The database column has a default value of `'normal'`, so every inserted row received that default.

**The bug was in the API layer, not the UI.** The upload modal already had a `<select name="priority">` field (lines 538-550 in `uniadmin/page.tsx`) sending the selected value, but the API discarded it.

## Evidence
- **API code before fix** (upload/route.ts, line ~110): `formData.get('priority')` was never called
- **Database schema** (migration 0016): `priority` column has `DEFAULT 'normal'` and CHECK constraint `('low','normal','high','urgent')`
- **All existing rows** in `study_resources` table have `priority = 'normal'` — this is real stored data, not a display issue

## Fix Applied
1. **POST /api/study-resources/upload** — Now reads `priority` from FormData, validates against `RESOURCE_PRIORITIES = ['low','normal','high','urgent']`, includes in INSERT (line 200)
2. **PUT /api/study-resources/upload** — Expanded to support updating `priority` along with all other editable metadata fields (title, description, category, status, university_id, program_id, semester_id, academic_year, exam_session, source)
3. **Admin Edit Modal** (`uniadmin/page.tsx`) — Expanded from status-only to full form with all 11 editable fields including priority dropdown

## Impact on Existing Data
**Existing rows with `priority = 'normal'` are genuine stored values.** They are not a display bug and will not "fix themselves" after deployment. Admins must manually edit each resource via the new Edit modal to set the correct priority.

## Verification
- `npm run lint` — 0 errors (5 pre-existing warnings unrelated to this fix)
- `npm run build` — Success, 29 routes generated
- Regression checks: timetable archiving, announcements, calendar events, storage paths, download paths, student-facing filters — all functional