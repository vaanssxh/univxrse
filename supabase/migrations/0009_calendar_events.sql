-- Univxrse Database Schema — Migration 0009
-- Academic Calendar Events for MVP
-- Supports university/program/semester/section targeting, publication status, RLS

-- ============================================================================
-- CALENDAR EVENTS
-- ============================================================================
CREATE TABLE calendar_events (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
    program_id uuid REFERENCES programs(id) ON DELETE SET NULL,
    semester_id uuid REFERENCES semesters(id) ON DELETE SET NULL,
    section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
    title text NOT NULL,
    description text,
    event_type text NOT NULL DEFAULT 'academic' CHECK (event_type IN ('academic', 'exam', 'holiday', 'event', 'deadline', 'other')),
    start_date timestamptz NOT NULL,
    end_date timestamptz,
    all_day boolean NOT NULL DEFAULT false,
    location text,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indices for query performance and targeting
CREATE INDEX idx_calendar_events_university ON calendar_events(university_id);
CREATE INDEX idx_calendar_events_program ON calendar_events(program_id);
CREATE INDEX idx_calendar_events_semester ON calendar_events(semester_id);
CREATE INDEX idx_calendar_events_section ON calendar_events(section_id);
CREATE INDEX idx_calendar_events_status ON calendar_events(status);
CREATE INDEX idx_calendar_events_start_date ON calendar_events(start_date);
CREATE INDEX idx_calendar_events_univ_prog_sem ON calendar_events(university_id, program_id, semester_id);
CREATE INDEX idx_calendar_events_type ON calendar_events(event_type);

-- Enable RLS
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;

-- Policy: Published events viewable by members and anon
CREATE POLICY "Published events are viewable"
    ON calendar_events FOR SELECT
    TO anon, authenticated
    USING (status = 'published');

-- Members can view events for their university (including draft/cancelled for admins)
CREATE POLICY "Members can view university events"
    ON calendar_events FOR SELECT
    TO authenticated
    USING (
        public.is_university_member(university_id)
        OR status = 'published'
    );

-- Only super_admins and university_admins can create events
CREATE POLICY "Admins can create events"
    ON calendar_events FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- Only super_admins and university_admins can update events
CREATE POLICY "Admins can update events"
    ON calendar_events FOR UPDATE
    TO authenticated
    USING (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    )
    WITH CHECK (
        public.is_super_admin()
        OR public.is_university_admin(university_id)
    );

-- Only super_admins can delete events
CREATE POLICY "Super admins can delete events"
    ON calendar_events FOR DELETE
    TO authenticated
    USING (public.is_super_admin());

-- Trigger for updated_at
CREATE TRIGGER update_calendar_events_updated_at
    BEFORE UPDATE ON calendar_events
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- COMMENTS
-- ============================================================================
COMMENT ON TABLE calendar_events IS 'Academic calendar events with university/program/semester/section targeting';
COMMENT ON COLUMN calendar_events.event_type IS 'Type of event: academic, exam, holiday, event, deadline, other';
COMMENT ON COLUMN calendar_events.status IS 'Publication status: draft, published, cancelled';
COMMENT ON COLUMN calendar_events.all_day IS 'Whether the event spans the entire day';