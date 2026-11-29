-- Univxrse Database Schema — Migration 0007
-- Announcements feature for MVP

-- ============================================================================
-- ANNOUNCEMENTS
-- ============================================================================
CREATE TABLE announcements (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    university_id uuid REFERENCES universities(id) ON DELETE CASCADE,
    program_id uuid REFERENCES programs(id) ON DELETE SET NULL,
    semester_id uuid REFERENCES semesters(id) ON DELETE SET NULL,
    section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
    title text NOT NULL,
    content text,
    priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'students', 'faculty', 'staff', 'university_admin')),
    status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived', 'withdrawn')),
    source text,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    archived_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indices for query performance and targeting
CREATE INDEX idx_announcements_university ON announcements(university_id);
CREATE INDEX idx_announcements_program ON announcements(program_id);
CREATE INDEX idx_announcements_semester ON announcements(semester_id);
CREATE INDEX idx_announcements_section ON announcements(section_id);
CREATE INDEX idx_announcements_status ON announcements(status);
CREATE INDEX idx_announcements_priority ON announcements(priority);
CREATE INDEX idx_announcements_audience ON announcements(audience);
CREATE INDEX idx_announcements_created_by ON announcements(created_by);

-- Published announcements are viewable by everyone (anon + auth)
-- Restricted announcements require university membership
CREATE POLICY "Published announcements are viewable"
    ON announcements FOR SELECT
    TO anon, authenticated
    USING (status = 'published');

-- Users can view announcements for their university if they are members
CREATE POLICY "Members can view university announcements"
    ON announcements FOR SELECT
    TO authenticated
    USING (
        university_id IN (
            SELECT university_id FROM public.university_memberships
            WHERE user_id = auth.uid() AND membership_status = 'active'
        )
        OR status = 'published'
    );

-- Only super_admins and university_admins can create announcements
CREATE POLICY "Admins can create announcements"
    ON announcements FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- Only super_admins and university_admins can update announcements
CREATE POLICY "Admins can update announcements"
    ON announcements FOR UPDATE
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- Only super_admins can delete/withdraw announcements
CREATE POLICY "Super admins can manage announcements"
    ON announcements FOR DELETE
    TO authenticated
    USING (public.is_super_admin());

-- Trigger for updated_at
CREATE TRIGGER update_announcements_updated_at
    BEFORE UPDATE ON announcements
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
