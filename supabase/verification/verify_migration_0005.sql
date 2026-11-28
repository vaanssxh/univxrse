-- Univxrse — Migration 0005 Verification Script
-- Read-only verification for Profile Auto-Creation trigger
-- Run in Supabase Dashboard → SQL Editor AFTER applying migration 0005
-- All queries are SELECT only — no DDL/DML

-- ============================================================================
-- SECTION 1: TRIGGER EXISTENCE AND STATUS
-- ============================================================================

SELECT
    'SECTION 1: Trigger Existence' AS section,
    COALESCE(tgname, 'NOT FOUND') AS trigger_name,
    COALESCE(tgenabled = 'O', false) AS is_enabled,
    COALESCE(tgfoid::regproc::text, 'NOT FOUND') AS function_name,
    COALESCE(tgrelid::regclass::text, 'NOT FOUND') AS table_name,
    CASE
        WHEN tgname = 'on_auth_user_created'
         AND tgrelid = 'auth.users'::regclass
         AND tgenabled = 'O' THEN 'PASS'
        ELSE 'FAIL'
    END AS verification_result
FROM pg_trigger
WHERE tgname = 'on_auth_user_created'
  AND tgrelid = 'auth.users'::regclass
UNION ALL
SELECT
    'SECTION 1: Trigger Existence' AS section,
    'NOT FOUND' AS trigger_name,
    false AS is_enabled,
    'NOT FOUND' AS function_name,
    'NOT FOUND' AS table_name,
    'FAIL' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'on_auth_user_created'
      AND tgrelid = 'auth.users'::regclass
);

-- ============================================================================
-- SECTION 2: FUNCTION SECURITY CONFIGURATION
-- ============================================================================

SELECT
    'SECTION 2: Function Security Config' AS section,
    proname AS function_name,
    pg_get_function_identity_arguments(oid) AS arguments,
    prosecdef AS is_security_definer,
    CASE WHEN prosecdef THEN 'SECURITY DEFINER' ELSE 'SECURITY INVOKER' END AS security_type,
    proconfig AS configuration,
    CASE
        WHEN prosecdef = true
         AND proconfig IS NOT NULL
         AND EXISTS (
             SELECT 1 FROM pg_options_to_table(proconfig)
             WHERE option_name = 'search_path' AND option_value = ''
         ) THEN 'PASS'
        ELSE 'FAIL'
    END AS verification_result
FROM pg_proc
WHERE proname = 'handle_new_user_profile'
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 2: Function Security Config' AS section,
    'NOT FOUND' AS function_name,
    'NOT FOUND' AS arguments,
    false AS is_security_definer,
    'NOT FOUND' AS security_type,
    NULL AS configuration,
    'FAIL' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- ============================================================================
-- SECTION 3: FUNCTION SIGNATURE (ZERO ARGUMENTS)
-- ============================================================================

SELECT
    'SECTION 3: Function Signature' AS section,
    proname AS function_name,
    pg_get_function_identity_arguments(oid) AS arguments,
    pg_get_function_arguments(oid) AS full_arguments,
    CASE
        WHEN pg_get_function_identity_arguments(oid) = '' THEN 'PASS'
        ELSE 'FAIL'
    END AS verification_result
FROM pg_proc
WHERE proname = 'handle_new_user_profile'
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 3: Function Signature' AS section,
    'NOT FOUND' AS function_name,
    'NOT FOUND' AS arguments,
    'NOT FOUND' AS full_arguments,
    'FAIL' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- ============================================================================
-- SECTION 4: EXECUTE PRIVILEGES (REVOKED FROM PUBLIC, NOT GRANTED TO AUTHENTICATED)
-- ============================================================================

-- Check for any EXECUTE grants on the function
SELECT
    'SECTION 4: Execute Privileges' AS section,
    routine_name AS function_name,
    grantee,
    privilege_type,
    CASE
        WHEN grantee = 'PUBLIC' AND privilege_type = 'EXECUTE' THEN 'FAIL: PUBLIC has EXECUTE'
        WHEN grantee = 'authenticated' AND privilege_type = 'EXECUTE' THEN 'FAIL: authenticated has EXECUTE'
        ELSE 'INFO'
    END AS verification_result
FROM information_schema.routine_privileges
WHERE routine_schema = 'public'
  AND routine_name = 'handle_new_user_profile'
UNION ALL
-- Summary PASS/FAIL
SELECT
    'SECTION 4: Execute Privileges' AS section,
    'SUMMARY' AS function_name,
    '' AS grantee,
    '' AS privilege_type,
    CASE
        WHEN EXISTS (
            SELECT 1 FROM information_schema.routine_privileges
            WHERE routine_schema = 'public'
              AND routine_name = 'handle_new_user_profile'
              AND grantee IN ('PUBLIC', 'authenticated')
              AND privilege_type = 'EXECUTE'
        ) THEN 'FAIL: Unexpected EXECUTE grant exists'
        ELSE 'PASS: No EXECUTE grants to PUBLIC or authenticated'
    END AS verification_result
WHERE EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
)
UNION ALL
SELECT
    'SECTION 4: Execute Privileges' AS section,
    'NOT FOUND' AS function_name,
    '' AS grantee,
    '' AS privilege_type,
    'FAIL: Function does not exist' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- ============================================================================
-- SECTION 5: EXISTING PROFILES COUNT (INFORMATIONAL ONLY)
-- ============================================================================

SELECT
    'SECTION 5: Existing Profiles Count' AS section,
    count(*) AS total_profiles,
    'INFO: ' || count(*) || ' profiles exist after migration (informational)' AS verification_result
FROM public.profiles;

-- ============================================================================
-- SECTION 6: NO DUPLICATE PROFILE IDs
-- ============================================================================

SELECT
    'SECTION 6: No Duplicate Profile IDs' AS section,
    id,
    count(*) AS duplicate_count
FROM public.profiles
GROUP BY id
HAVING count(*) > 1;

-- Summary row for Section 6
SELECT
    'SECTION 6: No Duplicate Profile IDs' AS section,
    CASE
        WHEN NOT EXISTS (
            SELECT 1 FROM public.profiles GROUP BY id HAVING count(*) > 1
        ) THEN 'PASS: No duplicate profile IDs'
        ELSE 'FAIL: Duplicate profile IDs found'
    END AS verification_result;

-- ============================================================================
-- SECTION 6B: NO DUPLICATE USERNAMES
-- ============================================================================

SELECT
    'SECTION 6B: No Duplicate Usernames' AS section,
    username,
    count(*) AS duplicate_count
FROM public.profiles
WHERE username IS NOT NULL
GROUP BY username
HAVING count(*) > 1;

-- Summary row for Section 6B
SELECT
    'SECTION 6B: No Duplicate Usernames' AS section,
    CASE
        WHEN NOT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE username IS NOT NULL
            GROUP BY username HAVING count(*) > 1
        ) THEN 'PASS: No duplicate usernames'
        ELSE 'FAIL: Duplicate usernames found'
    END AS verification_result;

-- ============================================================================
-- SECTION 7: FUNCTION SOURCE CODE AND SECURITY PROPERTIES
-- ============================================================================

-- 7A: Source code patterns (checked in prosrc)
SELECT
    'SECTION 7A: Function Source Patterns' AS section,
    CASE
        WHEN prosrc ILIKE '%raw_user_meta_data%' THEN 'PASS'
        ELSE 'FAIL'
    END AS google_metadata_check,
    CASE
        WHEN prosrc ILIKE '%ON CONFLICT (id) DO NOTHING%' THEN 'PASS'
        ELSE 'FAIL'
    END AS on_conflict_id_check,
    CASE
        WHEN prosrc ILIKE '%GET DIAGNOSTICS%ROW_COUNT%' THEN 'PASS'
        ELSE 'FAIL'
    END AS retry_logic_check
FROM pg_proc
WHERE proname = 'handle_new_user_profile'
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 7A: Function Source Patterns' AS section,
    'FAIL: Function not found' AS google_metadata_check,
    'FAIL: Function not found' AS on_conflict_id_check,
    'FAIL: Function not found' AS retry_logic_check
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- 7B: SECURITY DEFINER (checked via pg_proc.prosecdef)
SELECT
    'SECTION 7B: Security Definer Property' AS section,
    prosecdef AS is_security_definer,
    CASE WHEN prosecdef THEN 'PASS: Function is SECURITY DEFINER' ELSE 'FAIL: Function is not SECURITY DEFINER' END AS verification_result
FROM pg_proc
WHERE proname = 'handle_new_user_profile'
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 7B: Security Definer Property' AS section,
    false AS is_security_definer,
    'FAIL: Function not found' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- 7C: search_path configuration (checked via pg_proc.proconfig)
-- PostgreSQL stores SET search_path = '' as proconfig = '{search_path=}' (text array with one element)
-- Use pg_options_to_table to verify the search_path option is explicitly set to empty string
SELECT
    'SECTION 7C: Search Path Configuration' AS section,
    proconfig AS configuration,
    CASE
        WHEN proconfig IS NOT NULL
         AND EXISTS (
             SELECT 1 FROM pg_options_to_table(proconfig)
             WHERE option_name = 'search_path' AND option_value = ''
         ) THEN 'PASS: Empty search_path explicitly set'
        ELSE 'FAIL: search_path not explicitly empty or not configured'
    END AS verification_result
FROM pg_proc
WHERE proname = 'handle_new_user_profile'
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 7C: Search Path Configuration' AS section,
    NULL AS configuration,
    'FAIL: Function not found' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- 7D: Function ownership (checked via pg_proc.proowner joined to pg_roles)
SELECT
    'SECTION 7D: Function Ownership' AS section,
    rolname AS owner,
    CASE
        WHEN rolname = 'postgres' THEN 'PASS: Function owner is postgres (superuser)'
        ELSE 'FAIL: Function owner is ' || rolname || ' (expected postgres)'
    END AS verification_result
FROM pg_proc p
JOIN pg_roles r ON p.proowner = r.oid
WHERE proname = 'handle_new_user_profile'
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 7D: Function Ownership' AS section,
    'NOT FOUND' AS owner,
    'FAIL: Function not found' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- ============================================================================
-- SECTION 8: TRIGGER BITMASK VERIFICATION
-- ============================================================================
-- pg_trigger.tgtype bitmask:
--   bit 0 (1): FOR EACH ROW
--   bit 1 (2): AFTER (0 = BEFORE)
--   bit 2 (4): INSERT
--   bit 3 (8): DELETE
--   bit 4 (16): UPDATE
--   bit 5 (32): TRUNCATE

SELECT
    'SECTION 8: Trigger Bitmask Verification' AS section,
    tgname AS trigger_name,
    tgtype AS bitmask,
    CASE WHEN (tgtype & 2) = 0 THEN 'PASS: AFTER trigger' ELSE 'FAIL: Not AFTER trigger' END AS timing_check,
    CASE WHEN (tgtype & 1) = 1 THEN 'PASS: FOR EACH ROW' ELSE 'FAIL: Not FOR EACH ROW' END AS level_check,
    CASE WHEN (tgtype & 4) = 4 THEN 'PASS: Fires on INSERT' ELSE 'FAIL: Does not fire on INSERT' END AS event_check
FROM pg_trigger
WHERE tgname = 'on_auth_user_created'
  AND tgrelid = 'auth.users'::regclass
UNION ALL
SELECT
    'SECTION 8: Trigger Bitmask Verification' AS section,
    'NOT FOUND' AS trigger_name,
    NULL AS bitmask,
    'FAIL: Trigger not found' AS timing_check,
    'FAIL: Trigger not found' AS level_check,
    'FAIL: Trigger not found' AS event_check
WHERE NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'on_auth_user_created'
      AND tgrelid = 'auth.users'::regclass
);

-- ============================================================================
-- SECTION 9: RLS POLICY COMPATIBILITY ON public.profiles
-- ============================================================================
-- PostgreSQL policy command codes: r=SELECT, a=INSERT, w=UPDATE, d=DELETE

-- 9A: Verify RLS is enabled on profiles
SELECT
    'SECTION 9A: RLS Enabled on profiles' AS section,
    relname AS table_name,
    relrowsecurity AS rls_enabled,
    CASE
        WHEN relrowsecurity = true THEN 'PASS: RLS is enabled'
        ELSE 'FAIL: RLS is not enabled'
    END AS verification_result
FROM pg_class
WHERE relname = 'profiles'
  AND relnamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 9A: RLS Enabled on profiles' AS section,
    'NOT FOUND' AS table_name,
    false AS rls_enabled,
    'FAIL: Table not found' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE relname = 'profiles'
      AND relnamespace = 'public'::regnamespace
);

-- 9B: Policy details with verification
SELECT
    'SECTION 9B: RLS Policy Details' AS section,
    polname AS policy_name,
    polrelid::regclass AS table_name,
    polcmd AS command_code,
    CASE polcmd
        WHEN 'r' THEN 'SELECT'
        WHEN 'a' THEN 'INSERT'
        WHEN 'w' THEN 'UPDATE'
        WHEN 'd' THEN 'DELETE'
        WHEN '*' THEN 'ALL'
        ELSE 'UNKNOWN'
    END AS command_type,
    polpermissive AS permissive,
    pg_get_expr(polqual, polrelid) AS using_expression,
    pg_get_expr(polwithcheck, polrelid) AS with_check_expression,
    CASE
        WHEN polcmd = 'r' AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%' THEN 'PASS: SELECT uses id = auth.uid()'
        WHEN polcmd = 'a' AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%' THEN 'PASS: INSERT uses id = auth.uid()'
        WHEN polcmd = 'w'
         AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%'
         AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%' THEN 'PASS: UPDATE uses id = auth.uid()'
        ELSE 'INFO: Policy exists but expression differs from expected pattern'
    END AS verification_result
FROM pg_policy
WHERE polrelid = 'public.profiles'::regclass
UNION ALL
-- Summary check: ensure all three required policies exist
SELECT
    'SECTION 9B: RLS Policy Details' AS section,
    'SUMMARY' AS policy_name,
    'public.profiles'::regclass AS table_name,
    '' AS command_code,
    '' AS command_type,
    NULL AS permissive,
    '' AS using_expression,
    '' AS with_check_expression,
    CASE
        WHEN EXISTS (
            SELECT 1 FROM pg_policy
            WHERE polrelid = 'public.profiles'::regclass
              AND polcmd = 'r'
              AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%'
        )
         AND EXISTS (
            SELECT 1 FROM pg_policy
            WHERE polrelid = 'public.profiles'::regclass
              AND polcmd = 'a'
              AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%'
        )
         AND EXISTS (
            SELECT 1 FROM pg_policy
            WHERE polrelid = 'public.profiles'::regclass
              AND polcmd = 'w'
              AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%'
              AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%'
        ) THEN 'PASS: All three required policies (SELECT, INSERT, UPDATE) exist with correct expressions'
        ELSE 'FAIL: One or more required policies missing or incorrect'
    END AS verification_result
WHERE EXISTS (
    SELECT 1 FROM pg_class
    WHERE relname = 'profiles'
      AND relnamespace = 'public'::regnamespace
);

-- ============================================================================
-- SECTION 10: FUNCTION OWNERSHIP AND FORCE RLS STATUS
-- ============================================================================

-- 10A: Function ownership
SELECT
    'SECTION 10A: Function Ownership' AS section,
    proname AS function_name,
    rolname AS owner,
    CASE
        WHEN rolname = 'postgres' THEN 'PASS: Function owner is postgres (superuser)'
        ELSE 'FAIL: Function owner is ' || rolname || ' (expected postgres)'
    END AS verification_result
FROM pg_proc p
JOIN pg_roles r ON p.proowner = r.oid
WHERE proname = 'handle_new_user_profile'
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 10A: Function Ownership' AS section,
    'NOT FOUND' AS function_name,
    'NOT FOUND' AS owner,
    'FAIL: Function not found' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
);

-- 10B: FORCE ROW LEVEL SECURITY status on profiles
SELECT
    'SECTION 10B: Profiles FORCE ROW LEVEL SECURITY' AS section,
    relname AS table_name,
    relforcerowsecurity AS force_rls_enabled,
    CASE
        WHEN relforcerowsecurity = false THEN 'PASS: FORCE RLS is disabled (required for trigger to work)'
        ELSE 'FAIL: FORCE RLS is enabled — trigger INSERT will fail because auth.uid() is NULL in trigger context'
    END AS verification_result
FROM pg_class
WHERE relname = 'profiles'
  AND relnamespace = 'public'::regnamespace
UNION ALL
SELECT
    'SECTION 10B: Profiles FORCE ROW LEVEL SECURITY' AS section,
    'NOT FOUND' AS table_name,
    NULL AS force_rls_enabled,
    'FAIL: Table not found' AS verification_result
WHERE NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE relname = 'profiles'
      AND relnamespace = 'public'::regnamespace
);

-- ============================================================================
-- SECTION 11: SUMMARY
-- ============================================================================

SELECT
    'SECTION 11: Verification Summary' AS section,
    'Automated PASS/FAIL checks completed above.' AS note,
    'Review each section individually for PASS/FAIL results.' AS guidance,
    'Informational sections (e.g., Section 5) are marked INFO and do not affect pass/fail.' AS info_note,
    'Migration 0005 is READY FOR FINAL SECURITY REVIEW only if all required checks show PASS.' AS verdict;