-- Univxrse Database Schema — Migration 0010
-- Remove moderator role from database and code
-- Run AFTER 0004_security_function_hardening.sql and 0008_study_resources.sql

-- ============================================================================
-- 1. DROP DEPENDENT POLICIES THAT USE has_role (to safely drop/recreate function)
-- ============================================================================

BEGIN;

-- Drop any policies that reference the has_role function with 'moderator'
-- (There shouldn't be any since moderator was never used in policies, but being safe)

-- ============================================================================
-- 2. RECREATE has_role WITHOUT moderator IN APPROVED SET
-- ============================================================================

DROP FUNCTION IF EXISTS public.has_role(text, uuid);

CREATE OR REPLACE FUNCTION public.has_role(p_role text, p_university_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Validate role against approved set — moderator REMOVED
    IF p_role NOT IN ('student', 'university_admin', 'super_admin') THEN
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
IS 'SECURITY DEFINER: Returns true if current user has the specified role. Role validated against approved set (student, university_admin, super_admin). No caller-supplied user_id — uses auth.uid() internally.';

-- ============================================================================
-- 3. REVOKE/GRANT EXECUTE (maintain existing grants)
-- ============================================================================
REVOKE EXECUTE ON FUNCTION public.has_role(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(text, uuid) TO authenticated;

-- ============================================================================
-- 4. REMOVE ANY EXISTING MODERATOR ROLES FROM user_roles TABLE
-- ============================================================================
DELETE FROM public.user_roles WHERE role = 'moderator';

COMMIT;

-- ============================================================================
-- VERIFICATION QUERIES (run manually in Supabase SQL Editor)
-- ============================================================================
-- SELECT proname, pg_get_function_identity_arguments(oid) AS args, prosrc
-- FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace
--   AND proname = 'has_role';
--
-- SELECT * FROM public.user_roles WHERE role = 'moderator'; -- Should return 0 rows