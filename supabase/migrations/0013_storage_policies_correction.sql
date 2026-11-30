-- Univxrse Database Schema — Migration 0013
-- Storage policy corrections for af46 PDF library
-- Run AFTER 0012_storage_bucket_and_policies.sql

-- ============================================================================
-- 1. CORRECT STORAGE INSERT POLICY
-- Current: allows any authenticated user to upload to their folder
-- Required: only super_admin and university_admin can upload
-- ============================================================================

-- Drop the old broad INSERT policy
DROP POLICY IF EXISTS "Allow authenticated uploads to study-resources" ON storage.objects;

-- Replace with admin-only INSERT policy
CREATE POLICY "Only admins can upload to study-resources"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'study-resources'
  AND (
    public.has_role('super_admin', NULL)
    OR public.has_role('university_admin', NULL)
  )
);

-- ============================================================================
-- 2. CORRECT STORAGE SELECT POLICY
-- Current: allows any authenticated user to read files in their folder
-- Required: no broad authenticated-user read policy;
--          students only download published resources via signed URLs
-- ============================================================================

-- Drop the old broad SELECT policy
DROP POLICY IF EXISTS "Allow users to read own uploads" ON storage.objects;

-- Replace with admin-only SELECT policy
-- (Students rely on DB RLS + app-backed signed URLs that only grant
-- access to approved resources)
CREATE POLICY "Only admins can read study-resources"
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

-- ============================================================================
-- 3. STORAGE DELETE POLICY (unchanged — already admin-only)
-- ============================================================================

-- Policy: Allow admins to delete study-resources (verify existing)
DROP POLICY IF EXISTS "Allow admins to delete study-resources" ON storage.objects;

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
-- VERIFICATION QUERIES (run manually in Supabase SQL Editor)
-- ============================================================================
-- SELECT * FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage';
-- SELECT id, name, public, file_size_limit, allowed_mime_types FROM storage.buckets WHERE id = 'study-resources';