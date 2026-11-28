-- Univxrse Database Schema — Migration 0001
-- Foundational tables for multi-university student ecosystem
-- Initial institution: JG University, Ahmedabad, Gujarat, India
-- Target audience: B.Tech students

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- pgcrypto: available for cryptographic operations if needed (e.g., password hashing, token generation)
-- Currently unused; Supabase Auth handles authentication cryptography.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- UNIVERSITIES
-- ============================================================================
CREATE TABLE universities (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name text NOT NULL,
    slug text NOT NULL UNIQUE,
    city text NOT NULL,
    state text NOT NULL,
    country text NOT NULL DEFAULT 'India',
    website text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_universities_slug ON universities(slug);
CREATE INDEX idx_universities_active ON universities(is_active) WHERE is_active;

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END $$;

CREATE TRIGGER update_universities_updated_at
    BEFORE UPDATE ON universities
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- PROFILES
-- ============================================================================
CREATE TABLE profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name text,
    username text UNIQUE,
    avatar_url text,
    bio text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_username ON profiles(username);

CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- UNIVERSITY MEMBERSHIPS
-- ============================================================================
CREATE TABLE university_memberships (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
    student_identifier text,
    membership_status text NOT NULL DEFAULT 'pending' CHECK (membership_status IN ('pending', 'active', 'suspended', 'graduated', 'rejected')),
    verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending_verification', 'verified', 'rejected')),
    joined_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate memberships per user per university (only one active/pending/suspended at a time)
CREATE UNIQUE INDEX idx_university_memberships_unique
    ON university_memberships(user_id, university_id)
    WHERE membership_status IN ('pending', 'active', 'suspended');

CREATE INDEX idx_university_memberships_user ON university_memberships(user_id);
CREATE INDEX idx_university_memberships_university ON university_memberships(university_id);
CREATE INDEX idx_university_memberships_status ON university_memberships(membership_status);
CREATE INDEX idx_university_memberships_verification ON university_memberships(verification_status);

CREATE TRIGGER update_university_memberships_updated_at
    BEFORE UPDATE ON university_memberships
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- USER ROLES
-- ============================================================================
CREATE TABLE user_roles (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    university_id uuid REFERENCES universities(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('student', 'moderator', 'university_admin', 'super_admin')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Global roles (university_id IS NULL) are only super_admin
-- University-specific roles require university_id
-- Prevent duplicate role assignments (allows multiple roles per user per university, e.g., student + moderator)
CREATE UNIQUE INDEX idx_user_roles_unique
    ON user_roles(user_id, university_id, role);

CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_university ON user_roles(university_id);
CREATE INDEX idx_user_roles_role ON user_roles(role);
-- Partial index for fast super_admin lookup (global role, university_id IS NULL)
CREATE INDEX idx_user_roles_super_admin ON user_roles(user_id) WHERE role = 'super_admin' AND university_id IS NULL;

-- ============================================================================
-- PROGRAMS
-- ============================================================================
CREATE TABLE programs (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
    name text NOT NULL,
    code text NOT NULL,
    degree_type text NOT NULL CHECK (degree_type IN ('bachelor', 'master', 'doctorate', 'diploma', 'certificate')),
    duration_years integer NOT NULL CHECK (duration_years > 0 AND duration_years <= 10),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate program codes within a university
CREATE UNIQUE INDEX idx_programs_university_code ON programs(university_id, code);
CREATE INDEX idx_programs_university ON programs(university_id);
CREATE INDEX idx_programs_active ON programs(is_active) WHERE is_active;

CREATE TRIGGER update_programs_updated_at
    BEFORE UPDATE ON programs
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- SEMESTERS
-- ============================================================================
CREATE TABLE semesters (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
    program_id uuid NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    semester_number integer NOT NULL CHECK (semester_number > 0 AND semester_number <= 20),
    name text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate semester numbers within a program
CREATE UNIQUE INDEX idx_semesters_program_number ON semesters(program_id, semester_number);
CREATE INDEX idx_semesters_university ON semesters(university_id);
CREATE INDEX idx_semesters_program ON semesters(program_id);
-- Unique index to support composite foreign keys from sections and subjects
CREATE UNIQUE INDEX idx_semesters_univ_prog_id ON semesters(university_id, program_id, id);

CREATE TRIGGER update_semesters_updated_at
    BEFORE UPDATE ON semesters
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- SECTIONS
-- ============================================================================
CREATE TABLE sections (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
    program_id uuid NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    semester_id uuid NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    name text NOT NULL,
    academic_year text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate section names within a program/semester/university
CREATE UNIQUE INDEX idx_sections_unique ON sections(university_id, program_id, semester_id, name);
CREATE INDEX idx_sections_university ON sections(university_id);
CREATE INDEX idx_sections_program ON sections(program_id);
CREATE INDEX idx_sections_semester ON sections(semester_id);
CREATE INDEX idx_sections_academic_year ON sections(academic_year);

-- Ensure semester belongs to the same program and university
ALTER TABLE sections ADD CONSTRAINT fk_sections_semester_program
    FOREIGN KEY (university_id, program_id, semester_id)
    REFERENCES semesters(university_id, program_id, id);

CREATE TRIGGER update_sections_updated_at
    BEFORE UPDATE ON sections
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- SUBJECTS
-- ============================================================================
CREATE TABLE subjects (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    university_id uuid NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
    program_id uuid NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    semester_id uuid NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    subject_code text NOT NULL,
    name text NOT NULL,
    description text,
    credits integer NOT NULL DEFAULT 3 CHECK (credits > 0 AND credits <= 10),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate subject codes within a university/program/semester
CREATE UNIQUE INDEX idx_subjects_unique ON subjects(university_id, program_id, semester_id, subject_code);
CREATE INDEX idx_subjects_university ON subjects(university_id);
CREATE INDEX idx_subjects_program ON subjects(program_id);
CREATE INDEX idx_subjects_semester ON subjects(semester_id);
CREATE INDEX idx_subjects_active ON subjects(is_active) WHERE is_active;

-- Ensure subject's semester belongs to the same program and university
ALTER TABLE subjects ADD CONSTRAINT fk_subjects_semester_program
    FOREIGN KEY (university_id, program_id, semester_id)
    REFERENCES semesters(university_id, program_id, id);

CREATE TRIGGER update_subjects_updated_at
    BEFORE UPDATE ON subjects
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();