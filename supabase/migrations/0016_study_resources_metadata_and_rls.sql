-- Univxrse Database Schema — Migration 0016
-- Exam-timetable metadata + RLS tightening for the af46 admin/student workflows.
--
-- Run in Supabase SQL Editor with the service_role token, AFTER migrations
-- 0001…0015 have been applied. Safe to re-run: idempotent guards used.
--
-- Changes:
--   1. study_resources: add exam-timetable metadata columns
--      (academic_year, exam_session, source).
--   2. study_resources: drop the broad 0014 SELECT policies so students can
--      only see approved resources (the scoped 0012 policies remain the
--      single source of truth).
--   3. calendar_events: replace the "Members can view university events"
--      policy (which leaked drafts to every university member) with an
--      admin-only view policy. Students see published events only.
--   4. announcements: add an admin view policy so admin tooling can list
--      drafts/archived/withdrawn announcements (RLS applies to the API
--      routes, which run with the anon key + session cookies).

BEGIN;

-- ============================================================================
-- 1. STUDY RESOURCES — exam-timetable metadata columns
-- ============================================================================

ALTER TABLE public.study_resources
    ADD COLUMN IF NOT EXISTS academic_year text;

ALTER TABLE public.study_resources
    ADD COLUMN IF NOT EXISTS exam_session text;

ALTER TABLE public.study_resources
    ADD COLUMN IF NOT EXISTS source text;

-- Browsing index for exam-timetable lists (idempotent; 0011 created the
-- plain category index, this one covers the university + year query path).
CREATE INDEX IF NOT EXISTS idx_study_resources_univ_category_year
    ON public.study_resources(university_id, category, academic_year);

COMMENT ON COLUMN public.study_resources.academic_year IS 'Academic year the resource applies to (e.g. 2026-2027)';
COMMENT ON COLUMN public.study_resources.exam_session IS 'Exam session label (e.g. Mid-Semester, Final)';
COMMENT ON COLUMN public.study_resources.source IS 'Where the document came from (e.g. Exam Cell, Dept. Office)';

-- ============================================================================
-- 2. STUDY RESOURCES — drop broad 0014 SELECT policies
-- ============================================================================
-- 0014 created two wide SELECT policies ("Published resources are viewable"
-- letting anon see pending+all-audience rows, and "Members can view
-- university resources"). The scoped 0012 policies
-- ("Students view approved resources" / "Admins view all resources")
-- already cover the intended access; drop the wide ones so nothing leaks.

DROP POLICY IF EXISTS "Published resources are viewable" ON public.study_resources;
DROP POLICY IF EXISTS "Members can view university resources" ON public.study_resources;

-- ============================================================================
-- 3. CALENDAR EVENTS — admin-only view policy
-- ============================================================================
-- The 0009 "Members can view university events" policy exposed
-- draft/cancelled events to every university member (students included).
-- Replace it: admins see all rows for their university, students see only
-- published events (covered by the anon+authenticated "Published events
-- are viewable" policy, which stays).

DROP POLICY IF EXISTS "Members can view university events" ON public.calendar_events;

DROP POLICY IF EXISTS "Admins can view university events" ON public.calendar_events;

CREATE POLICY "Admins can view university events"
    ON public.calendar_events
    FOR SELECT
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- ============================================================================
-- 4. ANNOUNCEMENTS — admin view policy
-- ============================================================================
-- 0007 lets students see published rows, but admin tooling (the /uniadmin
-- dashboard's list endpoint, which runs under RLS) needs to see
-- draft/archived/withdrawn rows for their university. Add the admin view.
-- INSERT/UPDATE/DELETE admin policies already exist from 0007.

DROP POLICY IF EXISTS "Admins can view university announcements" ON public.announcements;

CREATE POLICY "Admins can view university announcements"
    ON public.announcements
    FOR SELECT
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

COMMIT;

-- ============================================================================
-- VERIFICATION QUERIES (run manually in Supabase SQL Editor)
-- ============================================================================
-- SELECT policy_name, permissive, roles, qual
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename IN ('study_resources', 'calendar_events', 'announcements')
-- ORDER BY tablename, policy_name;
--
-- SELECT column_name, data_type
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'study_resources'
--   AND column_name IN ('academic_year', 'exam_session', 'source');
