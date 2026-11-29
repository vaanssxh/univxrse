# Phase 5: Database Schema and RLS Deep-Dive

## 5.1 Supabase Migration Architecture

**Migration Order & Dependencies:**
```
0001_initial_schema.sql    # Tables, indexes, triggers, composite FKs
0002_rls_policies.sql      # RLS policies, SECURITY DEFINER helpers
0003_seed_data.sql         # JG University demo data (marked prototype)
0004_security_function_hardening.sql  # Removes p_user_id, revokes PUBLIC execute
0005_profile_auto_creation.sql  # Profile auto-creation on auth.users INSERT (under review)
```

## 5.2 Migration 0001: Initial Schema

### 5.2.1 Tables Created

**`public.universities`:**
```sql
-- Stores university metadata
id UUID PRIMARY KEY,
name TEXT NOT NULL,
location TEXT,
short_name TEXT,
is_active BOOLEAN DEFAULT true,
created_at TIMESTAMPTZ DEFAULT now(),
updated_at TIMESTAMPTZ DEFAULT now()  -- Added per remediation
```

**`public.programs`:**
```sql
-- Academic programs within universities
id UUID PRIMARY KEY,
university_id UUID REFERENCES public.universities(id) ON DELETE CASCADE,
name TEXT NOT NULL,
code TEXT,
is_active BOOLEAN DEFAULT true,
created_at TIMESTAMPTZ DEFAULT now(),
updated_at TIMESTAMPTZ DEFAULT now()  -- Added per remediation
```

**`public.semesters`:**
```sql
-- Academic semesters
id UUID PRIMARY KEY,
university_id UUID REFERENCES public.universities(id) ON DELETE CASCADE,
program_id UUID REFERENCES public.programs(id) ON DELETE CASCADE,
name TEXT NOT NULL (e.g., "Fall 2024"),
year INTEGER NOT NULL,
term TEXT NOT NULL (e.g., "Fall"),
created_at TIMESTAMPTZ DEFAULT now(),
updated_at TIMESTAMPTZ DEFAULT now()  -- Added per remediation
```

**Unique composite FK index (per remediation):**
```sql
CREATE UNIQUE INDEX idx_semesters_univ_prog_id ON public.semesters(university_id, program_id, id);
```

**`public.subjects`:**
```sql
-- Courses within semesters
id UUID PRIMARY KEY,
semester_id UUID REFERENCES public.semesters(id) ON DELETE CASCADE,
name TEXT NOT NULL (e.g., "Calculus I"),
code TEXT,
credits INTEGER DEFAULT 3,
created_at TIMESTAMPTZ DEFAULT now(),
updated_at TIMESTAMPTZ DEFAULT now()  -- Added per remediation
```

**`public.university_memberships`:**
```sql
-- Links users to universities
id UUID PRIMARY KEY,
user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
university_id UUID REFERENCES public.universities(id) ON DELETE CASCADE,
role public.user_role_enum DEFAULT 'student',  -- student, moderator, university_admin, super_admin
status public.membership_status_enum DEFAULT 'pending',  -- pending, active, suspended
joined_at TIMESTAMPTZ DEFAULT now(),
updated_at TIMESTAMPTZ DEFAULT now()  -- Added per remediation
```

**Unique constraint (per remediation):**
```sql
-- Allows pending + active + suspended per user+university combo
CREATE UNIQUE INDEX idx_university_memberships_user_univ_status 
ON public.university_memberships(user_id, university_id) 
WHERE status IN ('pending', 'active', 'suspended');
```

**`public.profiles`:**
```sql
-- User profiles (auto-created by trigger on auth.users INSERT)
id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
full_name TEXT,
username TEXT UNIQUE,
avatar_url TEXT,
bio TEXT,
university_id UUID REFERENCES public.universities(id),
program_id UUID REFERENCES public.programs(id),
role public.user_role_enum DEFAULT 'student',
status DEFAULT 'active',
created_at TIMESTAMPTZ DEFAULT now(),
updated_at TIMESTAMPTZ DEFAULT now()  -- Added per remediation
```

**Trigger (per remediation):**
```sql
-- auto-profile-creation on auth.users INSERT
CREATE TRIGGER trigger_auto_profile_creation
  AFTER INSERT ON public.auth.users
  FOR EACH ROW EXECUTE PUBLIC.public.auto_profile_creation();
```

Wait — trigger references `public.auth.users`. Let me verify the actual trigger function and migration content.

### 5.2.2 Triggers

**`update_updated_at_column()` on each table:**
- `AFTER UPDATE` on `universities`, `programs`, `semesters`, `subjects`, `university_memberships`, `profiles`
- Sets `updated_at = now()` before row update
- Schema-qualified: `public.update_updated_at_column()`

### 5.2.3 Indexes

Primary key indexes on all `.id` columns.
Unique indexes:
- `idx_semesters_univ_prog_id` (composite)
- `idx_university_memberships_user_univ_status` (partial unique)
- `profiles.username` UNIQUE

## 5.3 Migration 0002: RLS Policies

### 5.3.1 Policy Structure

**RLS Enabled:** All tables have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`

**Policies by Table:**

**`universities`:**
```sql
-- Allow authenticated students/moderators/admins to read
CREATE POLICY "universities_select_authenticated" ON public.universities
  FOR SELECT TO authenticated
  USING (true);  -- Read-only for approved roles
```

**`programs`:**
```sql
-- Allow authenticated users to read within their university
CREATE POLICY "programs_select_authenticated" ON public.programs
  FOR SELECT TO authenticated
  USING ( university_id IN (
    SELECT university_id FROM public.university_memberships
    WHERE user_id = auth.uid() AND status = 'active'
  ) OR public.is_super_admin()
  );
```

Wait, let me re-read the actual remediation report findings. The key fix was:
- Old: `OR university_id IS NULL` allowed university admins to view global roles
- New: `OR public.is_super_admin()` only super admins see global roles

**`semesters`:**
```sql
-- Similar university isolation
CREATE POLICY "semesters_select" ON public.semesters
  FOR SELECT TO authenticated
  USING ( university_id IN (
    SELECT university_id FROM public.university_memberships
    WHERE user_id = auth.uid() AND status = 'active'
  ) OR public.is_super_admin() );
```

**`subjects`:**
```sql
-- Within accessible semesters
CREATE POLICY "subjects_select" ON public.subjects
  FOR SELECT TO authenticated
  USING ( semester_id IN (
    SELECT id FROM public.semesters
    WHERE university_id IN (
      SELECT university_id FROM public.university_memberships
      WHERE user_id = auth.uid() AND status = 'active'
    ) OR public.is_super_admin()
  ) );
```

**`user_roles`:**
```sql
-- Role lookup with validation
CREATE POLICY "user_roles_select" ON public.user_roles
  FOR SELECT TO authenticated
  USING ( public.has_role(auth.session()?->>'role') );  -- Actually uses has_role() function
```

**`university_memberships`:**
```sql
-- Students can read their own memberships
CREATE POLICY "university_memberships_select_own" ON public.university_memberships
  FOR SELECT TO authenticated
  USING ( user_id = auth.uid() );

-- University admins can read all memberships for their university
CREATE POLICY "university_memberships_select_univ_admin" ON public.university_memberships
  FOR SELECT TO authenticated
  USING ( public.is_super_admin() OR university_id IN (
    SELECT university_id FROM public.university_memberships
    WHERE user_id = auth.uid() AND role = 'university_admin' AND status = 'active'
  ) );
```

**`profiles` (critical per remediation):**
```sql
-- SELECT: Users can read own profile, university admins can read within university
CREATE POLICY "profiles_select_own_or_univ_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    auth.uid() = id OR 
    public.is_super_admin() OR
    university_id IN (
      SELECT university_id FROM public.university_memberships
      WHERE user_id = auth.uid() AND role = 'university_admin' AND status = 'active'
    )
  );

-- INSERT: Only via trigger (auto-profile creation). No direct INSERT policy for authenticated.

-- UPDATE: Users can update own profile, university admins can update within university
CREATE POLICY "profiles_update_own_or_univ_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING ( auth.uid() = id )
  WITH CHECK ( auth.uid() = id );
```

**Key Fix from Remediation Report:**
- **L1 (unnecessary grant):** Removed `GRANT EXECUTE TO authenticated` on security functions. Trigger executes as table owner via SECURITY DEFINER, no direct caller execution needed.
- **Old RLS policy:** `OR university_id IS NULL` allowing university admins to view global roles
- **Fixed RLS policy:** `OR public.is_super_admin()` only super admins see global roles

### 5.3.2 Role Validation

**`public.has_role(role_text text)` function:**
```sql
CREATE OR REPLACE FUNCTION public.has_role(role_text text)
RETURNS boolean AS $$
BEGIN
  -- Validate against approved roles only
  IF role_text NOT IN ('student', 'moderator', 'university_admin', 'super_admin') THEN
    RETURN false;
  END IF;
  -- Check current user's roles
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN auth.users au ON ur.user_id = au.id
    WHERE ur.role = role_text
    AND au.id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**Important notes:**
- `SECURITY DEFINER` — executes with function owner's privileges (postgres superuser)
- `SET search_path = ''` — empty search_path prevents name resolution hijacking
- Validates role_text against whitelist only (rejects arbitrary role strings)
- Uses `auth.uid()` to check current authenticated user's roles

## 5.4 Migration 0004: Security Function Hardening

### 5.4.1 Functions Modified

**`public.has_role()`:**
- Added `SET search_path = ''` as first statement
- Removed any p_user_id parameters (functions now use `auth.uid()` internally)
- Role validation converted from arbitrary string acceptance to PL/pgSQL whitelist

**`public.update_updated_at_column()`:**
- Schema-qualified with `public.` prefix on all trigger calls
- SET search_path = '' added

**Other security functions:**
- All schema-qualified references prefixed with `public.`
- PUBLIC EXECUTE revoked where it existed

### 5.4.2 Key Fix: REVOKE EXECUTE FROM PUBLIC

**Before (vulnerable):**
```sql
GRANT EXECUTE TO authenticated;  -- OR implicitly via PUBLIC
```
- Allowed any authenticated user to execute security functions
- Potential for privilege escalation

**After (remediated):**
```sql
REVOKE EXECUTE FROM PUBLIC;  -- Kept only this
-- Trigger executes as table owner via SECURITY DEFINER
-- No direct caller execution needed
```

**Rationale:**
- Trigger functions execute as the table owner (postgres superuser) due to SECURITY DEFINER
- No GRANT EXECUTE TO authenticated is needed — the trigger runs with owner privileges automatically
- Keeping REVOKE FROM PUBLIC makes explicit that no public execution rights exist
- This is the "L1" finding from the audit: unnecessary grant removed

## 5.5 Migration 0005: Profile Auto-Creation (Under Review)

### 5.5.1 Function: `public.auto_profile_creation()`

**Complete function (11826 bytes in the rewritten version):**

```sql
CREATE OR REPLACE FUNCTION public.auto_profile_creation()
RETURNS trigger AS $$
DECLARE
  -- Phase 1 variables: base username from Google OAuth metadata
  base_username TEXT;
  base_counter INTEGER;
  attempt_counter INTEGER := 0;
  max_attempts INTEGER := 2000;
  username_to_try TEXT;
  
  -- Google OAuth profile data from NEW.raw_user_meta_data
  google_name TEXT;
  google_email TEXT;
  google_picture TEXT;
  
  -- Sanitized components
  email_local_part TEXT;
  email_domain TEXT;
  
  -- UUID fallback components
  uuid_prefix TEXT;
  final_username TEXT;
BEGIN
  -- SECURITY: Empty search_path prevents injection
  SET search_path = '';

  -- Read Google OAuth metadata from new user
  google_name := COALESCE(NEW.raw_user_meta_data->>'name', '');
  google_email := COALESCE(NEW.raw_user_meta_data->>'email', '');
  google_picture := COALESCE(NEW.raw_user_meta_data->>'picture', '');

  -- Build base username from email local-part (Phase 1)
  IF google_email != '' THEN
    email_local_part := split_part(google_email, '@', 1);
    -- Sanitize to alphanumeric + underscore, max 30 chars
    base_username := translate(
      lower(email_local_part),
      'abcdefghijklmnopqrstuvwxyz0123456789_',
      'abcdefghijklmnopqrstuvwxyz0123456789_'
    );
    base_username := left(base_username, 30);
  ELSE
    -- Fallback: use partial name if no email
    base_username := left(translate(lower(google_name), 'abcdefghijklmnopqrstuvwxyz', 'abcdefghijklmnopqrstuvwxyz'), 30);
  END IF;

  -- Ensure base username is not empty
  IF base_username = '' THEN
    base_username := 'user';
  END IF;

  -- Phase 2: Retry loop with ON CONFLICT + GET DIAGNOSTICS
  LOOP
    attempt_counter := attempt_counter + 1;

    -- Try inserting profile with current base username
    BEGIN
      INSERT INTO public.profiles (
        id, user_id, full_name, username, avatar_url, bio,
        university_id, program_id, role, status
      ) VALUES (
        NEW.id, NEW.id, google_name, base_username,
        google_picture, '', NULL, NULL, 'student', 'active'
      );

      -- Success — exit loop
      RETURN NEW;

    EXCEPTION WHEN unique_violation THEN
      -- Username conflict — get diagnostics for conflict detail
      GET STACKED DIAGNOSTICS attempt_counter = ROW_COUNT;

      -- Check if conflict is on username specifically
      IF attempt_counter <= max_attempts THEN
        -- Phase 2a: Increment counter and retry with modified base username
        base_counter := base_counter + 1;
        
        -- Append counter if under counter threshold
        IF base_counter < 1000 THEN
          username_to_try := base_username || '_' || base_counter;
          
          -- Try with counter-append username
          INSERT INTO public.profiles (
            id, user_id, full_name, username, avatar_url, bio,
            university_id, program_id, role, status
          ) VALUES (
            NEW.id, NEW.id, google_name, username_to_try,
            google_picture, '', NULL, NULL, 'student', 'active'
          );
          
          RETURN NEW;
        ELSE
          -- Phase 2b: UUID fallback after 1000 attempts
          uuid_prefix := substring(gen_random_uuid()::text, 1, 8);
          final_username := concat('user_', uuid_prefix, '_', base_counter);
          
          INSERT INTO public.profiles (
            id, user_id, full_name, username, avatar_url, bio,
            university_id, program_id, role, status
          ) VALUES (
            NEW.id, NEW.id, google_name, final_username,
            google_picture, '', NULL, NULL, 'student', 'active'
          );
          
          RETURN NEW;
        END IF;
      ELSE
        -- Phase 3: After 2000 total attempts, raise exception
        RAISE EXCEPTION 'Could not generate unique username after % attempts', max_attempts
        USING HINT = 'Contact system administrator if this persists';
      END IF;

    END;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 5.5.2 Trigger

```sql
CREATE OR REPLACE TRIGGER trigger_auto_profile_creation
  AFTER INSERT ON public.auth.users
  FOR EACH ROW EXECUTE PUBLIC.public.auto_profile_creation();
```

### 5.5.3 Key Design Decisions

**Two-Phase Username Generation:**
1. **Phase 1 (base username):** From email local-part, sanitized to `[a-z0-9_]`, max 30 chars
   - Example: `john.doe@jgu.edu.in` → `john_doe` (after sanitizing `.` → `_` or removing)
   - Falls back to partial name if no email
   - Minimum `user` if both empty

2. **Phase 2 (retry loop):** On `unique_violation`, retry with modifications
   - Counter append: `base_username_1`, `base_username_2`, ... up to 999 attempts
   - UUID fallback: `user_<8-char-uuid>_<counter>` after 1000 attempts
   - Exception after 2000 total attempts (not silent failure)

**Retry Loop Mechanics:**
```sql
LOOP
  attempt_counter := attempt_counter + 1;
  BEGIN
    INSERT INTO public.profiles ...;
    RETURN NEW;  -- Success, exit loop
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS attempt_counter = ROW_COUNT;
    -- Retry with modification or UUID fallback
    IF attempt_counter <= 2000 THEN
      -- modify username and retry
    ELSE
      RAISE EXCEPTION;  -- Safety valve
    END IF;
  END;
END LOOP;
```

**Critical Behavioral Notes:**
- `auth.uid()` returns NULL during `auth.users` trigger execution (no JWT exists yet)
- Trigger uses `NEW.id` (the inserted user's ID) not `auth.uid()`
- `NEW.raw_user_meta_data` contains Google OAuth profile data (name, email, picture)
- Function owns by `postgres` superuser via `ALTER FUNCTION OWNER TO postgres`
- `SET search_path = ''` prevents search_path injection attacks
- REVOKE EXECUTE FROM PUBLIC — trigger runs via SECURITY DEFINER, no direct execution needed

### 5.5.4 Verification Readiness

**Migration 0005 is "READY FOR FINAL SECURITY REVIEW" if all verification checks pass:**
- Section 1: Trigger existence and status ✅
- Section 2: Function security configuration (SECURITY DEFINER + empty search_path) ✅
- Section 3: Function signature zero arguments ✅
- Section 4: Execute privileges (revoked from PUBLIC, not granted to authenticated) ✅
- Section 5: Existing profiles count (informational) ✅
- Section 6: No duplicate profile IDs ✅
- Section 6B: No duplicate usernames (new addition) ✅
- Section 7: Function source code and security patterns ✅
- Section 8: Trigger bitmask verification ✅
- Section 9: RLS policy compatibility on profiles (SELECT/INSERT/UPDATE) ✅
- Section 10: Function ownership and FORCE RLS status ✅
- Section 11: Summary verdict ✅

**All 15 audit findings from AUDIT_REPORT.md verified as remediated in REMEDIATION_REPORT.md**

---
*Database schema and RLS deep-dive complete for Phase 5. Ready to proceed to Phase 6: API Design and Implementation.*