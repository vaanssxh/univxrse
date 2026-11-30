-- Univxrse Database Schema — Migration 0012
-- Storage bucket and RLS policies for private PDF library
-- Run AFTER 0011_fix_study_resources_categories.sql

-- ============================================================================
-- 1. CREATE STORAGE BUCKET FOR STUDY RESOURCES (PRIVATE, PDF-ONLY)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'study-resources',
  'study-resources',
  false, -- Private bucket
  10485760, -- 10 MB limit
  ARRAY['application/pdf'] -- PDF only
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf'];

-- ============================================================================
-- 2. STORAGE RLS POLICIES
-- ============================================================================

-- Policy: Allow authenticated users to upload PDFs (will be validated by app)
CREATE POLICY "Allow authenticated uploads to study-resources"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'study-resources'
  AND (storage.foldername(name))[1] = auth.uid()::text -- User can only upload to their folder
);

-- Policy: Allow users to read their own uploads
CREATE POLICY "Allow users to read own uploads"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'study-resources'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Allow admins to read all files (for management)
CREATE POLICY "Allow admins to read all study-resources"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'study-resources'
  AND (
    public.has_role('super_admin', NULL)
    OR public.has_role('university_admin', NULL)
  )
);

-- Policy: Allow admins to delete files
CREATE POLICY "Allow admins to delete study-resources"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'study-resources'
  AND (
    public.has_role('super_admin', NULL)
    OR public.has_role('university_admin', NULL)
  )
);

-- ============================================================================
-- 3. UPDATE study_resources TABLE — ADD FILE UPLOAD TRACKING
-- ============================================================================

-- Add uploader_id to track who uploaded (for audit)
ALTER TABLE public.study_resources
ADD COLUMN IF NOT EXISTS uploader_id uuid REFERENCES auth.users(id);

-- Add storage_path to track the actual file path in Storage
ALTER TABLE public.study_resources
ADD COLUMN IF NOT EXISTS storage_path text;

-- Create index on uploader_id for performance
CREATE INDEX IF NOT EXISTS idx_study_resources_uploader ON public.study_resources(uploader_id);

-- Create index on storage_path for lookups
CREATE INDEX IF NOT EXISTS idx_study_resources_storage_path ON public.study_resources(storage_path);

-- ============================================================================
-- 4. UPDATE RLS POLICIES FOR study_resources
-- ============================================================================

-- Drop existing policies if they exist (to recreate with new logic)
DROP POLICY IF EXISTS "Users can view approved resources" ON public.study_resources;
DROP POLICY IF EXISTS "Admins can view all resources" ON public.study_resources;
DROP POLICY IF EXISTS "Admins can insert resources" ON public.study_resources;
DROP POLICY IF EXISTS "Admins can update resources" ON public.study_resources;
DROP POLICY IF EXISTS "Admins can delete resources" ON public.study_resources;

-- Policy: Students can view approved resources for their university
CREATE POLICY "Students view approved resources"
ON public.study_resources
FOR SELECT
TO authenticated
USING (
  status = 'approved'
  AND (
    university_id IS NULL -- System-wide resources
    OR university_id = (SELECT university_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1)
  )
);

-- Policy: Admins can view all resources (including pending/rejected)
CREATE POLICY "Admins view all resources"
ON public.study_resources
FOR SELECT
TO authenticated
USING (
  public.has_role('super_admin', NULL)
  OR (
    public.has_role('university_admin', NULL)
    AND university_id = (SELECT university_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1)
  )
);

-- Policy: Super admins can insert resources system-wide
CREATE POLICY "Super admins insert resources"
ON public.study_resources
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role('super_admin', NULL)
  AND uploader_id = auth.uid()
);

-- Policy: University admins can insert resources for their university
CREATE POLICY "University admins insert resources"
ON public.study_resources
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role('university_admin', NULL)
  AND university_id = (SELECT university_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1)
  AND uploader_id = auth.uid()
);

-- Policy: Super admins can update any resource
CREATE POLICY "Super admins update resources"
ON public.study_resources
FOR UPDATE
TO authenticated
USING (public.has_role('super_admin', NULL))
WITH CHECK (public.has_role('super_admin', NULL));

-- Policy: University admins can update resources for their university
CREATE POLICY "University admins update resources"
ON public.study_resources
FOR UPDATE
TO authenticated
USING (
  public.has_role('university_admin', NULL)
  AND university_id = (SELECT university_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1)
)
WITH CHECK (
  public.has_role('university_admin', NULL)
  AND university_id = (SELECT university_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1)
);

-- Policy: Super admins can delete any resource
CREATE POLICY "Super admins delete resources"
ON public.study_resources
FOR DELETE
TO authenticated
USING (public.has_role('super_admin', NULL));

-- Policy: University admins can delete resources for their university
CREATE POLICY "University admins delete resources"
ON public.study_resources
FOR DELETE
TO authenticated
USING (
  public.has_role('university_admin', NULL)
  AND university_id = (SELECT university_id FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1)
);

-- ============================================================================
-- VERIFICATION QUERIES (run manually in Supabase SQL Editor)
-- ============================================================================
-- -- Check bucket exists and is private
-- SELECT id, name, public, file_size_limit, allowed_mime_types
-- FROM storage.buckets
-- WHERE id = 'study-resources';
--
-- -- Check storage policies
-- SELECT * FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage';
--
-- -- Check study_resources policies
-- SELECT * FROM pg_policies WHERE tablename = 'study_resources' AND schemaname = 'public';
--
-- -- Check new columns
-- SELECT column_name, data_type
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'study_resources'
-- AND column_name IN ('uploader_id', 'storage_path');