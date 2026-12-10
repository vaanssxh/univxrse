# Univxrse — Supabase Database Architecture

## Overview

This directory contains the PostgreSQL schema, Row Level Security (RLS) policies, and seed data for the Univxrse multi-university student ecosystem.

**Initial institution:** JG University, Ahmedabad, Gujarat, India  
**Target audience:** B.Tech students  
**Architecture:** Designed for multi-university support from day one

## ⚠️ Security Audit Remediation (Phase 2B1.2)

This codebase has undergone security audit and remediation. Key fixes applied:

- **SECURITY DEFINER functions**: All helper functions now schema-qualified with `SET search_path = ''` (empty)
- **Role validation**: `has_role()` validates against approved role set to prevent probing
- **No direct EXECUTE grants**: RLS policies invoke SECURITY DEFINER functions without `GRANT EXECUTE TO authenticated`
- **Composite foreign keys**: Added unique index on `semesters(university_id, program_id, id)` enabling cross-university protection
- **University admin policies**: Fixed to use `OR public.is_super_admin()` instead of `OR university_id IS NULL`
- **Membership INSERT**: Restricted to active universities only
- **All trigger calls**: Schema-qualified as `public.update_updated_at_column()`
- **Seed data**: Marked as demonstration/prototype only

---

## Table Relationships

```
┌─────────────────┐       ┌──────────────────────────┐       ┌─────────────────┐
│   universities  │◄──────│  university_memberships  │──────►│  auth.users     │
└────────┬────────┘       └──────────────────────────┘       └────────┬────────┘
         │                                                              │
         ▼                                                              ▼
┌─────────────────┐                                            ┌─────────────────┐
│    programs     │                                            │    profiles     │
└────────┬────────┘                                            └─────────────────┘
         │
         ▼
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│    semesters    │◄──────│    sections     │       │    subjects     │
└─────────────────┘       └─────────────────┘       └─────────────────┘
         ▲                       ▲                       ▲
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    │     user_roles          │
                    └─────────────────────────┘
```

### Core Relationships

| Table | References | Constraint |
|-------|------------|------------|
| `profiles` | `auth.users(id)` | CASCADE DELETE |
| `university_memberships` | `auth.users(id)`, `universities(id)` | CASCADE DELETE |
| `user_roles` | `auth.users(id)`, `universities(id)` | CASCADE DELETE (university nullable) |
| `programs` | `universities(id)` | CASCADE DELETE |
| `semesters` | `universities(id)`, `programs(id)` | CASCADE DELETE |
| `sections` | `universities(id)`, `programs(id)`, `semesters(id)` | CASCADE DELETE + composite FK |
| `subjects` | `universities(id)`, `programs(id)`, `semesters(id)` | CASCADE DELETE + composite FK |

---

## Role Hierarchy

| Role | Scope | Capabilities |
|------|-------|--------------|
| `super_admin` | Global (university_id = NULL) | Full system access, manage universities, assign all roles |
| `university_admin` | Per-university | Manage programs, semesters, sections, subjects, verify memberships, assign moderator/student roles |
| `moderator` | Per-university | Content moderation within university |
| `student` | Per-university | Access academic content, participate in university ecosystem |

**Critical rule:** Students cannot self-assign privileged roles. Only `super_admin` can INSERT/UPDATE/DELETE in `user_roles`.

---

## Membership Verification Model

```
Google OAuth Authentication
           │
           ▼
    ┌──────────────┐
    │  auth.users  │  ← Supabase handles this
    └──────┬───────┘
           │
           ▼
    ┌──────────────────────────┐
    │ university_memberships   │  ← Separate from authentication
    │                          │
    │ membership_status:       │
    │   - pending              │
    │   - active               │
    │   - suspended            │
    │   - graduated            │
    │   - rejected             │
    │                          │
    │ verification_status:     │
    │   - unverified           │
    │   - pending_verification │
    │   - verified             │
    │   - rejected             │
    └──────────────────────────┘
```

**Key principle:** Google authentication ≠ university affiliation. Membership requires explicit verification by university administrators.

---

## RLS Security Model

### Principles
1. **Least privilege** — Every policy grants minimal necessary access
2. **University isolation** — Data never crosses university boundaries without explicit admin action
3. **Membership verification required** — `is_university_member()` checks both `membership_status = 'active'` AND `verification_status = 'verified'`
4. **No service-role in client code** — All client access goes through RLS policies

### Policy Summary by Table

| Table | Public (anon) | Authenticated | University Admin | Super Admin |
|-------|---------------|---------------|------------------|-------------|
| `universities` | SELECT (active only) | SELECT all | — | ALL |
| `profiles` | — | SELECT/UPDATE own | — | — |
| `university_memberships` | — | SELECT own | SELECT/UPDATE own univ | ALL |
| `user_roles` | — | SELECT own | SELECT own univ | ALL |
| `programs` | SELECT (active) | SELECT if member | ALL own univ | ALL |
| `semesters` | SELECT (active programs) | SELECT if member | ALL own univ | ALL |
| `sections` | — | SELECT if member | ALL own univ | ALL |
| `subjects` | SELECT (active) | SELECT if member | ALL own univ | ALL |

### Security Helper Functions (Hardened — Migration 0004)

All functions are `SECURITY DEFINER` with `SET search_path = ''` (empty) to prevent search_path injection. **Caller-controllable `p_user_id` parameters have been removed** — functions now only query the current user via `auth.uid()` internally.

| Function | Purpose |
|----------|---------|
| `is_university_member(university_id)` | Check if current user has active + verified membership |
| `has_role(role, university_id?)` | Check if current user has specific role (validates role against approved set) |
| `is_super_admin()` | Check if current user is global super_admin |
| `is_university_admin(university_id)` | Check if current user is university_admin for given university |

**Removed:** `is_moderator()` — was defined but never used by any RLS policy.

**EXECUTE grants:** Revoked from `PUBLIC`, granted only to `authenticated` (RLS policies invoke as table owner via SECURITY DEFINER, no direct caller execution needed).

---

## Composite Foreign Keys (Cross-University Protection)

Critical integrity constraints prevent orphaned or cross-university references:

```sql
-- sections.semester_id must belong to the same program AND university
ALTER TABLE sections ADD CONSTRAINT fk_sections_semester_program
    FOREIGN KEY (university_id, program_id, semester_id)
    REFERENCES semesters(university_id, program_id, id);

-- subjects.semester_id must belong to the same program AND university
ALTER TABLE subjects ADD CONSTRAINT fk_subjects_semester_program
    FOREIGN KEY (university_id, program_id, semester_id)
    REFERENCES semesters(university_id, program_id, id);
```

---

## Migration Files

| File | Description |
|------|-------------|
| `0001_initial_schema.sql` | All tables, indexes, constraints, triggers |
| `0002_rls_policies.sql` | RLS enablement, policies, security helper functions (original signatures with p_user_id) |
| `0003_seed_data.sql` | JG University + 5 B.Tech programs + 8 semesters each |
| `0004_security_function_hardening.sql` | **Removes p_user_id from helper functions, revokes PUBLIC execute, grants authenticated execute, updates user_roles policy, drops is_moderator** |
| `0005_profile_auto_creation.sql` | **Trigger on auth.users for automatic profile creation on first authentication. Reads Google OAuth metadata (full_name, name, avatar_url, picture), generates unique username via retry loop with ON CONFLICT (username) DO NOTHING + GET DIAGNOSTICS to avoid TOCTOU race conditions. ON CONFLICT (id) DO NOTHING preserves existing profiles. Function owner explicitly set to postgres (superuser) for RLS bypass. No GRANT to authenticated.** |
| `0021_grant_baseline_privileges_feature_tables.sql` | **Baseline table-level GRANTs missing since project bootstrap: SELECT on `announcements`/`calendar_events` to anon + authenticated, SELECT on `study_resources` to anon, INSERT/UPDATE/DELETE on all three to authenticated. Fixes 42501 "permission denied" on /api/announcements and /api/calendar-events (RLS was never reached because the REST role had no table privileges).** |

**Order matters:** Run in sequence (0001 → 0002 → 0003 → 0004 → 0005).

> **Read-only diagnostic (not a migration):** `supabase/DIAGNOSTICS_study_resources_visibility.sql` (prepared 2026-12-10 for the admin publishing workflow audit) contains ONLY SELECT/SHOW statements. It has NOT been executed. Run it in the SQL Editor only with explicit approval, and apply the underlying migrations (0015–0022) it references before relying on its PASS results.


---

## Applying Migrations

### Option 1: Supabase SQL Editor (Recommended for review)

1. Open Supabase Dashboard → SQL Editor
2. Create new query
3. Copy/paste each migration file **in order**
4. Run each separately, verify success before proceeding

### Option 2: Supabase CLI

```bash
# Link to your project (one-time)
supabase link --project-ref <your-project-ref>

# Push migrations
supabase db push

# Or apply specific migration
supabase migration up --include-all
```

### Option 3: Direct psql

```bash
psql "postgresql://postgres:<password>@db.<project>.supabase.co:5432/postgres" \
  -f supabase/migrations/0001_initial_schema.sql

psql "postgresql://postgres:<password>@db.<project>.supabase.co:5432/postgres" \
  -f supabase/migrations/0002_rls_policies.sql

psql "postgresql://postgres:<password>@db.<project>.supabase.co:5432/postgres" \
  -f supabase/migrations/0003_seed_data.sql
```

---

## Adding Future Universities

```sql
-- 1. Insert university
INSERT INTO universities (name, slug, city, state, country, website, is_active)
VALUES ('New University', 'new-university', 'City', 'State', 'India', 'https://example.edu', true);

-- 2. Add programs (repeat per program)
INSERT INTO programs (university_id, name, code, degree_type, duration_years, is_active)
VALUES ('<university-uuid>', 'B.Tech Computer Science', 'BTECH-CSE', 'bachelor', 4, true);

-- 3. Add semesters (repeat per program)
INSERT INTO semesters (university_id, program_id, semester_number, name)
VALUES ('<university-uuid>', '<program-uuid>', 1, 'Semester 1');
-- ... repeat for semesters 2-8

-- 4. Assign university_admin role to first admin user
INSERT INTO user_roles (user_id, university_id, role)
VALUES ('<admin-user-uuid>', '<university-uuid>', 'university_admin');
```

---

## Super Admin Bootstrap Procedure (CRITICAL)

**The initial super_admin role CANNOT be assigned via application code.** It requires direct database access with `service_role` privileges.

### Procedure (Supabase Dashboard → SQL Editor)

```sql
-- 1. Create your user account via Google OAuth (Sign up in the app)
-- 2. Get your user UUID from auth.users
SELECT id, email FROM auth.users WHERE email = 'your-email@domain.com';

-- 3. Run this with service_role (Supabase Dashboard SQL Editor):
INSERT INTO user_roles (user_id, university_id, role)
VALUES ('<your-user-uuid>'::uuid, NULL, 'super_admin')
ON CONFLICT (user_id, university_id, role) DO NOTHING;

-- 4. Verify
SELECT * FROM user_roles WHERE role = 'super_admin' AND university_id IS NULL;
```

**Why this design:** No code path can create the first super_admin (chicken-and-egg). The `service_role` bypasses RLS and is only available in Supabase Dashboard/CLI — never in client code.

---

## Verification Checklist

After applying migrations, verify:

- [ ] All 8 tables exist: `universities`, `profiles`, `university_memberships`, `user_roles`, `programs`, `semesters`, `sections`, `subjects`
- [ ] RLS enabled on all tables (`SELECT * FROM pg_tables WHERE rowsecurity = true;`)
- [ ] Policies exist for each table (`SELECT * FROM pg_policies;`)
- [ ] Security functions exist and executable by `authenticated` (via SECURITY DEFINER, no direct GRANT needed)
- [ ] Composite FKs on `sections` and `subjects` prevent cross-university references
- [ ] Unique constraints prevent duplicate memberships, programs, semesters, sections, subjects
- [ ] JG University seeded with 5 B.Tech programs, 8 semesters each
- [ ] `updated_at` triggers work on all tables with the column
- [ ] Super admin bootstrap completed (see procedure above)
- [ ] **Migration 0005: Trigger `on_auth_user_created` exists on `auth.users` and is enabled**
- [ ] **Migration 0005: Function `handle_new_user_profile()` is SECURITY DEFINER with `SET search_path = ''`**
- [ ] **Migration 0005: Function owner is `postgres` (superuser)**
- [ ] **Migration 0005: No GRANT EXECUTE to `authenticated` (only REVOKE from PUBLIC)**
- [ ] **Migration 0005: No duplicate profile IDs exist (`SELECT id, count(*) FROM profiles GROUP BY id HAVING count(*) > 1`)**
- [ ] **Migration 0005: No duplicate usernames exist**
- [ ] **Migration 0005: Existing profiles remain intact after migration (count recorded)**
- [ ] **Migration 0005: Function reads Google metadata from `raw_user_meta_data` (full_name, name, avatar_url, picture)**
- [ ] **Migration 0005: Function generates unique username via retry loop with ON CONFLICT (username) DO NOTHING + GET DIAGNOSTICS (no TOCTOU race)**
- [ ] **Migration 0005: Profiles table does NOT have FORCE ROW LEVEL SECURITY enabled**

### Running Migration 0005 Verification

```bash
# In Supabase Dashboard → SQL Editor:
# 1. Apply migration 0005_profile_auto_creation.sql
# 2. Copy/paste contents of verification/verify_migration_0005.sql
# 3. Run and verify all PASS results
```

**Verification Files (Migration 0005):**

| File | Purpose |
|------|---------|
| `verification/verify_migration_0005.sql` | 11 sections of SELECT queries verifying trigger, function, grants, ownership, RLS status, data integrity |

---

## Security Notes

- **Never** use `service_role` key in client-side code
- All client access uses `anon` or authenticated user's JWT via Supabase SSR clients
- Membership verification is **separate** from Google OAuth
- Recursive RLS policies avoided by using `SECURITY DEFINER` helper functions
- `SET search_path = ''` (empty) on all functions prevents search_path injection attacks
- **No caller-controllable `p_user_id`** on security functions — eliminates information disclosure via user enumeration
- **PUBLIC execute revoked** on all SECURITY DEFINER functions — defense-in-depth
- University isolation enforced at both application and database level

---

## Seed Data Verification (Phase 2B2)

Migration `0003_seed_data.sql` seeds JG University with 5 B.Tech programs and 40 semesters. Verification is performed via read-only queries — **no DDL/DML**.

### Verification Files

| File | Purpose |
|------|---------|
| `verification/verify_seed_data.sql` | 7 sections of SELECT queries verifying all seed data attributes |
| `verification/SEED_VERIFICATION_REPORT.md` | **Completed report** with actual verification results (2026-11-26) |

### Running Verification

1. Apply migrations 0001 → 0002 → 0003 → 0004 in order
2. Open Supabase Dashboard → SQL Editor
3. Copy/paste contents of `verification/verify_seed_data.sql`
4. Run and compare all `verification_result` columns to "PASS"
5. Record results in `verification/SEED_VERIFICATION_REPORT.md`

### Expected Results Summary

| Entity | Expected Count | Verification |
|--------|---------------|--------------|
| Universities | 1 (JG University) | slug=`jg-university`, is_active=true |
| Programs | 5 (B.Tech CSE, IT, ECE, ME, CE) | degree_type=bachelor, duration_years=4, is_active=true |
| Semesters | 40 (8 per program) | semester_number 1-8, name='Semester N' |
| Composite FK Index | 1 | `idx_semesters_univ_prog_id` on semesters(university_id, program_id, id) |

### Prototype Data Notice

⚠️ **All academic data is DEMONSTRATION / PROTOTYPE DATA ONLY.** Program names, codes, and semester structures are reference implementations — not official JG University academic data.

---

## Next Phase (2B2)

Phase 2B2 will implement:
- Authentication UI (signup, login, email verification)
- University membership request flow
- Admin dashboard for membership verification
- Profile management
- Role assignment interface (super_admin only)