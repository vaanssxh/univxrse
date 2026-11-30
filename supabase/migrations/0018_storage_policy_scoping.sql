-- Univxrse Database Schema — Migration 0018
-- Storage policy scoping correction for the private `study-resources` bucket.
--
-- READ-ONLY AUDIT CORRECTION. This is a NEW migration; it does NOT modify
-- 0012/0013. Run AFTER 0017 (order 0007→0016→0017→0018) with the service_role
-- token. Idempotent (DROP IF EXISTS / CREATE POLICY).
--
-- WHAT THE AUDIT FOUND IN 0012/0013 (inspected the actual SQL):
--
--  1. "Only admins can upload to study-resources" (0013, INSERT) uses
--     public.has_role('university_admin', NULL). With p_university_id NULL,
--     has_role() matches a GLOBAL university_admin row (university_id IS
--     NULL) — a role the data model does not grant (global roles are
--     super_admin only). So a real scoped university_admin FAILS the
--     INSERT policy check and cannot upload via the API (the 0008-era broad
--     storage policy "Allow admins to read all study-resources" is SELECT,
--     not INSERT, so it does not help).
--
--  2. "Allow admins to read all study-resources" (0012, SELECT) survived
--     0013 — 0013 dropped the broad per-user read policy but left this one.
--     Bucket-level RLS has no per-row university_id to scope against, so it
--     cannot be tightened to a university; it is admin-only and therefore
--     acceptable. It is intentionally left in place (do NOT drop it; the
--     download path needs an admin SELECT fallback).
--
--  3. DELETE policies ("Allow admins to delete study-resources" 0012/0013)
--     are bucket-wide admin-only. A university_admin can delete PDFs in
--     folders they never uploaded. This is the one residual cross-university
--     storage exposure the RLS layer cannot close without a storage.objects
--     extension. It is recorded as a blocker (report §F) rather than
--     silently papered over; the app layer (upload route DELETE) already
--     gates file deletion on the study_resources row's university via
--     canAccessUniversity, so the API path is safe.
--
-- THE FIX HERE:
--  - Replace the upload policy so a scoped university_admin whose
--    user_roles row says (user_id, university_id, role='university_admin')
--    can upload, alongside super_admin. The path convention
--    `${auth.uid()}/<file>.pdf` keeps every file under the uploader's own
--    folder, so ownership stays auditable via storage.objects.name + the
--    study_resources.uploader_id row.

BEGIN;

-- ============================================================================
-- 1. UPLOAD (INSERT) — scoped admin check, no has_role(…, NULL) dead path
-- ============================================================================
DROP POLICY IF EXISTS "Only admins can upload to study-resources" ON storage.objects;

CREATE POLICY "Only admins can upload to study-resources"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'study-resources'
  AND (
    public.has_role('super_admin', NULL)
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role = 'university_admin'
        AND ur.university_id IS NOT NULL
    )
  )
);

-- ============================================================================
-- 2. READ (SELECT) — no change: keep "Only admins can read study-resources"
--    and "Allow admins to read all study-resources" (both admin-only).
--    Students obtain PDFs exclusively via the app-signed-URL path, which
--    only signs for status='approved' rows (see /api/study-resources/download).
-- ============================================================================

-- ============================================================================
-- 3. DELETE — no change in this migration; cross-university file delete is
--    documented as a residual blocker (report §F.3). Optionally tighten
--    later via a storage.objects extension mapping folder owner → university.
-- ============================================================================

COMMIT;

-- ============================================================================
-- VERIFICATION (run manually after 0018)
-- ============================================================================
-- SELECT policy_name, cmd, roles, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'storage' AND tablename = 'objects'
--   AND qual ILIKE '%study-resources%' OR with_check ILIKE '%study-resources%'
-- ORDER BY cmd, policy_name;
