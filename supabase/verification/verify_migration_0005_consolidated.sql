-- Univxrse — Migration 0005 Consolidated Verification Script
-- Read-only verification for Profile Auto-Creation trigger
-- Run in Supabase Dashboard → SQL Editor AFTER applying migration 0005
-- Single query returning one row per check with columns: section, check_name, status, details
-- All queries are SELECT only — no DDL/DML

WITH
-- Section 1: Trigger Existence
trigger_checks AS (
    SELECT
        'Trigger Existence' AS section,
        'Trigger exists on auth.users' AS check_name,
        CASE
            WHEN tgname = 'on_auth_user_created'
                 AND tgrelid = 'auth.users'::regclass
                 AND tgenabled = 'O' THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN tgname IS NULL THEN 'Trigger "on_auth_user_created" not found on auth.users'
            WHEN tgrelid <> 'auth.users'::regclass THEN 'Trigger exists but on wrong table: ' || tgrelid::regclass::text
            WHEN tgenabled <> 'O' THEN 'Trigger exists but is disabled (tgenabled = ' || tgenabled::text || ')'
            ELSE 'Trigger "on_auth_user_created" exists, enabled, on auth.users'
        END AS details
    FROM pg_trigger
    WHERE tgname = 'on_auth_user_created'
      AND tgrelid = 'auth.users'::regclass
    UNION ALL
    SELECT
        'Trigger Existence' AS section,
        'Trigger exists on auth.users' AS check_name,
        'FAIL' AS status,
        'Trigger "on_auth_user_created" not found on auth.users' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'on_auth_user_created'
          AND tgrelid = 'auth.users'::regclass
    )
),

-- Section 2: Function Security Configuration
function_security AS (
    SELECT
        'Function Security Config' AS section,
        'SECURITY DEFINER with empty search_path' AS check_name,
        CASE
            WHEN prosecdef = true
                 AND proconfig IS NOT NULL
                 AND EXISTS (
                     SELECT 1 FROM pg_options_to_table(proconfig)
                     WHERE option_name = 'search_path' AND option_value = '""'
                 ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN prosecdef = false THEN 'Function is SECURITY INVOKER (expected SECURITY DEFINER)'
            WHEN proconfig IS NULL THEN 'Function has no configuration (search_path not explicitly set)'
            WHEN NOT EXISTS (
                SELECT 1 FROM pg_options_to_table(proconfig)
                WHERE option_name = 'search_path' AND option_value = '""'
            ) THEN 'search_path not explicitly set to empty string'
            ELSE 'Function is SECURITY DEFINER with SET search_path = '''''
        END AS details
    FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Function Security Config' AS section,
        'SECURITY DEFINER with empty search_path' AS check_name,
        'FAIL' AS status,
        'Function "handle_new_user_profile" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
),

-- Section 3: Function Signature (Zero Arguments)
function_signature AS (
    SELECT
        'Function Signature' AS section,
        'Zero arguments' AS check_name,
        CASE
            WHEN pg_get_function_identity_arguments(oid) = '' THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN pg_get_function_identity_arguments(oid) = '' THEN 'Function takes zero arguments (correct for trigger function)'
            ELSE 'Function has arguments: ' || pg_get_function_identity_arguments(oid) || ' (expected none)'
        END AS details
    FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Function Signature' AS section,
        'Zero arguments' AS check_name,
        'FAIL' AS status,
        'Function "handle_new_user_profile" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
),

-- Section 4: Execute Privileges
execute_privileges AS (
    SELECT
        'Execute Privileges' AS section,
        'No EXECUTE grants to PUBLIC or authenticated' AS check_name,
        CASE
            WHEN NOT EXISTS (
                SELECT 1 FROM information_schema.routine_privileges
                WHERE routine_schema = 'public'
                  AND routine_name = 'handle_new_user_profile'
                  AND grantee IN ('PUBLIC', 'authenticated')
                  AND privilege_type = 'EXECUTE'
            ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN NOT EXISTS (
                SELECT 1 FROM information_schema.routine_privileges
                WHERE routine_schema = 'public'
                  AND routine_name = 'handle_new_user_profile'
                  AND grantee IN ('PUBLIC', 'authenticated')
                  AND privilege_type = 'EXECUTE'
            ) THEN 'No EXECUTE grants to PUBLIC or authenticated (correct)'
            ELSE (
                SELECT string_agg(grantee || ' has EXECUTE', ', ')
                FROM information_schema.routine_privileges
                WHERE routine_schema = 'public'
                  AND routine_name = 'handle_new_user_profile'
                  AND grantee IN ('PUBLIC', 'authenticated')
                  AND privilege_type = 'EXECUTE'
            )
        END AS details
    WHERE EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
    UNION ALL
    SELECT
        'Execute Privileges' AS section,
        'No EXECUTE grants to PUBLIC or authenticated' AS check_name,
        'FAIL' AS status,
        'Function "handle_new_user_profile" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
),

-- Section 5: Existing Profiles Count (Informational)
profiles_count AS (
    SELECT
        'Profiles Count' AS section,
        'Total profiles after migration' AS check_name,
        'INFO' AS status,
        count(*) || ' profiles exist after migration (informational)' AS details
    FROM public.profiles
),

-- Section 6: No Duplicate Profile IDs
duplicate_ids AS (
    SELECT
        'Duplicate Profile IDs' AS section,
        'No duplicate profile IDs' AS check_name,
        CASE
            WHEN NOT EXISTS (
                SELECT 1 FROM public.profiles GROUP BY id HAVING count(*) > 1
            ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN NOT EXISTS (
                SELECT 1 FROM public.profiles GROUP BY id HAVING count(*) > 1
            ) THEN 'No duplicate profile IDs found'
            ELSE (
                SELECT string_agg(id || ' (' || duplicate_count || ' duplicates)', ', ')
                FROM (
                    SELECT id, count(*) AS duplicate_count
                    FROM public.profiles
                    GROUP BY id
                    HAVING count(*) > 1
                ) d
            )
        END AS details
),

-- Section 6B: No Duplicate Usernames
duplicate_usernames AS (
    SELECT
        'Duplicate Usernames' AS section,
        'No duplicate usernames' AS check_name,
        CASE
            WHEN NOT EXISTS (
                SELECT 1 FROM public.profiles
                WHERE username IS NOT NULL
                GROUP BY username HAVING count(*) > 1
            ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN NOT EXISTS (
                SELECT 1 FROM public.profiles
                WHERE username IS NOT NULL
                GROUP BY username HAVING count(*) > 1
            ) THEN 'No duplicate usernames found'
            ELSE (
                SELECT string_agg(username || ' (' || duplicate_count || ' duplicates)', ', ')
                FROM (
                    SELECT username, count(*) AS duplicate_count
                    FROM public.profiles
                    WHERE username IS NOT NULL
                    GROUP BY username
                    HAVING count(*) > 1
                ) d
            )
        END AS details
),

-- Section 7A: Function Source Code Patterns
function_source AS (
    SELECT
        'Function Source Patterns' AS section,
        'Uses raw_user_meta_data' AS check_name,
        CASE WHEN prosrc ILIKE '%raw_user_meta_data%' THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN prosrc ILIKE '%raw_user_meta_data%' THEN 'Function reads from NEW.raw_user_meta_data' ELSE 'Function does not reference raw_user_meta_data' END AS details
    FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Function Source Patterns' AS section,
        'Uses ON CONFLICT (id) DO NOTHING' AS check_name,
        CASE WHEN prosrc ILIKE '%ON CONFLICT (id) DO NOTHING%' THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN prosrc ILIKE '%ON CONFLICT (id) DO NOTHING%' THEN 'Function uses ON CONFLICT (id) DO NOTHING' ELSE 'Function missing ON CONFLICT (id) DO NOTHING' END AS details
    FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Function Source Patterns' AS section,
        'Uses GET DIAGNOSTICS ROW_COUNT' AS check_name,
        CASE WHEN prosrc ILIKE '%GET DIAGNOSTICS%ROW_COUNT%' THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN prosrc ILIKE '%GET DIAGNOSTICS%ROW_COUNT%' THEN 'Function uses GET DIAGNOSTICS for ROW_COUNT' ELSE 'Function missing GET DIAGNOSTICS ROW_COUNT' END AS details
    FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Function Source Patterns' AS section,
        'Function exists' AS check_name,
        'FAIL' AS status,
        'Function "handle_new_user_profile" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
),

-- Section 7B: Security Definer Property
security_definer AS (
    SELECT
        'Security Definer Property' AS section,
        'Function is SECURITY DEFINER' AS check_name,
        CASE WHEN prosecdef THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN prosecdef THEN 'Function is SECURITY DEFINER (correct)' ELSE 'Function is SECURITY INVOKER (incorrect)' END AS details
    FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Security Definer Property' AS section,
        'Function is SECURITY DEFINER' AS check_name,
        'FAIL' AS status,
        'Function "handle_new_user_profile" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
),

-- Section 7C: Search Path Configuration
search_path_config AS (
    SELECT
        'Search Path Configuration' AS section,
        'Empty search_path explicitly set' AS check_name,
        CASE
            WHEN proconfig IS NOT NULL
                 AND EXISTS (
                     SELECT 1 FROM pg_options_to_table(proconfig)
                     WHERE option_name = 'search_path' AND option_value = '""'
                 ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN proconfig IS NULL THEN 'Function has no proconfig (search_path not configured)'
            WHEN NOT EXISTS (
                SELECT 1 FROM pg_options_to_table(proconfig)
                WHERE option_name = 'search_path' AND option_value = '""'
            ) THEN 'search_path not explicitly set to empty string'
            ELSE 'Empty search_path explicitly set via SET search_path = '''''
        END AS details
    FROM pg_proc
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Search Path Configuration' AS section,
        'Empty search_path explicitly set' AS check_name,
        'FAIL' AS status,
        'Function "handle_new_user_profile" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
),

-- Section 7D: Function Ownership
function_ownership AS (
    SELECT
        'Function Ownership' AS section,
        'Owner is postgres (superuser)' AS check_name,
        CASE WHEN rolname = 'postgres' THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN rolname = 'postgres' THEN 'Function owner is postgres (superuser) — required for RLS bypass'
             ELSE 'Function owner is ' || rolname || ' (expected postgres)' END AS details
    FROM pg_proc p
    JOIN pg_roles r ON p.proowner = r.oid
    WHERE proname = 'handle_new_user_profile'
      AND pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'Function Ownership' AS section,
        'Owner is postgres (superuser)' AS check_name,
        'FAIL' AS status,
        'Function "handle_new_user_profile" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc
        WHERE proname = 'handle_new_user_profile'
          AND pronamespace = 'public'::regnamespace
    )
),

-- Section 8: Trigger Bitmask Verification
trigger_bitmask AS (
    SELECT
        'Trigger Bitmask' AS section,
        'AFTER trigger' AS check_name,
        CASE WHEN (tgtype & 2) = 0 THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN (tgtype & 2) = 0 THEN 'Trigger fires AFTER (bit 1 = 0)' ELSE 'Trigger is BEFORE (bit 1 = 1)' END AS details
    FROM pg_trigger
    WHERE tgname = 'on_auth_user_created'
      AND tgrelid = 'auth.users'::regclass
    UNION ALL
    SELECT
        'Trigger Bitmask' AS section,
        'FOR EACH ROW' AS check_name,
        CASE WHEN (tgtype & 1) = 1 THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN (tgtype & 1) = 1 THEN 'Trigger is FOR EACH ROW (bit 0 = 1)' ELSE 'Trigger is FOR EACH STATEMENT (bit 0 = 0)' END AS details
    FROM pg_trigger
    WHERE tgname = 'on_auth_user_created'
      AND tgrelid = 'auth.users'::regclass
    UNION ALL
    SELECT
        'Trigger Bitmask' AS section,
        'Fires on INSERT' AS check_name,
        CASE WHEN (tgtype & 4) = 4 THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN (tgtype & 4) = 4 THEN 'Trigger fires on INSERT (bit 2 = 1)' ELSE 'Trigger does not fire on INSERT (bit 2 = 0)' END AS details
    FROM pg_trigger
    WHERE tgname = 'on_auth_user_created'
      AND tgrelid = 'auth.users'::regclass
    UNION ALL
    SELECT
        'Trigger Bitmask' AS section,
        'Trigger exists' AS check_name,
        'FAIL' AS status,
        'Trigger "on_auth_user_created" not found on auth.users' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'on_auth_user_created'
          AND tgrelid = 'auth.users'::regclass
    )
),

-- Section 9A: RLS Enabled on profiles
rls_enabled AS (
    SELECT
        'RLS Enabled on profiles' AS section,
        'RLS is enabled' AS check_name,
        CASE WHEN relrowsecurity = true THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN relrowsecurity = true THEN 'RLS is enabled on profiles table' ELSE 'RLS is not enabled on profiles table' END AS details
    FROM pg_class
    WHERE relname = 'profiles'
      AND relnamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'RLS Enabled on profiles' AS section,
        'RLS is enabled' AS check_name,
        'FAIL' AS status,
        'Table "profiles" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_class
        WHERE relname = 'profiles'
          AND relnamespace = 'public'::regnamespace
    )
),

-- Section 9B: RLS Policy Details
rls_policies AS (
    SELECT
        'RLS Policy Details' AS section,
        'SELECT policy uses id = auth.uid()' AS check_name,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_policy
                WHERE polrelid = 'public.profiles'::regclass
                  AND polcmd = 'r'
                  AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%'
            ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_policy
                WHERE polrelid = 'public.profiles'::regclass
                  AND polcmd = 'r'
                  AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%'
            ) THEN 'SELECT policy exists with correct USING expression'
            ELSE 'SELECT policy missing or incorrect USING expression'
        END AS details
    WHERE EXISTS (
        SELECT 1 FROM pg_class
        WHERE relname = 'profiles'
          AND relnamespace = 'public'::regnamespace
    )
    UNION ALL
    SELECT
        'RLS Policy Details' AS section,
        'INSERT policy uses id = auth.uid()' AS check_name,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_policy
                WHERE polrelid = 'public.profiles'::regclass
                  AND polcmd = 'a'
                  AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%'
            ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_policy
                WHERE polrelid = 'public.profiles'::regclass
                  AND polcmd = 'a'
                  AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%'
            ) THEN 'INSERT policy exists with correct WITH CHECK expression'
            ELSE 'INSERT policy missing or incorrect WITH CHECK expression'
        END AS details
    WHERE EXISTS (
        SELECT 1 FROM pg_class
        WHERE relname = 'profiles'
          AND relnamespace = 'public'::regnamespace
    )
    UNION ALL
    SELECT
        'RLS Policy Details' AS section,
        'UPDATE policy uses id = auth.uid()' AS check_name,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_policy
                WHERE polrelid = 'public.profiles'::regclass
                  AND polcmd = 'w'
                  AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%'
                  AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%'
            ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
        CASE
            WHEN EXISTS (
                SELECT 1 FROM pg_policy
                WHERE polrelid = 'public.profiles'::regclass
                  AND polcmd = 'w'
                  AND pg_get_expr(polqual, polrelid) LIKE '%id = auth.uid()%'
                  AND pg_get_expr(polwithcheck, polrelid) LIKE '%id = auth.uid()%'
            ) THEN 'UPDATE policy exists with correct USING and WITH CHECK expressions'
            ELSE 'UPDATE policy missing or incorrect expressions'
        END AS details
    WHERE EXISTS (
        SELECT 1 FROM pg_class
        WHERE relname = 'profiles'
          AND relnamespace = 'public'::regnamespace
    )
    UNION ALL
    SELECT
        'RLS Policy Details' AS section,
        'All three required policies exist' AS check_name,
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
            ) THEN 'PASS'
            ELSE 'FAIL'
        END AS status,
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
            ) THEN 'All three required policies (SELECT, INSERT, UPDATE) exist with correct expressions'
            ELSE 'One or more required policies missing or incorrect'
        END AS details
    WHERE EXISTS (
        SELECT 1 FROM pg_class
        WHERE relname = 'profiles'
          AND relnamespace = 'public'::regnamespace
    )
    UNION ALL
    SELECT
        'RLS Policy Details' AS section,
        'Table exists' AS check_name,
        'FAIL' AS status,
        'Table "profiles" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_class
        WHERE relname = 'profiles'
          AND relnamespace = 'public'::regnamespace
    )
),

-- Section 10B: FORCE ROW LEVEL SECURITY Status
force_rls AS (
    SELECT
        'FORCE ROW LEVEL SECURITY' AS section,
        'FORCE RLS is disabled' AS check_name,
        CASE WHEN relforcerowsecurity = false THEN 'PASS' ELSE 'FAIL' END AS status,
        CASE WHEN relforcerowsecurity = false THEN 'FORCE RLS is disabled on profiles (required for trigger to work)'
             ELSE 'FORCE RLS is enabled — trigger INSERT will fail because auth.uid() is NULL in trigger context' END AS details
    FROM pg_class
    WHERE relname = 'profiles'
      AND relnamespace = 'public'::regnamespace
    UNION ALL
    SELECT
        'FORCE ROW LEVEL SECURITY' AS section,
        'FORCE RLS is disabled' AS check_name,
        'FAIL' AS status,
        'Table "profiles" not found in public schema' AS details
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_class
        WHERE relname = 'profiles'
          AND relnamespace = 'public'::regnamespace
    )
),

-- Aggregate all checks
all_checks AS (
    SELECT section, check_name, status, details FROM trigger_checks
    UNION ALL SELECT section, check_name, status, details FROM function_security
    UNION ALL SELECT section, check_name, status, details FROM function_signature
    UNION ALL SELECT section, check_name, status, details FROM execute_privileges
    UNION ALL SELECT section, check_name, status, details FROM profiles_count
    UNION ALL SELECT section, check_name, status, details FROM duplicate_ids
    UNION ALL SELECT section, check_name, status, details FROM duplicate_usernames
    UNION ALL SELECT section, check_name, status, details FROM function_source
    UNION ALL SELECT section, check_name, status, details FROM security_definer
    UNION ALL SELECT section, check_name, status, details FROM search_path_config
    UNION ALL SELECT section, check_name, status, details FROM function_ownership
    UNION ALL SELECT section, check_name, status, details FROM trigger_bitmask
    UNION ALL SELECT section, check_name, status, details FROM rls_enabled
    UNION ALL SELECT section, check_name, status, details FROM rls_policies
    UNION ALL SELECT section, check_name, status, details FROM force_rls
)

-- Final output with overall verdict
SELECT section, check_name, status, details
FROM all_checks

UNION ALL

SELECT
    'OVERALL VERDICT' AS section,
    'Migration 0005 verification' AS check_name,
    CASE
        -- Only required checks (non-INFO) must all be PASS
        WHEN NOT EXISTS (
            SELECT 1 FROM all_checks
            WHERE status NOT IN ('PASS', 'INFO')
        ) THEN 'PASS'
        ELSE 'FAIL'
    END AS status,
    CASE
        WHEN NOT EXISTS (
            SELECT 1 FROM all_checks
            WHERE status NOT IN ('PASS', 'INFO')
        ) THEN 'All required checks PASSED — Migration 0005 is READY FOR FINAL SECURITY REVIEW'
        ELSE (
            SELECT string_agg(section || ': ' || check_name || ' = ' || status, '; ')
            FROM all_checks
            WHERE status NOT IN ('PASS', 'INFO')
        )
    END AS details;