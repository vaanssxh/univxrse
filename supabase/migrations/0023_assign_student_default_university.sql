-- Univxrse Database Schema — Migration 0023
-- Student Registration with Per-User Advisory Lock
--
-- Run in Supabase SQL Editor with the service_role / postgres token (manual
-- step; this file is NOT auto-applied anywhere). The whole DDL block is
-- wrapped in a single transaction so function creation and the privilege
-- revocation/grant are applied atomically.
-- Run AFTER 0001_initial_schema.sql, 0002_rls_policies.sql, 0003_seed_data.sql,
-- 0004_security_function_hardening.sql, 0010_remove_moderator_role.sql,
-- 0015_rls_table_grants_user_roles.sql.

-- ----------------------------------------------------------------------------
-- CONCURRENCY MODEL (e234 requirements):
--   This migration introduces one SECURITY DEFINER function with a
--   per-user transaction-level advisory lock. The lock key is
--   hashtext-based, derived from the target user's UUID, so concurrent
--   requests for the same user serialize through it.
--
--   PARTICIPATING CODE PATHS (acquire the lock):
--     1. assign_student_default_university()  — student self-registration
--        Called from: src/app/api/student-register/route.ts
--        Lock key: hashtext(auth.uid::text)  [caller = the acting user]
--
--   NON-PARTICIPATING CODE PATHS (bypass the lock, still governed by RLS):
--     2. Direct SUPER-ADMIN INSERT/UPDATE/DELETE on public.user_roles
--        via RLS policies: "Super admins can assign/update/delete roles"
--        These bypass the advisory lock entirely and are governed by RLS
--        policies only. This is an intentional design boundary — full lock
--        participation requires all role-writing code paths to use the hardened
--        functions. See "Gap Analysis" below.
--
--   GAP ANALYSIS:
--     assign_student_default_university() rejects ANY caller who already holds
--     a user_roles row. Therefore, through this function, the system enforces
--     one role per user. However, the database unique index idx_user_roles_unique
--     (user_id, university_id, role) is full (non-partial) and permits multiple
--     roles per user per university by design (e.g., student + another role at
--     the same university). The function's existing-role guard is a separate
--     application-level invariant from the index's multi-role permission. This
--     design explicitly documents the distinction between the function-enforced
--     "one role" rule and the index's "multiple roles allowed" design.

-- ----------------------------------------------------------------------------
-- ATOMIC APPLICATION (correction 4): the CREATE/COMMENT/REVOKE/GRANT below are
-- grouped in one transaction. PostgreSQL applies DDL transactionally, so if
-- any statement fails, the whole block rolls back and the database is left
-- unchanged. Nothing here modifies existing rows — it only creates one
-- function and sets its EXECUTE grants.
--
-- Rollback (if ever needed): DROP FUNCTION public.assign_student_default_university();
--   This removes only the new function; it does not touch user_roles data or
--   any table schema.
--
BEGIN;

-- ----------------------------------------------------------------------------
-- 1. assign_student_default_university()
--    Self-service student registration: assigns role='student' at JG University
--    for the authenticated caller, IF the caller has no existing user_roles row.
--    Acquires per-user transaction-level advisory lock; serializes per-user access
--    within this RPC. Rejects any user who already has a role row, preserving
--    the "one role per user" invariant through this code path.
--
CREATE OR REPLACE FUNCTION public.assign_student_default_university()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller uuid;
  jg_univ uuid;
  row_count integer;
BEGIN
  caller := auth.uid();
  IF caller IS NULL THEN
    RAISE EXCEPTION 'auth required';
  END IF;

  -- Acquire a transaction-level advisory lock keyed to the caller's UUID.
  -- This serializes per-user access, eliminating the race window between the
  -- existing-role check and the INSERT. Other calls for this user will block
  -- until the lock is released.
  --
  -- IMPORTANT: This lock ONLY protects operations within this RPC. Super-admin
  -- operations that bypass this RPC (direct SQL, admin API routes) are outside
  -- its scope and are governed by RLS policies exclusively (see gap analysis).
  PERFORM pg_advisory_xact_lock(hashtext(caller::text));

  -- Reject ANY caller who already holds a role row. Existing assignments
  -- (including any admin role) are preserved; no overwrite, no escalation.
  -- This check is inside the advisory lock, so concurrent calls for the same
  -- user are serialized. Enforces the "one role per user" invariant through
  -- this code path, even though the unique index idx_user_roles_unique permits
  -- multiple roles per user per university by design.
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = caller) THEN
    RETURN 'already_has_role';
  END IF;

  -- Resolve JG University by its seeded UUID; must be active.
  SELECT id INTO jg_univ
  FROM public.universities
  WHERE id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
    AND is_active = true
  LIMIT 1;
  IF jg_univ IS NULL THEN
    RAISE EXCEPTION 'JG University not found or inactive';
  END IF;

  -- Idempotent, duplicate-safe insert. The full unique index
  -- idx_user_roles_unique (user_id, university_id, role) makes ON CONFLICT
  -- legal and guarantees no concurrent duplicate can be created.
  INSERT INTO public.user_roles (user_id, university_id, role)
  VALUES (caller, jg_univ, 'student')
  ON CONFLICT (user_id, university_id, role) DO NOTHING;
  GET DIAGNOSTICS row_count = ROW_COUNT;

  IF row_count = 0 THEN
    -- A concurrent request already created this exact assignment.
    RETURN 'already_has_role';
  END IF;

  RETURN 'registered';
END;
$$;

COMMENT ON FUNCTION public.assign_student_default_university()
IS 'SECURITY DEFINER: Explicit self-service student registration for e234.
No arguments — caller derived from auth.uid().
Transaction-level advisory lock keyed to caller UUID serializes per-user
access inside this RPC only.
Does NOT protect against super-admin operations outside the RPC — those are
governed by RLS policies.
Rejects any user who already holds a role, enforcing the "one role per user"
invariant through this code path. Resolves JG University by seeded UUID
(must be active), and inserts idempotently via ON CONFLICT DO NOTHING.
Returns ''registered'' or ''already_has_role''.
No caller-supplied user_id, no UPDATE/DELETE.
Hash-based lock key: collisions cause unnecessary serialization, not incorrect
results.
Owner must be a trusted privileged role (typically postgres), never
authenticated/anon — see the SECURITY DEFINER OWNER VERIFICATION section.
No base-table privileges are granted or changed.';

-- ----------------------------------------------------------------------------
-- 2. Execute grants — follow the 0004/0010 pattern exactly
--
-- SECURITY DEFINER functions default to EXECUTE for PUBLIC. Restrict to
-- authenticated only. No anon grant; service_role/postgres bypass RLS anyway
-- and need no grant. No base-table privileges are granted or altered here.

REVOKE EXECUTE ON FUNCTION public.assign_student_default_university() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_student_default_university() TO authenticated;

COMMIT;

-- ----------------------------------------------------------------------------
-- 3. SECURITY DEFINER OWNER VERIFICATION (correction 3)
--
-- A SECURITY DEFINER function executes with the privileges of its OWNER, not
-- the caller. Therefore the owner must be a trusted privileged database role
-- (in Supabase this is typically `postgres`, the superuser the SQL Editor and
-- dashboard act as). It must NEVER be `authenticated` (the app's user-facing
-- role) or `anon` — a function owned by `authenticated` would run with only
-- that role's low privileges, which defeats the design and widens risk.
--
-- How to verify (read-only, after applying):
--   In psql:
--       \df+ public.assign_student_default_university
--   Read the "Owner:" line. Expected: `postgres` (or your trusted DB
--   superuser). It must NOT read `authenticated` or `anon`.
--
--   In the Supabase Dashboard: Database -> Functions ->
--   assign_student_default_university -> Owner. Same expectation.
--
--   Confirm it is a superuser / trusted role, not the low-privilege app role:
--     SELECT r.rolname, r.rolsuper, r.rolcanlogin
--     FROM pg_roles r
--     WHERE r.rolname = COALESCE(
--       (SELECT get_object_description(
--          (SELECT oid FROM pg_proc
--           WHERE proname = 'assign_student_default_university'
--             AND pronamespace = 'public'::regnamespace)
--         ),
--       'postgres'
--     );
--   (In Supabase the SQL Editor already runs as `postgres`, so a function
--   created there is owned by `postgres` by default; the check above is a
--   guard, not a source of truth. The `\df+` Owner line is authoritative.)
--
-- Why the function still works as the authenticated user calls it:
--   It is SECURITY DEFINER owned by postgres, so the INSERT runs with
--   postgres privileges. `SET search_path = ''` prevents search_path
--   hijacking, and the function performs a single, scoped, idempotent INSERT
--   keyed to auth.uid() with no caller-supplied identifiers and no dynamic
--   SQL. The caller only needs EXECUTE (granted to authenticated above).

-- ----------------------------------------------------------------------------
-- 4. PREFLIGHT + POSTFLIGHT CHECKLIST (exact, production-safe, read-only)
--
-- RUN ALL "PRE-APPLY" CHECKS BEFORE applying 0023. If any expectation fails,
-- stop and do not apply.
--
-- PRE-APPLY (state that must already be true):
--   P1. Prerequisite migrations applied: 0001, 0002, 0003, 0004, 0010, 0015.
--       - public.has_role() helper function exists            (0004)
--       - public.user_roles table + index on (user_id, university_id, role) (0001)
--       - moderator role is gone (0010); role CHECK allows
--         student/university_admin/super_admin                  (0010)
--       - SELECT on public.user_roles granted to authenticated (0015)
--   P2. JG University exists and is active:
--        SELECT id, name, is_active FROM public.universities
--        WHERE id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
--       Expect: exactly one row, is_active = true.
--   P3. Existing super-admin record is intact (must NOT be touched by this
--       migration, and is the invariant to preserve):
--        SELECT user_id, university_id, role FROM public.user_roles
--        WHERE role = 'super_admin';
--       Expect: one row with university_id IS NULL, role = 'super_admin'.
--   P4. No pre-existing student rows that this would act on (production
--       expected to have 0 students):
--        SELECT count(*) FROM public.user_roles WHERE role = 'student';
--   P5. Record the current RLS policy set on user_roles so post-apply you can
--       confirm it is unchanged:
--        SELECT policyname, cmd FROM pg_policies
--        WHERE schemaname = 'public' AND tablename = 'user_roles'
--        ORDER BY policyname;
--   P6. Confirm the unique index is non-partial (no WHERE clause):
--        SELECT indexname, indexdef FROM pg_indexes
--        WHERE schemaname = 'public' AND tablename = 'user_roles';
--       Expect a unique index over (user_id, university_id, role) with no
--       WHERE clause.
--
-- POST-APPLY (verify after running the BEGIN/.../COMMIT block above):
--   A1. Function created with no arguments and secdef=true:
--        SELECT proname, pg_get_function_identity_arguments(oid) AS args,
--               prosecdef, proowner
--        FROM pg_proc
--        WHERE pronamespace = 'public'::regnamespace
--          AND proname = 'assign_student_default_university';
--       Expect: args = '' (no arguments), prosecdef = true.
--   A2. Owner is a trusted role (postgres), never authenticated/anon:
--        \df+ public.assign_student_default_university   -> check "Owner:"
--   A3. EXECUTE granted to authenticated, not to anon:
--        SELECT has_function_privilege('authenticated',
--                 'public.assign_student_default_university()', 'EXECUTE') AS auth_can,
--               has_function_privilege('anon',
--                 'public.assign_student_default_university()', 'EXECUTE') AS anon_can;
--       Expect: auth_can = true, anon_can = false.
--   A4. RLS policy set on user_roles is UNCHANGED (diff against P5).
--   A5. super-admin record unchanged (re-run P3).
--   A6. No new base-table privileges on user_roles (INSERT/UPDATE/DELETE
--       still super_admin-only; only SELECT granted to authenticated, per 0015).
--
-- ----------------------------------------------------------------------------
-- 5. TEST PROCEDURES (application-based — correction 2)
--
-- IMPORTANT: The student registration RPC CANNOT be exercised as a student
-- from a service_role / postgres SQL Editor session. auth.uid() returns the
-- Supabase Auth user bound to the session's JWT; in a bare service_role or
-- postgres psql/SQL Editor session there is no such user, so auth.uid() is
-- NULL and the function raises 'auth required'. A service_role session does
-- NOT represent an authenticated student — do not use it to test the
-- registration path.
--
-- The registration RPC must therefore be tested THROUGH the application, with
-- a real authenticated student session (Google OAuth sign-in -> the app's
-- Supabase client -> POST /api/student-register):
--
-- TEST A (concurrency): two simultaneous registrations for the SAME student.
--   - Sign in as a real Google account that has NO user_roles row.
--   - Fire two concurrent POST /api/student-register requests from the same
--     authenticated session (e.g., open two browser tabs and click the
--     "Register as Student" button in both near-simultaneously, or issue two
--     parallel fetch calls).
--   - Expect exactly one response with already_registered=false ("registered")
--     and the other with already_registered=true ("already_has_role"). The
--     per-user advisory lock + existing-role guard + ON CONFLICT DO NOTHING
--     guarantee no duplicate row.
--
-- TEST B (idempotency / repeated): from the same signed-in student, click
--   "Register as Student" again. Expect already_has_role ("already_has_role"
--   / already_registered=true), with the existing row unchanged.
--
-- TEST C (existing roles preserved): sign in as an account that ALREADY holds
--   a role (student, university_admin, or super_admin). The CTA is hidden for
--   any user with a role, but a direct POST /api/student-register returns
--   already_registered=true and does not modify the existing assignment.
--
-- TEST D (unauthenticated): call POST /api/student-register with no session.
--   Expect HTTP 401 {"error":"Authentication required"}.
--
-- TEST E (JG missing/inactive — OPTIONAL, destructive; do NOT run against
--   production without a rollback plan): temporarily set JG University's
--   is_active=false, call the RPC through the app, expect the 404 path
--   "JG University not found — contact an administrator", then restore
--   is_active=true. Only run this in a disposable/staging database.
--
-- ----------------------------------------------------------------------------
-- End of migration 0023
--
-- Co-Authored-By: Claude Code <noreply@anthropic.com>
