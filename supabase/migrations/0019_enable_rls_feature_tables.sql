-- Univxrse Database Schema — Migration 0019
-- Enable RLS on the feature tables that 0007/0008 created but never enabled.
--
-- READ-ONLY AUDIT CORRECTION. NEW migration; does NOT modify 0007–0016.
-- Run AFTER 0018 (order 0007→0016→0017→0018→0019) with the service_role
-- token. Idempotent (ENABLE ROW LEVEL SECURITY is a no-op if already set).
--
-- THE GAP (from inspecting the actual SQL):
--   - 0002 enables RLS on the 8 core tables (universities, profiles,
--     university_memberships, user_roles, programs, semesters, sections,
--     subjects).
--   - 0009 (calendar_events) explicitly runs `ALTER TABLE calendar_events
--     ENABLE ROW LEVEL SECURITY;`.
--   - 0007 (announcements) and 0008 (study_resources) create their tables and
--     RLS policies but do NOT enable RLS on the table.
--
--   In a Supabase project, RLS is NOT auto-enabled for tables created via
--   raw-SQL migrations (the dashboard Table Editor does it, the SQL/migration
--   path does not). So unless RLS was enabled out-of-band, the policies in
--   0007/0008/0012/0014/0016 are INERT on announcements and study_resources:
--   access is governed by base GRANTs alone. If Supabase's default
--   privileges grant anon/authenticated on public tables, that would let a
--   student INSERT/UPDATE/DELETE these rows — the exact exposure the policy
--   set is meant to prevent.
--
--   Enabling RLS makes the (already-audited) policy set actually apply. The
--   admin write path still works after 0017/0018 because:
--     - super_admin INSERT/UPDATE/DELETE  → 0012 "Super admins …" policies
--     - scoped university_admin write     → 0017 "… own-university …" policies
--     - admin SELECT                       → 0017 "Admins view all resources"
--     - student SELECT                     → 0012 "Students view approved …"
--
-- VERIFY BEFORE + AFTER (live, service_role / SQL editor):
--   SELECT c.relname, c.relrowsecurity
--   FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
--   WHERE n.nspname='public' AND c.relname IN
--     ('announcements','study_resources','calendar_events');
--   Expect all three = true after 0019.

BEGIN;

ALTER TABLE public.announcements   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_resources  ENABLE ROW LEVEL SECURITY;
-- calendar_events already enabled in 0009; no-op safety line:
ALTER TABLE public.calendar_events  ENABLE ROW LEVEL SECURITY;

COMMIT;
