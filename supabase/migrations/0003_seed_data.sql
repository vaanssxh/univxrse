-- Univxrse Database Schema — Migration 0003
-- Seed Data: Initial university record for JG University, Ahmedabad
-- ⚠️ DEMONSTRATION / PROTOTYPE DATA ONLY — Not for production use
-- No student records, academic sections, or credentials are seeded

-- ============================================================================
-- JG UNIVERSITY
-- ============================================================================
INSERT INTO universities (id, name, slug, city, state, country, website, is_active)
VALUES (
    'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
    'JG University',
    'jg-university',
    'Ahmedabad',
    'Gujarat',
    'India',
    'https://jguniversity.edu.in',
    true
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- SAMPLE PROGRAMS (B.Tech programs for JG University)
-- These are reference programs only — no actual students or sections created
-- ============================================================================
INSERT INTO programs (id, university_id, name, code, degree_type, duration_years, is_active)
VALUES
    -- B.Tech Computer Science & Engineering
    ('b1c2d3e4-f5a6-7890-bcde-f12345678901'::uuid,
     'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
     'B.Tech Computer Science & Engineering',
     'BTECH-CSE',
     'bachelor',
     4,
     true),
    -- B.Tech Information Technology
    ('c1d2e3f4-a5b6-7890-cdef-123456789012'::uuid,
     'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
     'B.Tech Information Technology',
     'BTECH-IT',
     'bachelor',
     4,
     true),
    -- B.Tech Electronics & Communication
    ('d1e2f3a4-b5c6-7890-defa-234567890123'::uuid,
     'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
     'B.Tech Electronics & Communication Engineering',
     'BTECH-ECE',
     'bachelor',
     4,
     true),
    -- B.Tech Mechanical Engineering
    ('e1f2a3b4-c5d6-7890-efab-345678901234'::uuid,
     'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
     'B.Tech Mechanical Engineering',
     'BTECH-ME',
     'bachelor',
     4,
     true),
    -- B.Tech Civil Engineering
    ('f1a2b3c4-d5e6-7890-fabc-456789012345'::uuid,
     'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
     'B.Tech Civil Engineering',
     'BTECH-CE',
     'bachelor',
     4,
     true)
ON CONFLICT (university_id, code) DO NOTHING;

-- ============================================================================
-- SAMPLE SEMESTERS (1-8 for B.Tech programs)
-- Reference data only — no actual students or sections created
-- ============================================================================
DO $$
DECLARE
    v_cse_id uuid := 'b1c2d3e4-f5a6-7890-bcde-f12345678901';
    v_it_id uuid := 'c1d2e3f4-a5b6-7890-cdef-123456789012';
    v_ece_id uuid := 'd1e2f3a4-b5c6-7890-defa-234567890123';
    v_me_id uuid := 'e1f2a3b4-c5d6-7890-efab-345678901234';
    v_ce_id uuid := 'f1a2b3c4-d5e6-7890-fabc-456789012345';
    v_univ_id uuid := 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
    v_program_id uuid;
BEGIN
    -- Create semesters 1-8 for each B.Tech program
    FOR v_program_id IN SELECT unnest(ARRAY[v_cse_id, v_it_id, v_ece_id, v_me_id, v_ce_id]) LOOP
        FOR i IN 1..8 LOOP
            INSERT INTO semesters (university_id, program_id, semester_number, name)
            VALUES (
                v_univ_id,
                v_program_id,
                i,
                'Semester ' || i
            )
            ON CONFLICT (program_id, semester_number) DO NOTHING;
        END LOOP;
    END LOOP;
END $$;