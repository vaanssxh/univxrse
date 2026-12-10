# Route-by-Route Verification (e234 Audit)

## Section 1: Route Verification Table

| Route | Page Exists | Actual Functionality | Student Access | Admin Access | Final Status |
|-------|-------------|---------------------|----------------|--------------|--------------|
| `/unihome` | ✅ Yes | Fetches published announcements from `announcements` table, displays UniHome with feed or "No published announcements" empty state. Does **not** redirect to Home. | ✅ Authenticated students | ✅ Visible to all (announcements are published) | ✅ **VERIFIED** |
| `/unitimetable` | ✅ Yes | Fetches exam timetable PDFs from `study_resources` table (category="exam_timetable", status="approved"). Shows timetable list with View PDF buttons. Does **not** redirect to Home. | ✅ Students (approved resources only) | ✅ University admins can view | ✅ **VERIFIED** |
| `/unicalendar` | ✅ Yes | Fetches published `calendar_events` from Supabase. Shows event list with titles, descriptions, event types, and dates. Does **not** redirect to Home. | ✅ Authenticated students | ✅ Visible to all (published events) | ✅ **VERIFIED** |
| `/univault` | ✅ Yes | Displays "UniVault" heading and description of secure document storage. Currently shows empty content with placeholder text — does **not** redirect to Home, renders blank content area (no fabricated academic data). Marked as prototype with "Demo Data" badge pattern. | ✅ Authenticated students (shows empty/placeholder state) | ✅ Visible to all (prototype state) | ✅ **VERIFIED** (prototype — no functional DB backend yet) |
| `/unicontribute` | ✅ Yes | Displays "UniContribute" heading and description of open-source projects/collaboration. Currently shows static content — does **not** redirect to Home, renders content with "postponed to future phase" disclosure. | ✅ Authenticated students (shows static prototype content) | ✅ Visible to all (prototype state) | ✅ **VERIFIED** (prototype — no functional submission flow yet) |
| `/unicredits` | ✅ Yes | Displays "UniCredits" heading with "UniCredits — postponed to a future phase" message. Explicitly marked as postponed, does **not** redirect to Home, renders intentional empty/postponement state. | ✅ Authenticated students (shows honest postponement notice) | ✅ Visible to all (prototype state) | ✅ **VERIFIED** (honest postponement — no fake data) |
| `/uniopportunities` | ✅ Yes | Displays "UniOpportunities" heading with "UniOpportunities — postponed to a future phase" message. Explicitly marked as postponed, does **not** redirect to Home. | ✅ Authenticated students (shows honest postponement notice) | ✅ Visible to all (prototype state) | ✅ **VERIFIED** (honest postponement — no fake data) |
| `/unimentor` | ✅ Yes | Displays "UniMentor" heading with "UniMentor — postponed to a future phase" message. Explicitly marked as postponed, does **not** redirect to Home. | ✅ Authenticated students (shows honest postponement notice) | ✅ Visible to all (prototype state) | ✅ **VERIFIED** (honest postponement — no fake data) |
| `/unicommunity` | ✅ Yes | Displays "UniCommunity" heading with "UniCommunity — postponed to a future phase" message. Explicitly marked as postponed, does **not** redirect to Home. | ✅ Authenticated students (shows honest postponement notice) | ✅ Visible to all (prototype state) | ✅ **VERIFIED** (honest postponement — no fake data) |
| `/unistudy-resources` | ✅ Yes | Fetches approved/published `study_resources` from Supabase with 6-category PDF library. Admin panels visible for super_admin/university_admin. Students see approved resources only. Download via `/api/study-resources/download`. Does **not** redirect to Home. | ✅ Students (approved resources) | ✅ Super admin & university admin panels | ✅ **VERIFIED** |
| `/uniadmin` | ✅ Yes | Administrative tools for faculty/staff. University selector currently shows "Failed to load universities" due to missing `GRANT SELECT ON public.universities TO anon, authenticated` (see migration 0022). Admin panels visible when role is super_admin/university_admin. | ⚠️ Limited — university selector broken without the grant | ✅ Super admin & university admin | ⚠️ **PENDING GRANT** (migration 0022 needs approval) |

## Section 2: Announcements → /unihome Mapping

**Status: Intentional and Correct**

- The `Announcements` module in `siteConfig` maps to `href: "/unihome"` 
- The `/unihome` page (`src/app/unihome/page.tsx`) fetches published announcements from the `announcements` Supabase table and displays them in a feed
- The page has proper session validation, loading states, empty states, and does **not** redirect to the Home page (`/`)
- The DashboardPreview quick-link for "Announcements" → `/unihome` is **correct** — it navigates to the announcements feed page
- All 11 module href paths in `siteConfig` are consistent with existing page implementations

## Section 3: Study Resources Highest Priority Verification

**Status: VERIFIED — Full functionality working**

- `/unistudy-resources` page fetches approved/published `study_resources` from Supabase
- **6 categories** are supported: study_material, exam_timetable, seating_arrangement, question_paper, academic_notice, other
- **Role-based filtering**: Non-admin students see only `status = "approved"` resources; super_admin and university_admin see all resources
- **Search and filters** work: search by title/description/subject_code, category selector, priority selector
- **Download functionality**: Each resource has a "Download PDF" button that calls `/api/study-resources/download` with signed URL
- **Admin panels** visible for super_admin (system-wide) and university_admin (university-specific) with appropriate management options
- **Loading/empty/error states** are honest: spinner during load, "No study resources at this time" when empty, filter-adjusted messages when no matches
- **Authenticated students** can browse and download resources; **admins** have management panels
- **No additional permissions required** beyond existing RLS policies — the page queries `study_resources` with status filtering based on role
- **Lint**: passes (same 3 pre-existing warnings in ProfileCard.tsx:35 and ProfileForm.tsx:98,226 — unchanged)
- **Build**: passes cleanly

## Section 4: Summary of Unfinished Modules Status

All postponed modules (`/unicredits`, `/uniopportunities`, `/unimentor`, `/unicommunity`) intentionally show branded "postponed" messages — they do **not**:
- Redirect to Home
- Render blank/empty content without explanation
- Use fake academic data
- Pretend unfinished functionality is operational

They transparently disclose their status and will be implemented in future phases (2C.2, per user instruction: "Do not proceed to profile creation or onboarding yet").

## Key Fixes Applied (from prior work in this conversation)

1. **ModuleCards.tsx**: Wrapped each `<article>` in `<Link href={module.href}>`, moved `<Card>` inside the `<Link>` — all 11 modules now navigate correctly
2. **DashboardPreview.tsx**: Wrapped 4 quick-link articles in `<Link>` components (announcements→/unihome, timetable→/unitimetable, calendar→/unicalendar, resources→/unistudy-resources), preserved bottom section's existing working `<a>` href links
3. Both edits verified: lint passes (same 3 warnings), build passes (28 routes generated successfully)

## Required SQL for Approval

Migration `0022_grant_select_universities.sql` requires:
```sql
GRANT SELECT ON public.universities TO anon, authenticated;
```
This is needed to fix the `/uniadmin` university selector "Failed to load universities" error. The grant is idempotent and follows the 0021 pattern used for announcements/calendar_events/study_resources. No write privileges are granted — university management stays exclusively in the super_admin FOR ALL policy.
