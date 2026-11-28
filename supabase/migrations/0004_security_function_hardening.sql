-- Univxrse Database Schema — Migration 0004
-- Security Function Hardening (Corrected)
-- Removes caller-controllable p_user_id parameters from SECURITY DEFINER functions,
-- revokes PUBLIC execute, grants authenticated execute, and updates dependent policies.
-- Run AFTER 0001_initial_schema.sql, 0002_rls_policies.sql, 0003_seed_data.sql.

-- ============================================================================
-- SECURITY RATIONALE
-- ============================================================================
-- The original SECURITY DEFINER helper functions (is_university_member, has_role,
-- is_super_admin, is_university_admin, is_moderator) accepted an optional
-- p_user_id parameter defaulting to auth.uid(). This allowed any authenticated
-- caller to specify another user's UUID and probe membership/role information,
-- creating an information disclosure vulnerability.
--
-- This migration:
--   1. Identifies and drops all RLS policies depending on the old signatures
--   2. Drops the original vulnerable function signatures explicitly (no CASCADE)
--   3. Creates hardened functions with new signatures (no p_user_id)
--   4. Revokes EXECUTE from PUBLIC on all retained functions
--   5. Grants EXECUTE to authenticated only where RLS policies require it
--   6. Recreates all affected RLS policies using new signatures
--   7. Hardens with SET search_path = '' and fully-qualified table refs
--
-- No table schemas, seed data, or unrelated policies are altered.
-- All 29 existing RLS policies are preserved with identical authorization semantics.

-- ============================================================================
-- 1. DROP ALL DEPENDENT RLS POLICIES (must drop before dropping functions)
-- ============================================================================

BEGIN;

-- UNIVERSITIES policies
DROP POLICY IF EXISTS "Super admin can manage universities" ON public.universities;

-- UNIVERSITY MEMBERSHIPS policies
DROP POLICY IF EXISTS "University admins can view university memberships" ON public.university_memberships;
DROP POLICY IF EXISTS "Super admins can view all memberships" ON public.university_memberships;
DROP POLICY IF EXISTS "University admins can manage memberships" ON public.university_memberships;
DROP POLICY IF EXISTS "Super admins can manage all memberships" ON public.university_memberships;

-- USER ROLES policies
DROP POLICY IF EXISTS "University admins can view university roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins can assign roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins can delete roles" ON public.user_roles;

-- PROGRAMS policies
DROP POLICY IF EXISTS "Members can view university programs" ON public.programs;
DROP POLICY IF EXISTS "University admins can manage programs" ON public.programs;

-- SEMESTERS policies
DROP POLICY IF EXISTS "Members can view university semesters" ON public.semesters;
DROP POLICY IF EXISTS "University admins can manage semesters" ON public.semesters;

-- SECTIONS policies
DROP POLICY IF EXISTS "Members can view university sections" ON public.sections;
DROP POLICY IF EXISTS "University admins can manage sections" ON public.sections;

-- SUBJECTS policies
DROP POLICY IF EXISTS "Members can view university subjects" ON public.subjects;
DROP POLICY IF EXISTS "University admins can manage subjects" ON public.subjects;

-- ============================================================================
-- 2. DROP ORIGINAL VULNERABLE FUNCTION SIGNATURES EXPLICITLY (no CASCADE)
-- ============================================================================

DROP FUNCTION IF EXISTS public.is_university_member(uuid, uuid);
DROP FUNCTION IF EXISTS public.has_role(text, uuid, uuid);
DROP FUNCTION IF EXISTS public.is_super_admin(uuid);
DROP FUNCTION IF EXISTS public.is_university_admin(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_moderator(uuid, uuid);

-- ============================================================================
-- 3. CREATE HARDENED FUNCTIONS WITH NEW SIGNATURES (NO p_user_id)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- is_university_member(p_university_id)
-- Checks if the CURRENT USER (auth.uid()) has an active, verified membership
-- in the given university.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_university_member(p_university_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.university_memberships
        WHERE user_id = auth.uid()
        AND university_id = p_university_id
        AND membership_status = 'active'
        AND verification_status = 'verified'
    );
$$;

COMMENT ON FUNCTION public.is_university_member(uuid)
IS 'SECURITY DEFINER: Returns true if current user has active+verified membership in the given university. No caller-supplied user_id — uses auth.uid() internally.';


-- ----------------------------------------------------------------------------
-- has_role(p_role, p_university_id)
-- Checks if the CURRENT USER (auth.uid()) has the specified role at the given
-- university (or globally if p_university_id IS NULL).
-- Validates p_role against approved set to prevent probing.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_role(p_role text, p_university_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Validate role against approved set — prevents role enumeration/probing
    IF p_role NOT IN ('student', 'moderator', 'university_admin', 'super_admin') THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid()
        AND role = p_role
        AND (university_id = p_university_id OR (p_university_id IS NULL AND university_id IS NULL))
    );
END;
$$;

COMMENT ON FUNCTION public.has_role(text, uuid)
IS 'SECURITY DEFINER: Returns true if current user has the specified role. Role validated against approved set. No caller-supplied user_id — uses auth.uid() internally.';


-- ----------------------------------------------------------------------------
-- is_super_admin()
-- Checks if the CURRENT USER (auth.uid()) holds the global super_admin role
-- (university_id IS NULL).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid()
        AND role = 'super_admin'
        AND university_id IS NULL
    );
$$;

COMMENT ON FUNCTION public.is_super_admin()
IS 'SECURITY DEFINER: Returns true if current user is a global super_admin. No parameters — uses auth.uid() internally.';


-- ----------------------------------------------------------------------------
-- is_university_admin(p_university_id)
-- Checks if the CURRENT USER (auth.uid()) holds university_admin role at the
-- specified university.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_university_admin(p_university_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = auth.uid()
        AND university_id = p_university_id
        AND role = 'university_admin'
    );
$$;

COMMENT ON FUNCTION public.is_university_admin(uuid)
IS 'SECURITY DEFINER: Returns true if current user is university_admin for the given university. No caller-supplied user_id — uses auth.uid() internally.';


-- ============================================================================
-- 4. REVOKE PUBLIC EXECUTE + GRANT AUTHENTICATED EXECUTE
-- ============================================================================
-- SECURITY DEFINER functions default to EXECUTE for PUBLIC (anon, authenticated,
-- service_role). RLS policies invoke them as the table owner (postgres), so
-- direct caller execution is NOT required for policy evaluation.
-- We explicitly REVOKE from PUBLIC and GRANT only to authenticated where needed.

REVOKE EXECUTE ON FUNCTION public.is_university_member(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_university_admin(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_university_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_university_admin(uuid) TO authenticated;

-- Note: anon is NOT granted EXECUTE. No RLS policy targeting anon uses these
-- functions (anon policies only use simple column checks like is_active = true).
-- service_role bypasses RLS entirely and does not need function grants.


-- ============================================================================
-- 5. RECREATE ALL DEPENDENT RLS POLICIES WITH NEW SIGNATURES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- UNIVERSITIES
-- ----------------------------------------------------------------------------

-- Super admin can manage universities (unchanged semantics)
CREATE POLICY "Super admin can manage universities"
    ON public.universities FOR ALL
    TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());


-- ----------------------------------------------------------------------------
-- UNIVERSITY MEMBERSHIPS
-- ----------------------------------------------------------------------------

-- University admins can view university memberships
CREATE POLICY "University admins can view university memberships"
    ON public.university_memberships FOR SELECT
    TO authenticated
    USING (
        public.is_university_admin(university_id)
    );

-- Super admins can view all memberships
CREATE POLICY "Super admins can view all memberships"
    ON public.university_memberships FOR SELECT
    TO authenticated
    USING (public.is_super_admin());

-- University admins can manage memberships (verification, activation)
CREATE POLICY "University admins can manage memberships"
    ON public.university_memberships FOR UPDATE
    TO authenticated
    USING (
        public.is_university_admin(university_id)
    )
    WITH CHECK (
        public.is_university_admin(university_id)
    );

-- Super admins can manage all memberships
CREATE POLICY "Super admins can manage all memberships"
    ON public.university_memberships FOR ALL
    TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());


-- ----------------------------------------------------------------------------
-- USER ROLES
-- ----------------------------------------------------------------------------

-- University admins can view university roles (updated to use helper)
CREATE POLICY "University admins can view university roles"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    );

-- Super admins can view all roles
CREATE POLICY "Super admins can view all roles"
    ON public.user_roles FOR SELECT
    TO authenticated
    USING (public.is_super_admin());

-- Only super_admins can INSERT roles (prevents self-assignment)
CREATE POLICY "Super admins can assign roles"
    ON public.user_roles FOR INSERT
    TO authenticated
    WITH CHECK (public.is_super_admin());

-- Only super_admins can UPDATE roles
CREATE POLICY "Super admins can update roles"
    ON public.user_roles FOR UPDATE
    TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Only super_admins can DELETE roles
CREATE POLICY "Super admins can delete roles"
    ON public.user_roles FOR DELETE
    TO authenticated
    USING (public.is_super_admin());


-- ----------------------------------------------------------------------------
-- PROGRAMS
-- ----------------------------------------------------------------------------

-- Members can view university programs
CREATE POLICY "Members can view university programs"
    ON public.programs FOR SELECT
    TO authenticated
    USING (
        public.is_university_member(university_id)
        OR public.is_super_admin()
    );

-- University admins can manage programs for their university
CREATE POLICY "University admins can manage programs"
    ON public.programs FOR ALL
    TO authenticated
    USING (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    )
    WITH CHECK (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    );


-- ----------------------------------------------------------------------------
-- SEMESTERS
-- ----------------------------------------------------------------------------

-- Members can view university semesters
CREATE POLICY "Members can view university semesters"
    ON public.semesters FOR SELECT
    TO authenticated
    USING (
        public.is_university_member(university_id)
        OR public.is_super_admin()
    );

-- University admins can manage semesters
CREATE POLICY "University admins can manage semesters"
    ON public.semesters FOR ALL
    TO authenticated
    USING (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    )
    WITH CHECK (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    );


-- ----------------------------------------------------------------------------
-- SECTIONS
-- ----------------------------------------------------------------------------

-- Members can view university sections
CREATE POLICY "Members can view university sections"
    ON public.sections FOR SELECT
    TO authenticated
    USING (
        public.is_university_member(university_id)
        OR public.is_super_admin()
    );

-- University admins can manage sections
CREATE POLICY "University admins can manage sections"
    ON public.sections FOR ALL
    TO authenticated
    USING (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    )
    WITH CHECK (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    );


-- ----------------------------------------------------------------------------
-- SUBJECTS
-- ----------------------------------------------------------------------------

-- Members can view university subjects
CREATE POLICY "Members can view university subjects"
    ON public.subjects FOR SELECT
    TO authenticated
    USING (
        public.is_university_member(university_id)
        OR public.is_super_admin()
    );

-- University admins can manage subjects
CREATE POLICY "University admins can manage subjects"
    ON public.subjects FOR ALL
    TO authenticated
    USING (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    )
    WITH CHECK (
        public.is_university_admin(university_id)
        OR public.is_super_admin()
    );

COMMIT;

-- ============================================================================
-- 6. VERIFICATION QUERIES (for manual confirmation after migration)
-- ============================================================================
-- These are commented out — run manually in Supabase SQL Editor to verify.
-- They are NOT executed as part of the migration.

-- -- Verify function signatures (should show new signatures, no p_user_id)
-- SELECT proname, pg_get_function_identity_arguments(oid) AS args
-- FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace
--   AND proname IN ('is_university_member', 'has_role', 'is_super_admin', 'is_university_admin', 'is_moderator')
-- ORDER BY proname;

-- -- Verify NO old overloads remain
-- SELECT proname, pg_get_function_identity_arguments(oid) AS args
-- FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace
--   AND proname IN ('is_university_member', 'has_role', 'is_super_admin', 'is_university_admin', 'is_moderator')
--   AND pg_get_function_identity_arguments(oid) LIKE '%,%';

-- -- Verify EXECUTE grants
-- SELECT proname, grantee, privilege_type
-- FROM information_schema.routine_privileges
-- WHERE routine_schema = 'public'
--   AND routine_name IN ('is_university_member', 'has_role', 'is_super_admin', 'is_university_admin')
-- ORDER BY proname, grantee;

-- -- Verify is_moderator is gone
-- SELECT * FROM pg_proc WHERE proname = 'is_moderator' AND pronamespace = 'public'::regnamespace;

-- -- Verify all 29 policies exist
-- SELECT polname, polrelid::regclass AS table_name
-- FROM pg_policy
-- WHERE polnamespace = 'public'::regnamespace
-- ORDER BY polrelid::regclass::text, polname;

-- -- Verify user_roles policy uses helper
-- SELECT polname, polcmd, polqual
-- FROM pg_policy
-- WHERE polrelid = 'public.user_roles'::regclass
--   AND polname = 'University admins can view university roles';

-- -- Test function calls as authenticated user (should work)
-- -- SELECT public.is_university_member('<some-university-uuid>');
-- -- SELECT public.has_role('student', '<some-university-uuid>');
-- -- SELECT public.is_super_admin();
-- -- SELECT public.is_university_admin('<some-university-uuid>');

-- -- Test that caller cannot specify another user (should error: function does not exist)
-- -- SELECT public.is_university_member('<univ-uuid>', '<other-user-uuid>');
-- -- SELECT public.has_role('super_admin', NULL, '<other-user-uuid>');
-- -- SELECT public.is_super_admin('<other-user-uuid>');
-- -- SELECT public.is_university_admin('<univ-uuid>', '<other-user-uuid>');

-- -- Test that anon cannot execute (should error: permission denied)
-- -- SET ROLE anon;
-- -- SELECT public.is_super_admin();
-- -- RESET ROLE;