-- Univxrse Database Schema — Migration 0014
-- Study Resources / PDF Library table (fixes PGRST205: missing study_resources table)
-- Run in Supabase SQL Editor with service_role token.
-- Safe to re-run: uses IF NOT EXISTS / DROP POLICY IF EXISTS guards.

-- ============================================================================
-- STUDY RESOURCES
-- ============================================================================

CREATE TABLE IF NOT EXISTS study_resources (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
    program_id uuid REFERENCES programs(id) ON DELETE SET NULL,
    semester_id uuid REFERENCES semesters(id) ON DELETE SET NULL,
    section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
    title text NOT NULL,
    description text,
    file_path text NOT NULL,
    file_type text NOT NULL DEFAULT 'pdf' CHECK (file_type IN ('pdf', 'doc', 'ppt', 'image', 'other')),
    subject_code text,
    priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'archived')),
    audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'students', 'faculty', 'staff', 'university_admin')),
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    approved_at timestamptz,
    rejected_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indices (idempotent)
CREATE INDEX IF NOT EXISTS idx_study_resources_university ON study_resources(university_id);
CREATE INDEX IF NOT EXISTS idx_study_resources_program ON study_resources(program_id);
CREATE INDEX IF NOT EXISTS idx_study_resources_semester ON study_resources(semester_id);
CREATE INDEX IF NOT EXISTS idx_study_resources_section ON study_resources(section_id);
CREATE INDEX IF NOT EXISTS idx_study_resources_subject ON study_resources(subject_code);
CREATE INDEX IF NOT EXISTS idx_study_resources_status ON study_resources(status);
CREATE INDEX IF NOT EXISTS idx_study_resources_priority ON study_resources(priority);
CREATE INDEX IF NOT EXISTS idx_study_resources_audience ON study_resources(audience);
CREATE INDEX IF NOT EXISTS idx_study_resources_created_by ON study_resources(created_by);
CREATE INDEX IF NOT EXISTS idx_study_resources_univ_prog_sem ON study_resources(university_id, program_id, semester_id);

-- RLS policies (drop + recreate to be idempotent)
DROP POLICY IF EXISTS "Published resources are viewable" ON study_resources;
CREATE POLICY "Published resources are viewable"
    ON study_resources FOR SELECT
    TO anon, authenticated
    USING (
        status IN ('approved', 'published')
        OR (status = 'pending' AND audience = 'all')
    );

DROP POLICY IF EXISTS "Members can view university resources" ON study_resources;
CREATE POLICY "Members can view university resources"
    ON study_resources FOR SELECT
    TO authenticated
    USING (
        is_university_member(university_id)
        OR status IN ('approved', 'published')
    );

DROP POLICY IF EXISTS "Admins can create resources" ON study_resources;
CREATE POLICY "Admins can create resources"
    ON study_resources FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

DROP POLICY IF EXISTS "Admins can update resources" ON study_resources;
CREATE POLICY "Admins can update resources"
    ON study_resources FOR UPDATE
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    )
    WITH CHECK (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

DROP POLICY IF EXISTS "Super admins can manage resources" ON study_resources;
CREATE POLICY "Super admins can manage resources"
    ON study_resources FOR DELETE
    TO authenticated
    USING (public.is_super_admin());

-- Trigger for updated_at (idempotent: DROP TRIGGER IF EXISTS then CREATE)
DROP TRIGGER IF EXISTS update_study_resources_updated_at ON study_resources;
CREATE TRIGGER update_study_resources_updated_at
    BEFORE UPDATE ON study_resources
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();