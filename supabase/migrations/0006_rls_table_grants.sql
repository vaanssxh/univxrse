-- Univxrse Database Schema — Migration 0006
-- RLS Table Grants for Authenticated Role
-- Grants necessary table privileges to authenticated role for RLS policies to work.
-- Run AFTER 0001_initial_schema.sql through 0005_profile_auto_creation.sql.

-- ============================================================================
-- PROFILES Table Access
-- ============================================================================
-- Note: RLS policies exist in 0002_rls_policies.sql but the authenticated role
-- needs base SELECT privilege for RLS to be invoked. Without this, queries fail
-- with "permission denied for table profiles" (SQLSTATE 42501).
--
-- The RLS policies restrict access:
-- - SELECT: "Users can view own profile" using (id = auth.uid())
-- - INSERT: "Users can insert own profile" with check (id = auth.uid())
-- - UPDATE: "Users can update own profile" using/check (id = auth.uid())

-- Grant SELECT to authenticated for RLS to work
GRANT SELECT ON profiles TO authenticated;

-- Grant INSERT for profile creation (via trigger or direct)
GRANT INSERT ON profiles TO authenticated;

-- Grant UPDATE for profile editing
GRANT UPDATE ON profiles TO authenticated;