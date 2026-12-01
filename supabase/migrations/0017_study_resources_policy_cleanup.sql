-- Univxrse Database Schema — Migration 0017
-- Study resources policy cleanup + writer/viewer correction.
--
-- READ-ONLY AUDIT CORRECTION. This is a NEW migration; it does NOT modify
-- 0007–0016. Run AFTER 0016 with the service_role token. Idempotent guards
-- throughout (DROP IF EXISTS before CREATE; no destructive table/index DROP).
--
-- WHY THIS EXIST (from inspecting the actual 0007–0016 SQL):
--
--  1. 0014's `CREATE TABLE IF NOT EXISTS study_resources` is a NO-OP when 0008
--     already created the table, so it did NOT re-add `file_type` (good) — BUT
--     its `CREATE INDEX IF NOT EXISTS idx_study_resources_subject` DID
--     resurrect the index that 0011 deliberately dropped. We remove it here.
--
--  2. 0012 dropped policies by names that 0008/0014 never used ("Users can
--     view approved resources", "Admins can insert resources", ...), so the
--     broad 0008/0014 WRITER policies ("Admins can create resources",
--     "Admins can update resources", "Super admins can manage resources")
--     were silently left in place and PILE with 0012's scoped ones. Permissive
--     policies OR together, so the effective writer set is the broad union.
--     We drop the broad writers and keep a single correct scoped set.
--
--  3. 0012's "University admins insert/update/delete resources" use
--     public.has_role('university_admin', NULL). With p_university_id NULL,
--     has_role() checks for a GLOBAL (university_id IS NULL) university_admin
--     row — which normal scoped university admins do NOT have. Those three
--     policies are effectively dead for real admins and were only masked by
--     0014's broad writers. We replace them with is_university_admin(
--     university_id) — the row's own university, matching 0014's correct
--     pattern — so the scoped set stands on its own.
--
--  4. 0012's "Admins view all resources" also uses has_role('university_admin',
--     NULL) + a non-deterministic `LIMIT 1` subquery. We replace it with
--     is_super_admin() OR is_university_admin(university_id).
--
--  5. 0012's "University admins insert resources" also uses has_role('university_admin',
--     NULL) which fails for real admins (they have university_id, not NULL).
--     We replace it with is_university_admin(university_id) to match the row's
--     own university.
--
--  6. 0012's "Students view approved resources" matched the row's
--     university against
--       SELECT university_id FROM public.user_roles
--       WHERE user_id = auth.uid() LIMIT 1
--     with no ORDER BY: a user holding roles in MULTIPLE universities saw
--     approved resources of only one arbitrary university (or none, if the
--     arbitrarily picked row was filtered out by user_roles RLS). We
--     replace it with a correlated EXISTS so every university the user
--     holds a role in is covered (§5).
--
-- SECURITY MODEL PRESERVED (and now enforced by the surviving set alone):
--   - Only super_admin / university_admin write. No student, no moderator.
--   - Students SELECT only status='approved' for their university.
--   - A university_admin is scoped to their own university for the row's
--     university_id (cross-university writes are blocked at the DB level).
--   - The 0015 GRANT SELECT ON user_roles stays (hard dependency of the
--     "Students view approved resources" subquery).
--
BEGIN;

-- ============================================================================
-- 1. REMOVE the resurrected subject_code index (honor 0011's intent)
-- ============================================================================
DROP INDEX IF EXISTS idx_study_resources_subject;

-- ============================================================================
-- 2. REMOVE piling / broken WRITER policies
-- ============================================================================
-- Broad 0008/0014 writers (leave ONLY the scoped 0012-derived set):
DROP POLICY IF EXISTS "Admins can create resources" ON public.study_resources;
DROP POLICY IF EXISTS "Admins can update resources" ON public.study_resources;
DROP POLICY IF EXISTS "Super admins can manage resources" ON public.study_resources;

-- Broad 0008/0014 SELECT already dropped by 0016; ensure gone for idempotency:
DROP POLICY IF EXISTS "Published resources are viewable" ON public.study_resources;
DROP POLICY IF EXISTS "Members can view university resources" ON public.study_resources;

-- Dead/broken 0012 has_role('university_admin', NULL) writer set:
DROP POLICY IF EXISTS "University admins insert resources" ON public.study_resources;
DROP POLICY IF EXISTS "University admins update resources" ON public.study_resources;
DROP POLICY IF EXISTS "University admins delete resources" ON public.study_resources;

-- Broken has_role('university_admin', NULL) viewer set (replaced below):
DROP POLICY IF EXISTS "Admins view all resources" ON public.study_resources;

-- Nondeterministic LIMIT 1 viewer set (replaced in §5 below):
DROP POLICY IF EXISTS "Students view approved resources" ON public.study_resources;

-- Keep: "Super admins insert/update/delete resources" (0012, correct for a
--       global super_admin whose row has university_id IS NULL).

-- ============================================================================
-- 3. RE-CREATE the university-admin WRITER policies scoped to the row's uni
-- ============================================================================

-- A university_admin can INSERT a resource for their own university.
CREATE POLICY "University admins insert own-university resources"
ON public.study_resources
FOR INSERT
TO authenticated
WITH CHECK (
    public.is_university_admin(university_id)
    AND uploader_id = auth.uid()
);

-- A university_admin can UPDATE resources in their own university.
CREATE POLICY "University admins update own-university resources"
ON public.study_resources
FOR UPDATE
TO authenticated
USING (public.is_university_admin(university_id))
WITH CHECK (public.is_university_admin(university_id));

-- A university_admin can DELETE resources in their own university.
CREATE POLICY "University admins delete own-university resources"
ON public.study_resources
FOR DELETE
TO authenticated
USING (public.is_university_admin(university_id));

-- ============================================================================
-- 4. RE-CREATE the admin VIEW policy (correct, deterministic, scoped)
-- ============================================================================
CREATE POLICY "Admins view all resources"
ON public.study_resources
FOR SELECT
TO authenticated
USING (
    public.is_super_admin()
    OR public.is_university_admin(university_id)
);

-- ============================================================================
-- 5. RE-CREATE the student VIEW policy with a correlated EXISTS
-- ============================================================================
-- Deterministic multi-university coverage: a user with roles in several
-- universities sees approved resources of EACH of them, and rows with
-- university_id IS NULL (public resources) remain visible as intended.
-- user_roles RLS (0002) confines the EXISTS subquery to the caller's own
-- role rows; it requires the 0015 base grant
-- (GRANT SELECT ON public.user_roles TO authenticated).
CREATE POLICY "Students view approved resources"
ON public.study_resources
FOR SELECT
TO authenticated
USING (
    status = 'approved'
    AND (
        university_id IS NULL
        OR EXISTS (
            -- Correlate the role's university to the OUTER row's university.
            -- `university_id` must be explicitly qualified with the outer
            -- table: an unqualified name binds to user_roles (the innermost
            -- table that also has a university_id column), turning the
            -- predicate into the tautology `ur.university_id = ur.university_id`
            -- and leaking every university's approved resources to any user
            -- holding any role. Qualifying it preserves university isolation.
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.university_id = study_resources.university_id
        )
    )
);

COMMIT;

-- ============================================================================
-- VERIFICATION (run manually in Supabase SQL Editor after 0017)
-- ============================================================================
-- -- study_resources policy set should now be EXACTLY these eight:
-- --   SELECT: "Students view approved resources", "Admins view all resources"
-- --   INSERT: "Super admins insert resources",
-- --           "University admins insert own-university resources"
-- --   UPDATE: "Super admins update resources",
-- --           "University admins update own-university resources"
-- --   DELETE: "Super admins delete resources",
-- --           "University admins delete own-university resources"
-- SELECT policy_name, cmd, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'study_resources'
-- ORDER BY cmd, policy_name;
--
-- -- Confirm the subject index is gone and category index remains:
-- SELECT indexname FROM pg_indexes
-- WHERE tablename = 'study_resources'
--   AND indexname IN ('idx_study_resources_subject','idx_study_resources_category');
--
-- -- Confirm 0015 grant present (required by "Students view approved resources"):
-- SELECT privilege_type FROM information_schema.table_privileges
-- WHERE table_schema='public' AND table_name='user_roles' AND grantee='authenticated';