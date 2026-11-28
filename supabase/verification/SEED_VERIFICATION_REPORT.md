# Univxrse — Seed Data Verification Report (Migration 0003)

**Date:** 2026-11-26  
**Verified By:** Manual verification via Supabase SQL Editor  
**Migration Version:** `0003_seed_data.sql`  
**Database:** JG University (Supabase project)  
**Supabase CLI Version:** N/A (executed directly in Supabase Dashboard SQL Editor)  

---

## ⚠️ Prototype Data Disclaimer

**ALL ACADEMIC DATA IN THIS SEED IS DEMONSTRATION / PROTOTYPE DATA ONLY.**

- Program names, codes, and semester structures are reference implementations
- Not official JG University academic data
- Do not treat as authoritative for academic planning, enrollment, or compliance
- No student records, actual sections, or credentials are seeded

---

## Expected Seed Data Summary

| Entity | Expected Count | Key Attributes |
|--------|---------------|----------------|
| Universities | 1 | JG University, Ahmedabad, Gujarat, India (`jg-university` slug) |
| Programs | 5 | B.Tech CSE, IT, ECE, ME, CE — all `degree_type=bachelor`, `duration_years=4`, `is_active=true` |
| Semesters | 40 | 8 semesters per program (Semester 1–8), linked via composite FK |

---

## Verification Queries Reference

All queries below reference `supabase/verification/verify_seed_data.sql`. Run that file in Supabase SQL Editor and record results here.

---

## Section 1: JG University — Existence and Attributes

### Query 1.1: University Record Verification

| Field | Expected Value | Actual Value | Pass/Fail |
|-------|---------------|--------------|-----------|
| `id` | `a1b2c3d4-e5f6-7890-abcd-ef1234567890` | `a1b2c3d4-e5f6-7890-abcd-ef1234567890` | ✅ PASS |
| `name` | `JG University` | `JG University` | ✅ PASS |
| `slug` | `jg-university` | `jg-university` | ✅ PASS |
| `city` | `Ahmedabad` | `Ahmedabad` | ✅ PASS |
| `state` | `Gujarat` | `Gujarat` | ✅ PASS |
| `country` | `India` | `India` | ✅ PASS |
| `website` | `https://jguniversity.edu.in` | `https://jguniversity.edu.in` | ✅ PASS |
| `is_active` | `true` | `true` | ✅ PASS |

**Overall Result:** ✅ **PASS** — Exact seeded record matched.

### Query 1.2: University Count

| Metric | Expected | Actual | Pass/Fail |
|--------|----------|--------|-----------|
| University count (slug = 'jg-university') | 1 | 1 | ✅ PASS |

**Overall Result:** ✅ **PASS**

---

## Section 2: B.Tech Programs — Exactly 5 Expected Programs

### Query 2.1: Program Count

| Metric | Expected | Actual | Pass/Fail |
|--------|----------|--------|-----------|
| Program count (university_id = JG UUID) | 5 | 5 | ✅ PASS |

**Overall Result:** ✅ **PASS**

### Query 2.2: Individual Program Verification

| Code | Expected Name | Expected UUID | Actual UUID | Degree Type | Duration | Active | Pass/Fail |
|------|--------------|---------------|-------------|-------------|----------|--------|-----------|
| BTECH-CSE | B.Tech Computer Science & Engineering | `b1c2d3e4-f5a6-7890-bcde-f12345678901` | `b1c2d3e4-f5a6-7890-bcde-f12345678901` | bachelor | 4 | true | ✅ PASS |
| BTECH-IT | B.Tech Information Technology | `c1d2e3f4-a5b6-7890-cdef-123456789012` | `c1d2e3f4-a5b6-7890-cdef-123456789012` | bachelor | 4 | true | ✅ PASS |
| BTECH-ECE | B.Tech Electronics & Communication Engineering | `d1e2f3a4-b5c6-7890-defa-234567890123` | `d1e2f3a4-b5c6-7890-defa-234567890123` | bachelor | 4 | true | ✅ PASS |
| BTECH-ME | B.Tech Mechanical Engineering | `e1f2a3b4-c5d6-7890-efab-345678901234` | `e1f2a3b4-c5d6-7890-efab-345678901234` | bachelor | 4 | true | ✅ PASS |
| BTECH-CE | B.Tech Civil Engineering | `f1a2b3c4-d5e6-7890-fabc-456789012345` | `f1a2b3c4-d5e6-7890-fabc-456789012345` | bachelor | 4 | true | ✅ PASS |

**Overall Result:** ✅ **PASS** — All 5 B.Tech programs verified with exact UUID match, correct attributes, and is_active=true.

> ⚠️ **Note:** These program definitions are DEMONSTRATION / PROTOTYPE DATA ONLY — not official JG University academic data.

---

## Section 3: Semesters — Exactly 40 Expected Records

### Query 3.1: Total Semester Count

| Metric | Expected | Actual | Pass/Fail |
|--------|----------|--------|-----------|
| Semester count (university_id = JG UUID) | 40 | 40 | ✅ PASS |

**Overall Result:** ✅ **PASS** — 40 records verified.

### Query 3.2: Semesters Per Program

| Program Code | Expected | Actual | Min Semester | Max Semester | Pass/Fail |
|--------------|----------|--------|--------------|--------------|-----------|
| BTECH-CSE | 8 | 8 | 1 | 8 | ✅ PASS |
| BTECH-IT | 8 | 8 | 1 | 8 | ✅ PASS |
| BTECH-ECE | 8 | 8 | 1 | 8 | ✅ PASS |
| BTECH-ME | 8 | 8 | 1 | 8 | ✅ PASS |
| BTECH-CE | 8 | 8 | 1 | 8 | ✅ PASS |

**Overall Result:** ✅ **PASS** — All five programs have exactly 8 semesters (1–8).

### Query 3.3: Semester Detail Verification (Sample)

Verify semesters follow pattern `semester_number` 1-8, `name` = 'Semester N':

| Program | Semester # | Name | UUID Valid | Pass/Fail |
|---------|------------|------|------------|-----------|
| BTECH-CSE | 1 | Semester 1 | ✅ Valid | ✅ PASS |
| BTECH-CSE | 2 | Semester 2 | ✅ Valid | ✅ PASS |
| BTECH-CSE | 8 | Semester 8 | ✅ Valid | ✅ PASS |
| BTECH-IT | 1 | Semester 1 | ✅ Valid | ✅ PASS |
| BTECH-IT | 8 | Semester 8 | ✅ Valid | ✅ PASS |
| BTECH-ECE | 1 | Semester 1 | ✅ Valid | ✅ PASS |
| BTECH-ECE | 8 | Semester 8 | ✅ Valid | ✅ PASS |
| BTECH-ME | 1 | Semester 1 | ✅ Valid | ✅ PASS |
| BTECH-ME | 8 | Semester 8 | ✅ Valid | ✅ PASS |
| BTECH-CE | 1 | Semester 1 | ✅ Valid | ✅ PASS |
| BTECH-CE | 8 | Semester 8 | ✅ Valid | ✅ PASS |

**Overall Result:** ✅ **PASS** — All 40 semester records returned PASS. Semester names follow 'Semester N' pattern correctly.

> ⚠️ **Note:** Semester structures are DEMONSTRATION / PROTOTYPE DATA ONLY — not official JG University academic data.

---

## Section 4: Semester-Program Referential Integrity

### Query 4.1: Orphaned Semesters Check

| Metric | Value | Pass/Fail |
|--------|-------|-----------|
| Total semesters | 40 | ✅ PASS |
| Valid program references | 40 | ✅ PASS |
| Orphaned semesters (program_id invalid) | 0 | ✅ PASS |

**Overall Result:** ✅ **PASS** — No orphaned semesters; all reference valid programs in the same university.

### Query 4.2: Composite FK Index Verification

| Index Name | Expected | Actual | Pass/Fail |
|------------|----------|--------|-----------|
| `idx_semesters_univ_prog_id` | Exists on `semesters(university_id, program_id, id)` | Unique B-tree index on `(university_id, program_id, id)` | ✅ PASS |

**Overall Result:** ✅ **PASS** — Composite FK index verified, enabling cross-university protection for sections/subjects.

---

## Section 5: University/Program Relationships

### Query 5.1: University → Programs

| University | Program Count | Program Codes (Actual) | Expected Codes | Pass/Fail |
|------------|---------------|------------------------|----------------|-----------|
| JG University | 5 | BTECH-CE, BTECH-CSE, BTECH-ECE, BTECH-IT, BTECH-ME | BTECH-CSE, BTECH-IT, BTECH-ECE, BTECH-ME, BTECH-CE | ✅ PASS |

**Overall Result:** ✅ **PASS** — University correctly linked to all 5 programs.

### Query 5.2: Program → Semesters

| Program Code | Semester Count | Min Semester | Max Semester | Pass/Fail |
|--------------|----------------|--------------|--------------|-----------|
| BTECH-CSE | 8 | 1 | 8 | ✅ PASS |
| BTECH-IT | 8 | 1 | 8 | ✅ PASS |
| BTECH-ECE | 8 | 1 | 8 | ✅ PASS |
| BTECH-ME | 8 | 1 | 8 | ✅ PASS |
| BTECH-CE | 8 | 1 | 8 | ✅ PASS |

**Overall Result:** ✅ **PASS** — All five programs have exactly 8 semesters with min=1, max=8.

---

## Section 6: Duplicate Seed Record Check

### Query 6.1: University Slug Uniqueness

| Slug | Count | Pass/Fail |
|------|-------|-----------|
| jg-university | 1 | ✅ PASS |

**Overall Result:** ✅ **PASS** — University slug count = 1.

### Query 6.2: Program Code Uniqueness (per university)

| University ID | Program Code | Count | Pass/Fail |
|---------------|--------------|-------|-----------|
| JG UUID | BTECH-CSE | 1 | ✅ PASS |
| JG UUID | BTECH-IT | 1 | ✅ PASS |
| JG UUID | BTECH-ECE | 1 | ✅ PASS |
| JG UUID | BTECH-ME | 1 | ✅ PASS |
| JG UUID | BTECH-CE | 1 | ✅ PASS |

**Overall Result:** ✅ **PASS** — Program-code duplicate query returned zero rows (no duplicates).

### Query 6.3: Semester Number Uniqueness (per program)

| Program ID | Semester Number | Count | Pass/Fail |
|------------|-----------------|-------|-----------|
| (each program) | 1-8 | 1 | ✅ PASS |

**Overall Result:** ✅ **PASS** — Semester-number duplicate query returned zero rows (no duplicates per program).

---

## Section 7: Active Status Verification

### Query 7.1: University Active Status

| Entity | is_active | Expected | Pass/Fail |
|--------|-----------|----------|-----------|
| JG University | true | true | ✅ PASS |

**Overall Result:** ✅ **PASS**

### Query 7.2: Program Active Status

| Program Code | is_active | Expected | Pass/Fail |
|--------------|-----------|----------|-----------|
| BTECH-CSE | true | true | ✅ PASS |
| BTECH-IT | true | true | ✅ PASS |
| BTECH-ECE | true | true | ✅ PASS |
| BTECH-ME | true | true | ✅ PASS |
| BTECH-CE | true | true | ✅ PASS |

**Overall Result:** ✅ **PASS** — All 5 programs have is_active=true.

### Query 7.3: Semester Active Status

| Note | Pass/Fail |
|------|-----------|
| Semesters table has no `is_active` column (per schema design) | N/A |

**Overall Result:** ✅ **N/A** — 40 semester records confirmed; no is_active column by design (intentional per schema).

---

## Summary: Expected vs Actual Counts

| Table | Expected | Actual | Result |
|-------|----------|--------|--------|
| universities | 1 | 1 | ✅ PASS |
| programs | 5 | 5 | ✅ PASS |
| semesters | 40 | 40 | ✅ PASS |

**Overall Seed Verification:** ✅ **PASS — Seed data verification completed**

---

## Verification Execution Summary

All checks were **manually executed in Supabase SQL Editor** on 2026-11-26 using the queries from `supabase/verification/verify_seed_data.sql`. Results reflect live database state, not assumptions.

> ⚠️ **Prototype Data Notice:** The seeded programs and semesters remain DEMONSTRATION / PROTOTYPE DATA ONLY. They are reference implementations and not official JG University academic data.

---

## Discrepancy Investigation (If Any Failures)

If any verification fails, document here:

| Section | Query | Expected | Actual | Investigation Notes | Resolution |
|---------|-------|----------|--------|---------------------|------------|
| | | | | | |
| | | | | | |
| | | | | | |

---

## Sign-off

**Verifier:** Manual verification via Supabase SQL Editor  
**Date:** 2026-11-26

**Notes:** All 7 verification sections passed. Seed data from migration 0003_seed_data.sql confirmed intact and correct. No discrepancies found.

---

## Quick Reference: UUIDs Used in Seed Migration

```
Universities:
  JG University:  a1b2c3d4-e5f6-7890-abcd-ef1234567890

Programs (all university_id = JG UUID):
  BTECH-CSE:  b1c2d3e4-f5a6-7890-bcde-f12345678901
  BTECH-IT:   c1d2e3f4-a5b6-7890-cdef-123456789012
  BTECH-ECE:  d1e2f3a4-b5c6-7890-defa-234567890123
  BTECH-ME:   e1f2a3b4-c5d6-7890-efab-345678901234
  BTECH-CE:   f1a2b3c4-d5e6-7890-fabc-456789012345

Semesters:
  40 records: 8 per program, semester_number 1-8, name 'Semester N'
```