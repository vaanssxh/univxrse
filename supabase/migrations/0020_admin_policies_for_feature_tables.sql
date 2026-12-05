-- Univxrse Database Schema — Migration 0020
-- Add missing admin SELECT policies and ensure RLS is enabled for all feature tables.
--
-- RUN AFTER migration 0019 (which enables RLS on announcements and study_resources).
-- Idempotent: DROP IF EXISTS / CREATE POLICY; ALTER TABLE ... IF NOT EXISTS.
--
-- THE GAP: The admin dashboard needs to view draft/pending/rejected/archived
-- records for their university, but the current policies have issues:
--
-- 1. announcements: Missing "Admins can view university announcements" policy.
--    The 0007 policies only allow students/members to see published rows.
--    Admin tooling needs to see ALL announcements (draft, archived, withdrawn).
--
-- 2. calendar_events: "Members can view university events" in 0009 uses
--    is_university_member() which requires membership_status='active' AND
--    verification_status='verified'. This blocks admins from seeing draft/cancelled
--    events. Should be an admin-only policy.
--
-- 3. study_resources: Should have "Admins view all resources" from 0017.
--    Verify it exists and has correct RLS enabled.
--
-- THE FIX:
-- 1. Enable RLS on all three tables (idempotent)
-- 2. Add admin SELECT policies that allow super_admin and university_admin
--    to view ALL records (not just published/approved) for their university

BEGIN;

-- ============================================================================
-- 1. ANNOUNCEMENTS — Replace "Members can view" policy with admin-enabled version
-- ============================================================================

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Drop the existing "Members can view university announcements" policy
-- It uses a subquery that requires membership_status='active', blocking admins
-- who haven't been verified as members from seeing draft/archived announcements
DROP POLICY IF EXISTS "Members can view university announcements" ON public.announcements;

-- Create new policy: admins can view ALL announcements for their university
-- Students still see only published announcements (per line 38-41 of 0007)
CREATE POLICY "Admins can view university announcements"
    ON public.announcements
    FOR SELECT
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- ============================================================================
-- 2. CALENDAR EVENTS — Replace "Members can view" policy with admin-enabled version
-- ============================================================================

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

-- Drop the existing "Members can view university events" policy
-- It uses is_university_member() which requires membership_status='active' AND
-- verification_status='verified', blocking admins from seeing drafts/cancelled
DROP POLICY IF EXISTS "Members can view university events" ON public.calendar_events;

-- Create new policy: admins can view ALL events for their university
-- Students still see only published events (per line 41-44 of 0009)
CREATE POLICY "Admins can view university events"
    ON public.calendar_events
    FOR SELECT
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- ============================================================================
-- 3. STUDY RESOURCES — Ensure RLS + Verify admin SELECT policy exists
-- ============================================================================

ALTER TABLE public.study_resources ENABLE ROW LEVEL SECURITY;

-- Drop existing admin policy if it exists (to ensure correct definition)
DROP POLICY IF EXISTS "Admins view all resources" ON public.study_resources;

-- Admin can view all resources (pending, approved, rejected, archived)
-- Students still see only status='approved' via separate policy
CREATE POLICY "Admins view all resources"
    ON public.study_resources
    FOR SELECT
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- ============================================================================
-- VERIFICATION QUERIES (run manually in Supabase SQL Editor)
-- ============================================================================
--
-- For each table, verify the correct policies exist:
--
-- -- Announcements:
-- SELECT policy_name, roles
-- FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'announcements'
-- ORDER BY policy_name;
--
-- -- Calendar events:
-- SELECT policy_name, roles
-- FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'calendar_events'
-- ORDER BY policy_name;
--
-- -- Study resources:
-- SELECT policy_name, roles
-- FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'study_resources'
-- ORDER BY policy_name;
--
-- Verify RLS is enabled on all tables:
-- SELECT relname, relrowsecurity
-- FROM pg_class
-- WHERE relname IN ('announcements', 'study_resources', 'calendar_events')
--   AND relnamespace = 'public'::regnamespace;

COMMIT;