-- Univxrse Database Schema — Migration 0011
-- Fix study_resources table to match af46 requirements:
-- - 6 document categories: Study Material, Exam Timetable, Seating Arrangement, Question Paper, Academic Notice, Other
-- - PDF-only uploads (file_type removed, enforced via Storage + application logic)
-- - Add category field with proper CHECK constraint
-- - Remove file_type field (not needed, storage handles MIME type)
-- Run AFTER 0008_study_resources.sql

-- ============================================================================
-- 1. ADD category COLUMN WITH PROPER CHECK CONSTRAINT
-- ============================================================================

BEGIN;

-- Add new category column
ALTER TABLE public.study_resources
ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'study_material'
CHECK (category IN ('study_material', 'exam_timetable', 'seating_arrangement', 'question_paper', 'academic_notice', 'other'));

-- ============================================================================
-- 2. REMOVE file_type COLUMN (PDF-only enforced via Storage + app logic)
-- ============================================================================

ALTER TABLE public.study_resources
DROP COLUMN IF EXISTS file_type;

-- ============================================================================
-- 3. UPDATE EXISTING ROWS (if any) TO DEFAULT CATEGORY
-- ============================================================================
-- (No existing data in prototype, but safe to include)
UPDATE public.study_resources
SET category = 'study_material'
WHERE category IS NULL;

-- ============================================================================
-- 4. RECREATE/UPDATE INDICES FOR category
-- ============================================================================

DROP INDEX IF EXISTS idx_study_resources_subject; -- Not needed anymore
CREATE INDEX idx_study_resources_category ON public.study_resources(category);

COMMIT;

-- ============================================================================
-- VERIFICATION QUERIES (run manually in Supabase SQL Editor)
-- ============================================================================
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'study_resources'
-- ORDER BY ordinal_position;
--
-- SELECT DISTINCT category FROM public.study_resources;