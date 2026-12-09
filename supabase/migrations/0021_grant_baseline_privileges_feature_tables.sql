-- Univxrse Database Schema — Migration 0021
-- ============================================================================
-- MISSING TABLE GRANTS ON FEATURE TABLES (announcements, calendar_events)
-- ============================================================================
--
-- THE BUG:
-- 0007 and 0009 created the feature tables with RLS policies referencing
-- `anon` and `authenticated`, but never issued the baseline table-level
-- GRANTs that Supabase projects normally provision at bootstrap time.
-- Result: every REST/PostgREST query against these tables fails with
-- 42501 "permission denied for table announcements" / "calendar_events"
-- before RLS is even evaluated. Symptom: /api/announcements and
-- /api/calendar-events return 500, and the admin dashboard shows
-- "Failed to list announcements".
--
-- study_resources was already granted SELECT by 0018, but the
-- authenticated role still lacks INSERT/UPDATE/DELETE, and the
-- anon role lacks SELECT (the 0014 "Published resources are viewable"
-- policy is `TO anon, authenticated` and is dead code without the
-- underlying privilege).
--
-- THE FIX:
-- Baseline GRANTs scoped so RLS remains the enforcement layer:
--   - announcements:    SELECT to anon + authenticated (published rows
--                        are public by design — see 0007 policy)
--   - calendar_events:   SELECT to anon + authenticated (same)
--   - study_resources:   SELECT to anon + authenticated (0014 policy
--                        expects anon to be able to see published rows)
--   - all three:         INSERT / UPDATE / DELETE to authenticated only
--
-- Idempotent: GRANT is idempotent in PostgreSQL.
-- No policies are dropped or created here; RLS is unchanged.

BEGIN;

-- ============================================================================
-- 1. announcements
-- ============================================================================
GRANT SELECT ON public.announcements TO anon;
GRANT SELECT ON public.announcements TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.announcements TO authenticated;

-- ============================================================================
-- 2. calendar_events
-- ============================================================================
GRANT SELECT ON public.calendar_events TO anon;
GRANT SELECT ON public.calendar_events TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.calendar_events TO authenticated;

-- ============================================================================
-- 3. study_resources
-- ============================================================================
GRANT SELECT ON public.study_resources TO anon;
GRANT SELECT ON public.study_resources TO authenticated; -- re-grant (0018), idempotent
GRANT INSERT, UPDATE, DELETE ON public.study_resources TO authenticated;

COMMIT;

-- ============================================================================
-- VERIFY
-- ============================================================================
-- SELECT grantee, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE table_schema = 'public'
--   AND table_name IN ('announcements', 'calendar_events', 'study_resources')
-- ORDER BY table_name, grantee, privilege_type;
