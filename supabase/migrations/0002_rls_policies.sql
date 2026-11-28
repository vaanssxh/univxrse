-- Univxrse Database Schema — Migration 0002
-- Row Level Security Policies
-- Security model: Least privilege, university isolation, membership verification required

-- ============================================================================
-- SECURITY HELPER FUNCTIONS
-- ============================================================================

-- Check if user is a member of a university (verified/active)
-- SECURITY DEFINER allows this to be called in RLS policies without exposing user_id
CREATE OR REPLACE FUNCTION public.is_university_member(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.university_memberships
        WHERE user_id = p_user_id
        AND university_id = p_university_id
        AND membership_status = 'active'
        AND verification_status = 'verified'
    );
$$;

-- Check if user has a specific role at a university (or global)
-- Validates role against approved set to prevent probing
CREATE OR REPLACE FUNCTION public.has_role(p_role text, p_university_id uuid DEFAULT NULL, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Validate role against approved set
    IF p_role NOT IN ('student', 'moderator', 'university_admin', 'super_admin') THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = p_user_id
        AND role = p_role
        AND (university_id = p_university_id OR (p_university_id IS NULL AND university_id IS NULL))
    );
END;
$$;

-- Check if user is super_admin (global role)
CREATE OR REPLACE FUNCTION public.is_super_admin(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = p_user_id
        AND role = 'super_admin'
        AND university_id IS NULL
    );
$$;

-- Check if user is university_admin for a specific university
CREATE OR REPLACE FUNCTION public.is_university_admin(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = p_user_id
        AND university_id = p_university_id
        AND role = 'university_admin'
    );
$$;

-- Check if user is moderator for a specific university
CREATE OR REPLACE FUNCTION public.is_moderator(p_university_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = p_user_id
        AND university_id = p_university_id
        AND role = 'moderator'
    );
$$;

-- REVOKE direct EXECUTE from authenticated (RLS policies work via SECURITY DEFINER without grants)
-- Functions are invoked by RLS policies running as table owner (postgres), not by authenticated users directly
-- GRANT EXECUTE ON FUNCTION public.is_university_member(uuid, uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.has_role(text, uuid, uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.is_super_admin(uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.is_university_admin(uuid, uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.is_moderator(uuid, uuid) TO authenticated;

-- ============================================================================
-- UNIVERSITIES RLS
-- ============================================================================
ALTER TABLE universities ENABLE ROW LEVEL SECURITY;

-- Public: read active universities (for discovery)
CREATE POLICY "Public can view active universities"
    ON universities FOR SELECT
    TO anon, authenticated
    USING (is_active = true);

-- Authenticated: read all universities (needed for membership checks)
CREATE POLICY "Authenticated can view all universities"
    ON universities FOR SELECT
    TO authenticated
    USING (true);

-- Only super_admin can insert/update/delete universities
CREATE POLICY "Super admin can manage universities"
    ON universities FOR ALL
    TO authenticated
    USING (is_super_admin())
    WITH CHECK (is_super_admin());

-- ============================================================================
-- PROFILES RLS
-- ============================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY "Users can view own profile"
    ON profiles FOR SELECT
    TO authenticated
    USING (id = auth.uid());

-- Users can update their own profile (restricted fields via application logic)
CREATE POLICY "Users can update own profile"
    ON profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- Users can insert their own profile (triggered by auth signup)
CREATE POLICY "Users can insert own profile"
    ON profiles FOR INSERT
    TO authenticated
    WITH CHECK (id = auth.uid());

-- No DELETE policy for profiles (handled by CASCADE from auth.users)

-- ============================================================================
-- UNIVERSITY MEMBERSHIPS RLS
-- ============================================================================
ALTER TABLE university_memberships ENABLE ROW LEVEL SECURITY;

-- Users can view their own memberships
CREATE POLICY "Users can view own memberships"
    ON university_memberships FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- University admins can view all memberships for their university
CREATE POLICY "University admins can view university memberships"
    ON university_memberships FOR SELECT
    TO authenticated
    USING (
        public.is_university_admin(university_id)
    );

-- Super admins can view all memberships
CREATE POLICY "Super admins can view all memberships"
    ON university_memberships FOR SELECT
    TO authenticated
    USING (public.is_super_admin());

-- Users can request membership (insert pending) for active universities only
CREATE POLICY "Users can request university membership"
    ON university_memberships FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND membership_status = 'pending'
        AND verification_status = 'unverified'
        AND university_id IN (SELECT id FROM public.universities WHERE is_active = true)
    );

-- University admins can update membership status (verification, activation)
CREATE POLICY "University admins can manage memberships"
    ON university_memberships FOR UPDATE
    TO authenticated
    USING (
        public.is_university_admin(university_id)
    )
    WITH CHECK (
        public.is_university_admin(university_id)
    );

-- Super admins can manage all memberships
CREATE POLICY "Super admins can manage all memberships"
    ON university_memberships FOR ALL
    TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- No DELETE for memberships (use status changes instead)

-- ============================================================================
-- USER ROLES RLS
-- ============================================================================
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Users can view their own roles
CREATE POLICY "Users can view own roles"
    ON user_roles FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- University admins can view roles for their university (not global super_admin roles)
CREATE POLICY "University admins can view university roles"
    ON user_roles FOR SELECT
    TO authenticated
    USING (
        university_id IN (
            SELECT university_id FROM public.user_roles
            WHERE user_id = auth.uid()
            AND role = 'university_admin'
        )
        OR public.is_super_admin()  -- Only super_admin sees global roles
    );

-- Super admins can view all roles
CREATE POLICY "Super admins can view all roles"
    ON user_roles FOR SELECT
    TO authenticated
    USING (is_super_admin());

-- Only super_admins can INSERT roles (prevents self-assignment)
CREATE POLICY "Super admins can assign roles"
    ON user_roles FOR INSERT
    TO authenticated
    WITH CHECK (is_super_admin());

-- Only super_admins can UPDATE roles
CREATE POLICY "Super admins can update roles"
    ON user_roles FOR UPDATE
    TO authenticated
    USING (is_super_admin())
    WITH CHECK (is_super_admin());

-- Only super_admins can DELETE roles
CREATE POLICY "Super admins can delete roles"
    ON user_roles FOR DELETE
    TO authenticated
    USING (is_super_admin());

-- ============================================================================
-- PROGRAMS RLS
-- ============================================================================
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;

-- Public: read active programs for active universities
CREATE POLICY "Public can view active programs"
    ON programs FOR SELECT
    TO anon, authenticated
    USING (
        is_active = true
        AND university_id IN (SELECT id FROM universities WHERE is_active = true)
    );

-- Authenticated members can view programs for their universities
CREATE POLICY "Members can view university programs"
    ON programs FOR SELECT
    TO authenticated
    USING (
        is_university_member(university_id)
        OR is_super_admin()
    );

-- University admins can manage programs for their university
CREATE POLICY "University admins can manage programs"
    ON programs FOR ALL
    TO authenticated
    USING (
        is_university_admin(university_id)
        OR is_super_admin()
    )
    WITH CHECK (
        is_university_admin(university_id)
        OR is_super_admin()
    );

-- ============================================================================
-- SEMESTERS RLS
-- ============================================================================
ALTER TABLE semesters ENABLE ROW LEVEL SECURITY;

-- Public: read semesters for active programs
CREATE POLICY "Public can view semesters"
    ON semesters FOR SELECT
    TO anon, authenticated
    USING (
        program_id IN (SELECT id FROM programs WHERE is_active = true)
    );

-- Authenticated members can view semesters for their universities
CREATE POLICY "Members can view university semesters"
    ON semesters FOR SELECT
    TO authenticated
    USING (
        is_university_member(university_id)
        OR is_super_admin()
    );

-- University admins can manage semesters
CREATE POLICY "University admins can manage semesters"
    ON semesters FOR ALL
    TO authenticated
    USING (
        is_university_admin(university_id)
        OR is_super_admin()
    )
    WITH CHECK (
        is_university_admin(university_id)
        OR is_super_admin()
    );

-- ============================================================================
-- SECTIONS RLS
-- ============================================================================
ALTER TABLE sections ENABLE ROW LEVEL SECURITY;

-- Members can view sections for their university
CREATE POLICY "Members can view university sections"
    ON sections FOR SELECT
    TO authenticated
    USING (
        is_university_member(university_id)
        OR is_super_admin()
    );

-- University admins can manage sections
CREATE POLICY "University admins can manage sections"
    ON sections FOR ALL
    TO authenticated
    USING (
        is_university_admin(university_id)
        OR is_super_admin()
    )
    WITH CHECK (
        is_university_admin(university_id)
        OR is_super_admin()
    );

-- ============================================================================
-- SUBJECTS RLS
-- ============================================================================
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;

-- Public: read active subjects for active programs
CREATE POLICY "Public can view active subjects"
    ON subjects FOR SELECT
    TO anon, authenticated
    USING (
        is_active = true
        AND program_id IN (SELECT id FROM programs WHERE is_active = true)
    );

-- Members can view subjects for their university
CREATE POLICY "Members can view university subjects"
    ON subjects FOR SELECT
    TO authenticated
    USING (
        is_university_member(university_id)
        OR is_super_admin()
    );

-- University admins can manage subjects
CREATE POLICY "University admins can manage subjects"
    ON subjects FOR ALL
    TO authenticated
    USING (
        is_university_admin(university_id)
        OR is_super_admin()
    )
    WITH CHECK (
        is_university_admin(university_id)
        OR is_super_admin()
    );