-- Univxrse — Seed Data Verification Queries
-- Read-only verification of migration 0003_seed_data.sql
-- Run in Supabase SQL Editor to verify seeded data integrity
-- NO DDL/DML statements — SELECT only

-- ============================================================================
-- METADATA
-- ============================================================================
-- Migration verified: 0003_seed_data.sql
-- Migration applies after: 0001_initial_schema.sql, 0002_rls_policies.sql, 0004_security_function_hardening.sql
-- Expected institution: JG University, Ahmedabad, Gujarat, India
-- Target audience: B.Tech students (DEMONSTRATION / PROTOTYPE DATA ONLY)
-- All academic data is reference/demo — not official university data

-- ============================================================================
-- 1. JG UNIVERSITY — Existence and Attributes
-- ============================================================================
-- Verifies the single seeded university record matches migration 0003 exactly

SELECT
    'JG University' AS verification_target,
    id,
    name,
    slug,
    city,
    state,
    country,
    website,
    is_active,
    created_at,
    updated_at,
    CASE
        WHEN id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
         AND name = 'JG University'
         AND slug = 'jg-university'
         AND city = 'Ahmedabad'
         AND state = 'Gujarat'
         AND country = 'India'
         AND website = 'https://jguniversity.edu.in'
         AND is_active = true
        THEN 'PASS — Matches seed migration exactly'
        ELSE 'FAIL — Attribute mismatch'
    END AS verification_result
FROM public.universities
WHERE slug = 'jg-university';

-- Count verification
SELECT
    'University count' AS verification_target,
    COUNT(*) AS actual_count,
    1 AS expected_count,
    CASE WHEN COUNT(*) = 1 THEN 'PASS' ELSE 'FAIL' END AS verification_result
FROM public.universities
WHERE slug = 'jg-university';

-- ============================================================================
-- 2. B.TECH PROGRAMS — Exactly 5 Expected Programs
-- ============================================================================
-- Verifies all 5 B.Tech programs exist with correct attributes

SELECT
    'Program: ' || name AS verification_target,
    id,
    university_id,
    name,
    code,
    degree_type,
    duration_years,
    is_active,
    created_at,
    CASE
        WHEN id IN (
            'b1c2d3e4-f5a6-7890-bcde-f12345678901'::uuid,
            'c1d2e3f4-a5b6-7890-cdef-123456789012'::uuid,
            'd1e2f3a4-b5c6-7890-defa-234567890123'::uuid,
            'e1f2a3b4-c5d6-7890-efab-345678901234'::uuid,
            'f1a2b3c4-d5e6-7890-fabc-456789012345'::uuid
        )
         AND university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
         AND degree_type = 'bachelor'
         AND duration_years = 4
         AND is_active = true
        THEN 'PASS — Matches seed migration exactly'
        ELSE 'FAIL — Attribute mismatch'
    END AS verification_result
FROM public.programs
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
ORDER BY code;

-- Count verification
SELECT
    'Program count' AS verification_target,
    COUNT(*) AS actual_count,
    5 AS expected_count,
    CASE WHEN COUNT(*) = 5 THEN 'PASS' ELSE 'FAIL' END AS verification_result
FROM public.programs
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid;

-- Individual program detail verification
SELECT
    'Program detail check' AS verification_target,
    code,
    name,
    CASE
        WHEN code = 'BTECH-CSE' AND name = 'B.Tech Computer Science & Engineering' THEN 'PASS'
        WHEN code = 'BTECH-IT' AND name = 'B.Tech Information Technology' THEN 'PASS'
        WHEN code = 'BTECH-ECE' AND name = 'B.Tech Electronics & Communication Engineering' THEN 'PASS'
        WHEN code = 'BTECH-ME' AND name = 'B.Tech Mechanical Engineering' THEN 'PASS'
        WHEN code = 'BTECH-CE' AND name = 'B.Tech Civil Engineering' THEN 'PASS'
        ELSE 'FAIL — Name/code mismatch'
    END AS verification_result
FROM public.programs
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
ORDER BY code;

-- ============================================================================
-- 3. SEMESTERS — Exactly 40 Expected Records (5 programs × 8 semesters)
-- ============================================================================
-- Verifies semester count and structure

SELECT
    'Semester count' AS verification_target,
    COUNT(*) AS actual_count,
    40 AS expected_count,
    CASE WHEN COUNT(*) = 40 THEN 'PASS' ELSE 'FAIL' END AS verification_result
FROM public.semesters
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid;

-- Semesters per program verification (should be 8 each)
SELECT
    'Semesters per program' AS verification_target,
    p.code AS program_code,
    p.name AS program_name,
    COUNT(s.id) AS semester_count,
    8 AS expected_count,
    CASE WHEN COUNT(s.id) = 8 THEN 'PASS' ELSE 'FAIL' END AS verification_result
FROM public.programs p
LEFT JOIN public.semesters s
    ON s.program_id = p.id
    AND s.university_id = p.university_id
WHERE p.university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
GROUP BY p.id, p.code, p.name
ORDER BY p.code;

-- All semester records detail
SELECT
    'Semester detail' AS verification_target,
    s.id,
    p.code AS program_code,
    s.semester_number,
    s.name,
    s.created_at,
    CASE
        WHEN s.semester_number BETWEEN 1 AND 8
         AND s.name = 'Semester ' || s.semester_number
         AND s.university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
        THEN 'PASS'
        ELSE 'FAIL — Invalid semester data'
    END AS verification_result
FROM public.semesters s
JOIN public.programs p ON p.id = s.program_id
WHERE s.university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
ORDER BY p.code, s.semester_number;

-- ============================================================================
-- 4. SEMESTER-PROGRAM REFERENTIAL INTEGRITY
-- ============================================================================
-- Verifies every semester references a valid program in the same university

SELECT
    'Referential integrity: semester → program' AS verification_target,
    COUNT(*) AS total_semesters,
    COUNT(CASE WHEN p.id IS NOT NULL THEN 1 END) AS valid_references,
    COUNT(CASE WHEN p.id IS NULL THEN 1 END) AS orphaned_semesters,
    CASE WHEN COUNT(CASE WHEN p.id IS NULL THEN 1 END) = 0 THEN 'PASS' ELSE 'FAIL — Orphaned semesters exist' END AS verification_result
FROM public.semesters s
LEFT JOIN public.programs p
    ON p.id = s.program_id
    AND p.university_id = s.university_id
WHERE s.university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid;

-- Composite foreign key index verification (supports sections/subjects FKs)
SELECT
    'Composite FK index existence' AS verification_target,
    indexname,
    indexdef,
    CASE WHEN indexname = 'idx_semesters_univ_prog_id' THEN 'PASS — Index exists' ELSE 'FAIL — Index missing' END AS verification_result
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'semesters'
  AND indexname = 'idx_semesters_univ_prog_id';

-- ============================================================================
-- 5. UNIVERSITY/PROGRAM RELATIONSHIPS
-- ============================================================================
-- Verifies all expected relationships are correctly established

SELECT
    'University → Programs relationship' AS verification_target,
    u.name AS university_name,
    u.slug AS university_slug,
    COUNT(p.id) AS program_count,
    STRING_AGG(p.code, ', ' ORDER BY p.code) AS program_codes,
    CASE WHEN COUNT(p.id) = 5 THEN 'PASS — 5 programs linked' ELSE 'FAIL' END AS verification_result
FROM public.universities u
LEFT JOIN public.programs p ON p.university_id = u.id
WHERE u.slug = 'jg-university'
GROUP BY u.id, u.name, u.slug;

SELECT
    'Program → Semesters relationship' AS verification_target,
    p.code AS program_code,
    COUNT(s.id) AS semester_count,
    MIN(s.semester_number) AS min_semester,
    MAX(s.semester_number) AS max_semester,
    CASE
        WHEN COUNT(s.id) = 8
         AND MIN(s.semester_number) = 1
         AND MAX(s.semester_number) = 8
        THEN 'PASS — Semesters 1-8 complete'
        ELSE 'FAIL — Incomplete semester range'
    END AS verification_result
FROM public.programs p
LEFT JOIN public.semesters s
    ON s.program_id = p.id
    AND s.university_id = p.university_id
WHERE p.university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
GROUP BY p.id, p.code
ORDER BY p.code;

-- ============================================================================
-- 6. DUPLICATE SEED RECORD CHECK
-- ============================================================================
-- Verifies no unexpected duplicates beyond ON CONFLICT DO NOTHING protections

-- University slug uniqueness
SELECT
    'Duplicate check: university slug' AS verification_target,
    slug,
    COUNT(*) AS count,
    CASE WHEN COUNT(*) = 1 THEN 'PASS' ELSE 'FAIL — Duplicate slug' END AS verification_result
FROM public.universities
WHERE slug = 'jg-university'
GROUP BY slug;

-- Program code uniqueness per university
SELECT
    'Duplicate check: program codes' AS verification_target,
    university_id,
    code,
    COUNT(*) AS count,
    CASE WHEN COUNT(*) = 1 THEN 'PASS' ELSE 'FAIL — Duplicate program code' END AS verification_result
FROM public.programs
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
GROUP BY university_id, code
HAVING COUNT(*) > 1;

-- Semester number uniqueness per program
SELECT
    'Duplicate check: semester numbers' AS verification_target,
    program_id,
    semester_number,
    COUNT(*) AS count,
    CASE WHEN COUNT(*) = 1 THEN 'PASS' ELSE 'FAIL — Duplicate semester' END AS verification_result
FROM public.semesters
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
GROUP BY program_id, semester_number
HAVING COUNT(*) > 1;

-- ============================================================================
-- 7. ACTIVE STATUS VERIFICATION
-- ============================================================================
-- Verifies all seed records have correct is_active status

SELECT
    'Active status: university' AS verification_target,
    name,
    is_active,
    CASE WHEN is_active = true THEN 'PASS' ELSE 'FAIL — Should be active' END AS verification_result
FROM public.universities
WHERE slug = 'jg-university';

SELECT
    'Active status: programs' AS verification_target,
    code,
    name,
    is_active,
    CASE WHEN is_active = true THEN 'PASS' ELSE 'FAIL — Should be active' END AS verification_result
FROM public.programs
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid
ORDER BY code;

-- Semesters don't have is_active column (intentional per schema)
SELECT
    'Active status: semesters' AS verification_target,
    'Semesters table has no is_active column (per schema design)' AS note,
    COUNT(*) AS total_records,
    'N/A' AS verification_result
FROM public.semesters
WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid;

-- ============================================================================
-- SUMMARY QUERIES
-- ============================================================================

-- Overall seed data summary
SELECT
    '=== SEED DATA SUMMARY ===' AS section,
    (SELECT COUNT(*) FROM public.universities WHERE slug = 'jg-university') AS universities,
    (SELECT COUNT(*) FROM public.programs WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid) AS programs,
    (SELECT COUNT(*) FROM public.semesters WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid) AS semesters;

-- Expected vs Actual counts
SELECT
    '=== COUNT VERIFICATION ===' AS section,
    'universities' AS table_name, 1 AS expected, (SELECT COUNT(*) FROM public.universities WHERE slug = 'jg-university') AS actual,
    CASE WHEN (SELECT COUNT(*) FROM public.universities WHERE slug = 'jg-university') = 1 THEN 'PASS' ELSE 'FAIL' END AS result
UNION ALL
SELECT
    '=== COUNT VERIFICATION ===' AS section,
    'programs' AS table_name, 5 AS expected, (SELECT COUNT(*) FROM public.programs WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid) AS actual,
    CASE WHEN (SELECT COUNT(*) FROM public.programs WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid) = 5 THEN 'PASS' ELSE 'FAIL' END AS result
UNION ALL
SELECT
    '=== COUNT VERIFICATION ===' AS section,
    'semesters' AS table_name, 40 AS expected, (SELECT COUNT(*) FROM public.semesters WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid) AS actual,
    CASE WHEN (SELECT COUNT(*) FROM public.semesters WHERE university_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid) = 40 THEN 'PASS' ELSE 'FAIL' END AS result;

-- ============================================================================
-- NOTES
-- ============================================================================
-- All academic data (program names, semester structure) is DEMONSTRATION / PROTOTYPE DATA ONLY
-- Not official JG University academic data — do not treat as authoritative
-- UUIDs are fixed in seed migration for deterministic verification
-- Run these queries in Supabase SQL Editor with authenticated or service_role access