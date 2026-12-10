-- =============================================================================
-- Univxrse — READ-ONLY DIAGNOSTIC for "PDF uploads succeed, but uploaded PDFs
-- do not appear in the student-facing resource library."
--
-- IMPORTANT:
--   * This file contains ONLY read-only SELECT / SHOW statements. It creates
--     nothing, drops nothing, and modifies no data. It is NOT a migration.
--   * It was prepared locally to guide the user in diagnosing the production
--     database. It has NOT been executed.
--   * Per task §7, do NOT run production SQL / migrations without explicit
--     user approval. Run these queries in the Supabase Dashboard SQL Editor
--     (service_role) only with the user's approval.
--
-- The symptom has a chain of required conditions. A PDF is invisible to a
-- student when ANY link in this chain is broken:
--   C1. study_resources has base-table SELECT granted to `authenticated`
--       (0021). Without it, the REST query 42501s before RLS even runs.
--   C2. RLS is ENABLED on study_resources (0019). If RLS is off, the
--       authenticated role would see ALL rows — but the student query also
--       adds an application-level status filter (see C5).
--   C3. The student SELECT policy "Students view approved resources"
--       (0017/0020) is present and matches.
--   C4. That policy's subquery needs SELECT on user_roles granted to
--       `authenticated` (0015). Missing => Postgres error inside the policy
--       => the policy never matches => student sees nothing.
--   C5. The resource row's status must be 'approved'. Uploads default to
--       'pending'; the admin must tick "publish" (or PUT the status) for it
--       to become 'approved'. A pending row is invisible BY DESIGN.
--   C6. The student must hold a user_roles row (role='student',
--       university_id = the resource's university). Before 0023, the only way
--       to get one was the student-register RPC; otherwise the student has no
--       role row and the policy's EXISTS is false for them.
--   C7. The resource's storage_path / file_path must reference a real object
--       in the private `study-resources` bucket, and the student must be able
--       to get a signed URL (storage.objects SELECT policy for study-resources
--       from 0018). Missing/broken here => the row is visible but the PDF will
--       not download.
--
-- Announcements work while PDFs do not because announcement student
-- visibility is STATUS-ONLY ("Published announcements are viewable" TO
-- anon + authenticated, status='published') with NO role-row dependency,
-- whereas study_resources visibility is ROLE-LINKED (approved + user_roles
-- EXISTS). That asymmetry is the key to the symptom.
--
-- Run every section. For each, note PASS/FAIL and read the INTERPRETATION
-- at the bottom that maps a FAIL to the observed symptom.
-- =============================================================================


-- =============================================================================
-- SECTION A — Base-table privileges (C1, C4, C5-grant-on-universities)
-- PostgREST enforces base privileges BEFORE RLS. Any missing SELECT here is
-- the most common cause of "the admin API wrote the row, but the student
-- query fails / returns nothing."
-- =============================================================================

-- A1. SELECT on study_resources for authenticated (required by 0021) and
--     for anon (0021 also grants anon SELECT — the student page may be
--     queried while signed out; the RLS policy still gates the actual rows).
SELECT 'A1 study_resources SELECT' AS check,
       has_table_privilege('authenticated', 'public.study_resources', 'SELECT') AS authenticated_select,
       has_table_privilege('anon',            'public.study_resources', 'SELECT') AS anon_select
WHERE NOT (
    has_table_privilege('authenticated', 'public.study_resources', 'SELECT')
);
-- Expected: no rows (i.e. authenticated_select = true). If a row is returned
-- with authenticated_select = false => 0021 (or the study_resources portion of
-- it) was NOT applied in production. That alone breaks student reads.

-- A2. SELECT on user_roles for authenticated (required by 0015; needed by the
--     student policy subquery).
SELECT 'A2 user_roles SELECT' AS check,
       has_table_privilege('authenticated', 'public.user_roles', 'SELECT') AS authenticated_select
WHERE NOT has_table_privilege('authenticated', 'public.user_roles', 'SELECT');
-- Expected: no rows. A returned row => 0015 not applied => the student policy's
-- EXISTS subquery cannot run => policy never matches => no student rows.

-- A3. SELECT on universities for anon + authenticated (0022 — the admin form's
--     "fetch active universities" dropdown depends on this; matches the
--     "incomplete university selection" symptom).
SELECT 'A3 universities SELECT' AS check,
       has_table_privilege('anon',          'public.universities', 'SELECT') AS anon_select,
       has_table_privilege('authenticated', 'public.universities', 'SELECT') AS authenticated_select
WHERE NOT (
    has_table_privilege('anon',          'public.universities', 'SELECT') AND
    has_table_privilege('authenticated', 'public.universities', 'SELECT')
);
-- Expected: no rows. A returned row => 0022 not applied => the admin university
-- dropdown shows "Failed to load universities," explaining the incomplete
-- university-selection behavior observed in §2.

-- A4. Full grant snapshot for the three feature tables (informational diff).
--     Lists exactly which roles hold which privileges, so you can see what the
--     production state actually is versus what 0021 intended.
SELECT
    grantor,
    grantee,
    table_name,
    privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('study_resources', 'announcements', 'calendar_events', 'user_roles', 'universities')
ORDER BY table_name, grantee, privilege_type;


-- =============================================================================
-- SECTION B — RLS enablement (C2)
-- RLS must be ENABLED for row filtering to occur. In Supabase, raw-SQL
-- migrations do NOT auto-enable RLS on tables created/modified outside the
-- default pipeline; 0019 explicitly ALTERs the feature tables to ENABLE it.
-- =============================================================================

SELECT
    c.relname  AS table_name,
    c.relrowsecurity AS rls_enabled,
    c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('study_resources', 'announcements', 'calendar_events', 'user_roles', 'universities')
ORDER BY c.relname;
-- Expected: rls_enabled = true for all of study_resources, announcements,
-- calendar_events, user_roles. (universities typically has no RLS.) If
-- study_resources shows rls_enabled = false, 0019 was not applied: the student
-- read would either 42501 (if A1 also missing) or return every row — neither
-- matches "student sees nothing," so a false here usually means the whole
-- 0019/0020/0021 block has not been applied in production.


-- =============================================================================
-- SECTION C — Policy set on study_resources (C3)
-- Expect exactly the surviving set after 0017 + 0020:
--   SELECT  "Students view approved resources"   (role-linked, 0017)
--   SELECT  "Admins view all resources"          (0017/0020)
--   INSERT  "Super admins insert resources"      (0012, kept)
--   INSERT  "University admins insert own-university resources"
--   UPDATE  scoped pair (admin)
--   DELETE  scoped pair (admin)
-- =============================================================================

SELECT
    policyname,
    cmd,                 -- ALL / SELECT / INSERT / UPDATE / DELETE
    permissive,          -- 'permissive' = the OR-together semantics
    roles,               -- which grantee roles the policy applies to
    qual                -- the USING (SELECT) / WITH CHECK (write) expression
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'study_resources'
ORDER BY cmd, policyname;
-- INTERPRETATION:
--   * Missing "Students view approved resources" => 0017/0020 student reader
--     not applied => students never pass the SELECT policy => invisible.
--   * The SELECT policy's qual must contain a reference to public.user_roles
--     (the EXISTS subquery) AND be correlated to study_resources.university_id.
--     A qual that does NOT reference user_roles (an older, simpler def) means
--     the production policy predates the role-linking fix.
--   * If you see policies named like "Allow users to read own uploads" or
--     "Members can view university resources" that 0017 was supposed to drop,
--     the 0017 cleanup was not fully applied.


-- =============================================================================
-- SECTION D — Policy set on announcements (reference: the WORKING flow)
-- Compare D against C. The announcement SELECT policy "Published announcements
-- are viewable" is status-only and applies TO anon + authenticated, which is
-- why announcements reach students even when the student role chain is broken.
-- =============================================================================

SELECT policyname, cmd, permissive, roles, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'announcements'
ORDER BY cmd, policyname;
-- Expected SELECT policies: "Published announcements are viewable" (status-only,
-- TO anon + authenticated) and "Admins can view university announcements"
-- (0020). If the member-viewing policy "Members can view university
-- announcements" (0007) is STILL present, 0020's drop was not applied.

-- Calendar events, same shape (0009 + 0020):
SELECT policyname, cmd, permissive, roles, qual
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'calendar_events'
ORDER BY cmd, policyname;


-- =============================================================================
-- SECTION E — Storage layer (C7)
-- The PDF is a row in storage.objects under the private bucket `study-
-- resources`. A student who can SEE the study_resources row still needs a
-- storage.objects SELECT to build a signed URL; the admin download path and
-- the student download path both go through /api/study-resources/download
-- which calls supabase.storage.from('study-resources').createSignedUrl(...).
-- =============================================================================

-- E1. Bucket exists and is private.
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'study-resources';
-- Expected: exactly one row, public = false. (public = true would violate §7 —
-- a finding, not a fix to apply.) No row => the bucket was never created
-- (0012 not applied) and every upload would actually fail at the storage step,
-- contradicting "uploads succeed" — so a missing bucket is unlikely but check.

-- E2. storage.objects policies that touch the study-resources bucket.
SELECT
    policyname,
    cmd,
    permissive,
    roles,
    qual
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
ORDER BY cmd, policyname;
-- INTERPRETATION: Expect the 0018 set:
--   SELECT "Admins can access study-resource files" (super_admin OR scoped
--          university_admin EXISTS on study_resources.storage_path/file_path)
--   SELECT "Students can access approved study-resource files" (EXISTS record
--          status='approved' + university in caller's user_roles)
--   DELETE "Admins can delete study-resource files"
--   INSERT "Only admins can upload to study-resources"
-- Benign tolerated remnants from 0012 (own-folder "Allow authenticated
-- uploads"/"Allow users to read own uploads") may also be present. If the two
-- 0018 SELECT policies are MISSING, the student download's signed-URL call will
-- be denied even when the row is visible => "sees the item but can't download."


-- =============================================================================
-- SECTION F — Data-level read-only checks
-- These inspect actual rows. They reveal status and role-row conditions (C5,
-- C6) WITHOUT modifying anything.
-- =============================================================================

-- F1. Distribution of study_resources rows by status + university.
--     Tells you whether ANY 'approved' rows exist at all.
SELECT
    status,
    category,
    count(*) AS rows
FROM public.study_resources
GROUP BY status, category
ORDER BY status, category;
-- INTERPRETATION: If there are zero 'approved' rows (only 'pending'), the
-- uploads succeeded (rows + files exist) but were never published. That is the
-- C5 cause: "successful file upload" ≠ "published." The admin must publish
-- (or the record must be set to 'approved'). Do NOT silently approve pending
-- rows (§7).

-- F2. The sample uploaded records (most recent first): verify the path fields
--     are populated and consistent, and which university/status they carry.
SELECT
    id,
    university_id,
    status,
    category,
    title,
    file_path,
    storage_path,
    uploader_id,
    created_at
FROM public.study_resources
ORDER BY created_at DESC
LIMIT 20;
-- INTERPRETATION:
--   * file_path / storage_path both present and matching the
--     <uploader_id>/<ts>-<rand>.pdf pattern => storage wiring is correct.
--     Empty storage_path => the storage.objects row may not exist; check E1/E2
--     and the Storage tab for the key.
--   * university_id NULL on a row that is meant to be a JG resource => the
--     admin upload did not set the university; a student EXISTS policy would
--     never match NULL. (0017's policy does allow university_id IS NULL rows,
--     so NULL rows are visible to ALL students — verify this is intended.)

-- F3. Does the test student hold a role row at the resource's university?
--     (Replace <STUDENT_UUID> and the university UUID with real values.)
--     This directly tests C6.
SELECT
    ur.user_id,
    ur.role,
    ur.university_id,
    u.name AS university_name
FROM public.user_roles ur
LEFT JOIN public.universities u ON u.id = ur.university_id
WHERE ur.user_id = '<STUDENT_UUID>';
-- INTERPRETATION:
--   * No row at all => C6 broken: the student never ran the explicit
--     student-register flow (0023) and has no role, so the role-linked
--     policy's EXISTS is false => they see zero resources even though the
--     files and 'approved' rows exist. THIS is the most likely root cause of
--     "uploads succeed but students don't see them."
--   * A row exists but university_id differs from the resource's university_id
--     => cross-university isolation is working correctly (student should NOT see
--     it). Confirm the resource's university matches the student's.

-- F4. Join the two: which approved resources would be visible to the student?
--     (Mirrors the student policy's EXISTS logic.)
SELECT
    sr.id,
    sr.title,
    sr.status,
    sr.university_id,
    EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = '<STUDENT_UUID>'
          AND ur.university_id = sr.university_id
    ) AS student_university_match
FROM public.study_resources sr
WHERE sr.status = 'approved'
ORDER BY sr.created_at DESC
LIMIT 20;
-- INTERPRETATION: A row with status='approved' but student_university_match =
-- false will be invisible to that student BY DESIGN (university isolation).
-- All rows showing false while the student DOES hold a matching role row in F3
-- => a UUID mismatch or a policy/defect that the diagnostic above should catch.

-- F5. Count students who have registered at all (post-0023).
SELECT count(*) AS student_role_rows
FROM public.user_roles
WHERE role = 'student';
-- INTERPRETATION: If this is 0, no student has completed the explicit
-- registration, so NO student can see any role-linked resource yet. This
-- reconciles "PDFs uploaded by admin" with "not appearing in the student
-- library": the visibility gate (student role row) is the missing piece.


-- =============================================================================
-- INTERPRETATION SUMMARY — map a FAIL to the symptom
-- =============================================================================
--   A1 FAIL (no SELECT on study_resources for authenticated)
--        => REST read fails at the privilege layer (42501) before RLS.
--        => Symptom: student query returns nothing/errors. Fix path: apply 0021.
--   A2 FAIL (no SELECT on user_roles for authenticated)
--        => the student SELECT policy's subquery cannot run.
--        => Symptom: student sees nothing. Fix path: apply 0015.
--   A3 FAIL (no SELECT on universities)
--        => admin "fetch active universities" dropdown errors.
--        => Symptom: "incomplete university selection" in the admin forms.
--        => Fix path: apply 0022.
--   B FAIL (study_resources rls_enabled = false)
--        => 0019 not applied; combined with A1 missing, reads break entirely.
--   C FAIL ("Students view approved resources" absent or un-correlated)
--        => 0017/0020 student reader not applied; students never pass SELECT.
--   E2 FAIL (0018 student storage SELECT policy absent)
--        => rows visible but the student's signed-URL download is denied.
--   F1: zero 'approved' rows
--        => uploads worked but were never published (status 'pending').
--        => This is a WORKFLOW gap, not a code bug. Publish the resource.
--   F3/F5: student has no role row
--        => C6: student never ran the explicit registration (0023 RPC).
--        => This is the leading root cause: the role-linked visibility gate
--        has no matching student row, so even 'approved' JG resources are
--        invisible to the student.
--
-- MOST LIKELY COMBINATION FOR THE OBSERVED SYMPTOM:
--   The admin uploads create study_resources rows (often status='pending' unless
--   the publish box is ticked) AND the student has no user_roles row (has not
--   completed the explicit student-register flow). Either one alone hides the
--   resource from students; both together guarantee it. Announcements are
--   unaffected because their student visibility is status-only and needs no
--   role row. Confirm with F1 (approved?), F3/F5 (student role row?), then
--   reconcile any missing base grants/policies (A1/A2/A3, B, C, E2) by
--   applying the corresponding migrations (0015/0017/0018/0019/0020/0021/0022)
--   in the Supabase Dashboard — with the user's explicit approval (§7).
