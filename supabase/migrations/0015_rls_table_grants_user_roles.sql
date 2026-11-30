-- Univxrse Database Schema — Migration 0015
-- RLS table privilege grant for user_roles
-- Fixes 42501 "Permission denied for table user_roles" error:
-- RLS policies cannot be enforced without base SELECT privilege
-- on the table for the authenticated role.
-- Run in Supabase SQL Editor with service_role token.
-- Safe to re-run: GRANT is idempotent.

-- ============================================================================
-- GRANT BASE PRIVILEGES ON user_roles FOR RLS TO FUNCTION
-- ============================================================================

-- RLS policies on user_roles (defined in migration 0002) reference SECURITY
-- DEFINER helpers like public.has_role(), but RLS itself requires the base
-- table SELECT privilege on the table for the invoking role. Without this
-- grant, queries against user_roles fail with 42501 before RLS is even
-- evaluated.
--
-- NOTE: Migration 0006_rls_table_grants.sql grants SELECT/INSERT/UPDATE on
-- profiles TO authenticated. This migration does the same for user_roles,
-- which was missed in 0006. The pattern is consistent: for any table with
-- RLS policies that use SECURITY DEFINER functions, the base GRANT SELECT
-- must exist on the table for the authenticated role.
GRANT SELECT ON public.user_roles TO authenticated;