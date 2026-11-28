-- Univxrse Database Schema — Migration 0005
-- Profile Auto-Creation on User Registration
-- Creates a trigger on auth.users to automatically insert a profile row
-- when a new user authenticates for the first time.
-- Run AFTER 0001_initial_schema.sql, 0002_rls_policies.sql, 0003_seed_data.sql, 0004_security_function_hardening.sql.

-- ============================================================================
-- SECURITY RATIONALE
-- ============================================================================
-- The trigger fires AFTER INSERT on auth.users (a Supabase-managed table).
-- The trigger function runs as SECURITY DEFINER with SET search_path = '' to
-- prevent search_path injection. It does NOT use a caller-controllable
-- p_user_id parameter — it relies on NEW.id from the trigger context.
--
-- The function reads Google OAuth metadata from NEW.raw_user_meta_data (JSONB)
-- which is populated by Supabase Auth during the OAuth flow. This metadata is
-- user-controlled profile metadata (name, picture, etc.) and MUST NOT be trusted
-- for authorization, role assignment, or privilege decisions. The existing
-- implementation only uses it for profile display fields (full_name, avatar_url).
--
-- Username generation uses a retry loop where username collisions raise
-- unique_violation and are caught by the EXCEPTION block. The loop appends
-- a counter and re-attempts the INSERT. This avoids the TOCTOU race
-- condition inherent in SELECT-then-INSERT patterns.
--
-- ON CONFLICT (id) DO NOTHING ensures:
--   - Existing users retain their profiles (no overwrite)
--   - Repeated authentications do not create duplicates
--   - User-edited profile fields (username, bio, etc.) are never overwritten
--
-- RLS Policy "Users can insert own profile" (id = auth.uid()) is present in
-- migration 0002. The trigger function executes as the table owner (postgres)
-- via SECURITY DEFINER. Because the function owner is a superuser, RLS is
-- bypassed for the INSERT — but the INSERT only ever uses the new user's own
-- NEW.id, maintaining the security boundary.
--
-- IMPORTANT: This design depends on:
--   1. The function owner being postgres (superuser) — see ALTER FUNCTION below.
--   2. The profiles table NOT having FORCE ROW LEVEL SECURITY enabled.
--      If FORCE RLS is enabled on profiles, the INSERT would fail because
--      auth.uid() returns NULL during the auth.users AFTER INSERT trigger
--      (no JWT exists for the new user yet).
--
-- No service-role credentials are exposed. No university memberships or roles
-- are created — those require explicit user action and admin verification.

-- ============================================================================
-- 1. CREATE TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_full_name text;
    v_username text;
    v_avatar_url text;
    v_email text;
    v_base_username text;
    v_counter int := 0;
    v_rows_inserted int := 0;
    v_profile_exists boolean := false;
BEGIN
    -- Extract Google OAuth metadata from raw_user_meta_data (JSONB)
    -- Supabase Auth populates this from the identity provider
    v_full_name := COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'name',
        NULL
    );

    v_avatar_url := COALESCE(
        NEW.raw_user_meta_data->>'avatar_url',
        NEW.raw_user_meta_data->>'picture',
        NULL
    );

    v_email := NEW.email;

    -- Generate a username candidate from email or name
    -- Fallback: 'user_' + first 8 chars of UUID
    v_base_username := COALESCE(
        NULLIF(regexp_replace(LOWER(v_full_name), '\s+', '_', 'g'), ''),
        NULLIF(split_part(v_email, '@', 1), ''),
        'user_' || substr(NEW.id::text, 1, 8)
    );

    -- Sanitize: only alphanumeric and underscore, max 30 chars
    v_base_username := regexp_replace(v_base_username, '[^a-z0-9_]', '', 'g');
    v_base_username := substr(v_base_username, 1, 30);

    -- If sanitization produced an empty string, fall back to UUID-based username
    v_base_username := NULLIF(v_base_username, '');
    IF v_base_username IS NULL THEN
        v_base_username := 'user_' || substr(NEW.id::text, 1, 8);
    END IF;

    -- Robust username generation with retry loop
    -- Username collisions raise unique_violation and are caught by the EXCEPTION
    -- block; the retry loop appends a counter and re-attempts the INSERT.
    -- ON CONFLICT (id) DO NOTHING preserves existing profiles for the same user.
    v_username := v_base_username;
    WHILE v_counter < 1000 LOOP
        BEGIN
            INSERT INTO public.profiles (id, full_name, username, avatar_url)
            VALUES (NEW.id, v_full_name, v_username, v_avatar_url)
            ON CONFLICT (id) DO NOTHING;
        EXCEPTION WHEN unique_violation THEN
            -- Conflict on username (not id) — retry with next candidate
            v_counter := v_counter + 1;
            v_username := v_base_username || '_' || v_counter;
            CONTINUE;
        END;

        -- Check if insert succeeded (profile created) or was skipped (id already exists)
        GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;

        IF v_rows_inserted > 0 THEN
            -- Profile created successfully with this username
            RETURN NEW;
        END IF;

        -- INSERT did nothing — check if profile for this id already exists
        SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = NEW.id)
        INTO v_profile_exists;

        IF v_profile_exists THEN
            -- Profile already exists for this user (concurrent trigger or re-auth)
            -- Preserve existing profile — do not overwrite
            RETURN NEW;
        END IF;

        -- No profile for this id and no rows inserted means username conflict
        -- was swallowed by ON CONFLICT (id) DO NOTHING on a different row.
        -- This should not happen with our logic, but handle defensively.
        v_counter := v_counter + 1;
        v_username := v_base_username || '_' || v_counter;
    END LOOP;

    -- Fallback: deterministic UUID-based username with retry
    v_username := 'user_' || substr(NEW.id::text, 1, 8);
    v_counter := 0;
    WHILE v_counter < 1000 LOOP
        BEGIN
            INSERT INTO public.profiles (id, full_name, username, avatar_url)
            VALUES (NEW.id, v_full_name, v_username, v_avatar_url)
            ON CONFLICT (id) DO NOTHING;
        EXCEPTION WHEN unique_violation THEN
            v_counter := v_counter + 1;
            v_username := 'user_' || substr(NEW.id::text, 1, 8) || '_' || v_counter;
            CONTINUE;
        END;

        GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;

        IF v_rows_inserted > 0 THEN
            RETURN NEW;
        END IF;

        SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = NEW.id)
        INTO v_profile_exists;

        IF v_profile_exists THEN
            RETURN NEW;
        END IF;

        v_counter := v_counter + 1;
        v_username := 'user_' || substr(NEW.id::text, 1, 8) || '_' || v_counter;
    END LOOP;

    -- If we reach here, something unexpected happened — raise an error
    -- rather than silently failing to create a profile.
    RAISE EXCEPTION 'Unable to generate unique username after 2000 attempts for user %', NEW.id;
END;
$$;

-- Explicitly set function owner to postgres (superuser) so that SECURITY DEFINER
-- execution bypasses RLS. This is required because auth.uid() returns NULL
-- during the auth.users AFTER INSERT trigger (no JWT exists yet), and the
-- INSERT policy requires id = auth.uid().
ALTER FUNCTION public.handle_new_user_profile() OWNER TO postgres;

COMMENT ON FUNCTION public.handle_new_user_profile()
IS 'SECURITY DEFINER trigger function (owner=postgres): Auto-creates profile row for new auth.users.
Reads Google OAuth metadata from NEW.raw_user_meta_data. Generates unique username via
retry loop: username collisions raise unique_violation, caught by EXCEPTION block,
which appends a counter and retries. ON CONFLICT (id) DO NOTHING preserves existing
profiles. Function owner MUST be postgres (superuser) to bypass RLS during auth.users
INSERT trigger where auth.uid() is NULL. The profiles table MUST NOT have
FORCE ROW LEVEL SECURITY enabled, or the INSERT will fail. No caller-controllable
p_user_id parameter exists. SET search_path = '''' prevents search_path injection.';

-- ============================================================================
-- 2. CREATE TRIGGER ON auth.users
-- ============================================================================

-- Drop any existing trigger with the same name (idempotent)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user_profile();

-- ============================================================================
-- 3. EXECUTE GRANTS
-- ============================================================================
-- The trigger executes as table owner (postgres) via SECURITY DEFINER, so
-- direct execution by authenticated users is not required for the trigger to
-- work. We REVOKE from PUBLIC (defense-in-depth) but do NOT grant to
-- authenticated — no direct caller execution is needed or desired.

REVOKE EXECUTE ON FUNCTION public.handle_new_user_profile() FROM PUBLIC;
-- GRANT EXECUTE ON FUNCTION public.handle_new_user_profile() TO authenticated;  -- Intentionally omitted

-- ============================================================================
-- 4. VERIFICATION QUERIES (run manually in Supabase SQL Editor after migration)
-- ============================================================================
-- These are commented out — NOT executed as part of the migration.

-- -- Verify trigger exists and is enabled
-- SELECT tgname AS trigger_name,
--        tgenabled = 'O' AS is_enabled,
--        tgfoid::regproc AS function_name,
--        tgrelid::regclass AS table_name
-- FROM pg_trigger
-- WHERE tgname = 'on_auth_user_created'
--   AND tgrelid = 'auth.users'::regclass;

-- -- Verify function signature and security configuration
-- SELECT proname AS function_name,
--        pg_get_function_identity_arguments(oid) AS arguments,
--        prosecdef AS security_definer,
--        CASE WHEN prosecdef THEN 'SECURITY DEFINER' ELSE 'SECURITY INVOKER' END AS security_type,
--        proconfig AS configuration
-- FROM pg_proc
-- WHERE proname = 'handle_new_user_profile'
--   AND pronamespace = 'public'::regnamespace;

-- -- Verify function owner
-- SELECT proname, rolname AS owner
-- FROM pg_proc p
-- JOIN pg_roles r ON p.proowner = r.oid
-- WHERE proname = 'handle_new_user_profile'
--   AND pronamespace = 'public'::regnamespace;

-- -- Verify EXECUTE grants (should only show revoke from PUBLIC)
-- SELECT proname, grantee, privilege_type
-- FROM information_schema.routine_privileges
-- WHERE routine_schema = 'public'
--   AND routine_name = 'handle_new_user_profile'
-- ORDER BY grantee;

-- -- Test: simulate a new user insert (run as service_role or in transaction that rolls back)
-- -- INSERT INTO auth.users (id, email, raw_user_meta_data, created_at, updated_at)
-- -- VALUES (gen_random_uuid(), 'test@example.com',
-- --         '{"full_name": "Test User", "avatar_url": "https://example.com/avatar.png", "picture": "https://example.com/picture.jpg"}'::jsonb,
-- --         now(), now())
-- -- ON CONFLICT (id) DO NOTHING;
-- -- SELECT * FROM public.profiles WHERE id = (SELECT id FROM auth.users WHERE email = 'test@example.com');
-- -- ROLLBACK;

-- -- Verify existing profiles are untouched
-- -- SELECT count(*) AS total_profiles FROM public.profiles;

-- -- Verify no duplicate profile IDs
-- -- SELECT id, count(*) FROM public.profiles GROUP BY id HAVING count(*) > 1;

-- -- Verify no duplicate usernames
-- -- SELECT username, count(*) FROM public.profiles GROUP BY username HAVING count(*) > 1;

-- -- Verify FORCE ROW LEVEL SECURITY status on profiles
-- -- SELECT relname, relforcerowsecurity FROM pg_class WHERE relname = 'profiles';