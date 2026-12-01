-- Univxrse Database Schema — Migration 0018
-- Storage policy scoping correction for the private `study-resources` bucket.
--
-- READ-ONLY AUDIT CORRECTION. This is a NEW migration; it does NOT modify
-- 0012/0013. Run AFTER 0017 (order 0007→0016→0017→0018) with the service_role
-- token. Idempotent (DROP IF EXISTS / CREATE POLICY; GRANT is idempotent).
--
-- DESIGN — record-correlated storage access
--
--  The app's upload route stores every PDF under the uploader's own folder:
--        <auth.uid()>/<timestamp>-<rand>.pdf
--  and records the SAME path in study_resources.storage_path and
--  study_resources.file_path. The download route signs
--  `resource.storage_path || resource.file_path` under the requester's own
--  session, so storage.objects RLS is the gate for student signed URLs.
--
--  Storage policies therefore correlate storage.objects.name to the actual
--  study_resources record, and authorize via the record's university — NOT
--  via the uploader's folder ownership and NOT via "the user holds any
--  university_admin role":
--
--   - super_admin .......... bucket-wide read + delete (unchanged intent).
--   - university_admin ..... read/delete ONLY objects whose record's
--                            university_id they administer
--                            (public.is_university_admin(sr.university_id));
--                            no cross-university access.
--   - student .............. read ONLY objects linked to a record that is
--                            status='approved' AND whose university the
--                            student holds a role in (or university_id IS
--                            NULL for public resources). No list, no delete.
--
--  Why the subqueries fail closed:
--   - The EXISTS subqueries run under study_resources RLS (final set from
--     0017 + 0019's ENABLE ROW LEVEL SECURITY). A scoped admin's subquery
--     only ever sees rows of their own university, so it cannot authorize
--     a foreign-university object; a student's subquery only sees approved
--     rows of their own universities.
--   - Objects with NO linked study_resources row (orphans, unlinked
--     uploads) match no subquery: scoped admins and students cannot read
--     or delete them; only super_admin can (bucket-wide branch).
--   - Permissive policies OR together, so the three policies below are the
--     complete intended set for this bucket.
--
-- 0012/0013 policies removed here (all dead or redundant):
--   - "Allow admins to read all study-resources"  (0012, SELECT)
--   - "Only admins can read study-resources"      (0013, SELECT)
--       both use public.has_role('university_admin', NULL), which reduces
--       to a GLOBAL row (university_id IS NULL) the data model never
--       creates for university_admin — dead for real scoped admins; and
--       neither correlates to a resource record, so neither enforces
--       university-level ownership.
--   - "Allow admins to delete study-resources"    (0012, recreated 0013)
--       same dead predicate, but with bucket-wide DELETE: a scoped admin
--       could delete other universities' PDFs. Replaced by the
--       record-correlated DELETE below.
--
-- KNOWN RESIDUAL RISK (documented, not fixed here): the app's delete route
-- removes the study_resources row BEFORE the storage object, so if the
-- row delete succeeds but the best-effort file remove fails, the orphaned
-- object is unreachable to scoped admins (no record to correlate) — only
-- super_admin can clean it up. Fixing that is an app-route ordering
-- change, out of scope for this migration.

BEGIN;

-- ============================================================================
-- 1. BASE PRIVILEGE DEPENDENCY for the storage-policy subqueries
-- ============================================================================
-- The new storage policies subquery public.study_resources. RLS policies
-- require base SELECT privilege on the subqueryed table for the invoking
-- role (42501 without it, per the 0015 user_roles precedent). Supabase's
-- default public-schema grants usually cover this, but make it
-- deterministic here. Idempotent; RLS still restricts which rows are
-- visible (0019 enables RLS on study_resources; 0017 defines the final
-- policy set).
GRANT SELECT ON public.study_resources TO authenticated;

-- ============================================================================
-- 2. REMOVE the dead / bucket-wide 0012+0013 storage policies
-- ============================================================================

-- 0012 SELECT (dead has_role('university_admin', NULL) predicate):
DROP POLICY IF EXISTS "Allow admins to read all study-resources" ON storage.objects;

-- 0013 SELECT (same dead predicate, redundant with the above):
DROP POLICY IF EXISTS "Only admins can read study-resources" ON storage.objects;

-- 0012/0013 DELETE (dead predicate + bucket-wide exposure):
DROP POLICY IF EXISTS "Allow admins to delete study-resources" ON storage.objects;

-- ============================================================================
-- 3. SELECT — record-correlated read access
-- ============================================================================

-- Admins: super_admin bucket-wide; a scoped university_admin only where a
-- study_resources record linking the object exists AND they administer
-- that record's university (ownership via the actual resource record).
DROP POLICY IF EXISTS "Admins can access study-resource files" ON storage.objects;

CREATE POLICY "Admins can access study-resource files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'study-resources'
  AND (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.study_resources sr
      WHERE (sr.storage_path = name OR sr.file_path = name)
        AND public.is_university_admin(sr.university_id)
    )
  )
);

-- Students: only objects linked to an APPROVED record of a university the
-- student holds a role in (or a public record with university_id IS NULL).
-- Covers the signed-URL download path; no listing, no deletion (there is
-- no student DELETE policy), no arbitrary-object access.
DROP POLICY IF EXISTS "Students can access approved study-resource files" ON storage.objects;

CREATE POLICY "Students can access approved study-resource files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'study-resources'
  AND EXISTS (
    SELECT 1 FROM public.study_resources sr
    WHERE (sr.storage_path = name OR sr.file_path = name)
      AND sr.status = 'approved'
      AND (
        sr.university_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.user_roles ur
          WHERE ur.user_id = auth.uid()
            AND ur.university_id = sr.university_id
        )
      )
  )
);

-- ============================================================================
-- 4. DELETE — super_admin, or the university admin authorized for the
--    associated resource record. Students cannot delete (no policy).
-- ============================================================================

DROP POLICY IF EXISTS "Admins can delete study-resource files" ON storage.objects;

CREATE POLICY "Admins can delete study-resource files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'study-resources'
  AND (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.study_resources sr
      WHERE (sr.storage_path = name OR sr.file_path = name)
        AND public.is_university_admin(sr.university_id)
    )
  )
);

-- ============================================================================
-- 5. INSERT (UPLOAD) — keep 0013's admin-only intent, replace the dead
--    has_role('university_admin', NULL) branch, harden the folder
--    convention so every object lands in the uploader's own folder.
-- ============================================================================
--  Cross-university / orphan analysis:
--   - Students: no INSERT path (not super_admin, no university_admin
--     role) → students cannot upload PDFs (as intended).
--   - Scoped university_admin: can place a file in their OWN folder only
--     ((storage.foldername(name))[1] = auth.uid()). The row is created by
--     the same user under 0017's "University admins insert own-university
--     resources" (uploader_id = auth.uid(), is_university_admin
--     (university_id)), so a row can never be written for another
--     university; the upload route deletes the just-uploaded file if the
--     row INSERT fails (rollback), leaving no unattributed orphan.
--   - super_admin: is_super_admin() branch; rows via 0017's super_admin
--     policies; own-folder convention still enforced.

DROP POLICY IF EXISTS "Only admins can upload to study-resources" ON storage.objects;

CREATE POLICY "Only admins can upload to study-resources"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'study-resources'
  AND (storage.foldername(name))[1] = auth.uid()::text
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

COMMIT;

-- ============================================================================
-- VERIFICATION (run manually in Supabase SQL Editor after 0018)
-- ============================================================================
-- -- The study-resources bucket's policy set should be EXACTLY these four:
-- --   INSERT: "Only admins can upload to study-resources"
-- --   SELECT: "Admins can access study-resource files",
-- --           "Students can access approved study-resource files"
-- --   DELETE: "Admins can delete study-resource files"
-- SELECT policy_name, cmd, roles, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'storage' AND tablename = 'objects'
--   AND (qual ILIKE '%study-resources%' OR with_check ILIKE '%study-resources%');
--
-- -- Confirm the base grant:
-- SELECT privilege_type FROM information_schema.table_privileges
-- WHERE table_schema = 'public' AND table_name = 'study_resources'
--   AND grantee = 'authenticated';
--
-- -- Per-role expectations:
-- --   super_admin      : read/delete any object in the bucket.
-- --   university_admin : read/delete only objects linked to a record of a
-- --                      university they administer; other universities'
-- --                      files: no read, no delete; uploads: own folder
-- --                      only.
-- --   student          : read (signed URL) only objects linked to an
-- --                      approved record of a university they hold a role
-- --                      in, or a public (university_id IS NULL) record;
-- --                      no insert, no delete, no listing of arbitrary
-- --                      objects; orphaned/unlinked files: no access.
