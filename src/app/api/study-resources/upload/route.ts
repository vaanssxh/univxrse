import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { canAccessUniversity, getAdminScope, isUuid } from "@/lib/roles";
import type { StorageError } from "@supabase/storage-js";

/**
 * /api/study-resources/upload — admin-only study resource management.
 *
 * POST (multipart): upload a PDF to the private `study-resources` bucket and
 * insert a study_resources row. Fields:
 *   file, title, description, category, university_id, program_id,
 *   semester_id, academic_year, exam_session, source, publish ("true"|"false")
 *
 * PUT (json): { id, status?, title?, description?, academic_year?, exam_session?, source? }
 * DELETE (json): { id } — removes the stored PDF FIRST, then the row (row-first
 * delete with unchecked storage cleanup would orphan files; on storage failure the
 * row is preserved and a 500 returned).
 *
 * Runs under RLS (anon key + session cookies). Server-side ownership:
 * super_admin → any university; university_admin → own university only.
 * Multi-role users are handled via getAdminScope (no .single()).
 */

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB, matches bucket limit

const RESOURCE_CATEGORIES = [
  "study_material",
  "exam_timetable",
  "seating_arrangement",
  "question_paper",
  "academic_notice",
  "other",
] as const;

const RESOURCE_STATUSES = ["pending", "approved", "rejected", "archived"] as const;

const RESOURCE_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

function isMissingObjectError(error: StorageError | null): boolean {
  return error?.status === 404;
}

/** Resolve the caller: authenticated user + admin scope. Fails closed. */
async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false as const, res: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const scope = await getAdminScope(supabase, user.id);
  if (!scope) {
    return { ok: false as const, res: NextResponse.json({ error: "Failed to resolve admin role" }, { status: 500 }) };
  }
  if (!scope.isAdmin) {
    return { ok: false as const, res: NextResponse.json({ error: "Insufficient permissions. Admin role required." }, { status: 403 }) };
  }

  return { ok: true as const, supabase, user, scope };
}

/**
 * Resolve the target university for an upload:
 * - super_admin without uni-admin rows → must supply university_id (UUID)
 * - otherwise → own university(s); body value must match.
 */
function resolveUniversity(
  scope: { isSuper: boolean; uniAdminUniversities: string[] },
  bodyUniversityId: string | null
): { ok: true; universityId: string } | { ok: false; error: string } {
  const firstOwn = scope.uniAdminUniversities[0];
  if (!scope.isSuper) {
    if (!firstOwn) {
      return { ok: false, error: "No university admin role found" };
    }
    if (bodyUniversityId && bodyUniversityId !== firstOwn) {
      return { ok: false, error: "Not authorized for this university" };
    }
    return { ok: true, universityId: firstOwn };
  }

  // super_admin
  if (bodyUniversityId) {
    if (!isUuid(bodyUniversityId)) return { ok: false, error: "Invalid university_id" };
    return { ok: true, universityId: bodyUniversityId };
  }
  if (firstOwn) return { ok: true, universityId: firstOwn };
  return { ok: false, error: "Missing required field: university_id" };
}

export async function POST(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, user, scope } = authz;

  try {
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
    }

    const file = formData.get("file");
    const title = String(formData.get("title") ?? "").trim();
    const description = formData.get("description") ? String(formData.get("description")) : null;
    const category = (String(formData.get("category") ?? "study_material") || "study_material") as string;
    const priority = (String(formData.get("priority") ?? "normal") || "normal") as string;
    const bodyUniversityId = formData.get("university_id") ? String(formData.get("university_id")) : null;
    const programId = formData.get("program_id") ? String(formData.get("program_id")) : null;
    const semesterId = formData.get("semester_id") ? String(formData.get("semester_id")) : null;
    const academicYear = formData.get("academic_year") ? String(formData.get("academic_year")) : null;
    const examSession = formData.get("exam_session") ? String(formData.get("exam_session")) : null;
    const source = formData.get("source") ? String(formData.get("source")) : null;
    const publish = formData.get("publish") === "true";

    // 1. Validate required fields
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Missing required field: file" }, { status: 400 });
    }
    if (!title) {
      return NextResponse.json({ error: "Missing required field: title" }, { status: 400 });
    }
    if (!RESOURCE_CATEGORIES.includes(category as (typeof RESOURCE_CATEGORIES)[number])) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    if (!RESOURCE_PRIORITIES.includes(priority as (typeof RESOURCE_PRIORITIES)[number])) {
      return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
    }
    if (programId && !isUuid(programId)) {
      return NextResponse.json({ error: "Invalid program_id" }, { status: 400 });
    }
    if (semesterId && !isUuid(semesterId)) {
      return NextResponse.json({ error: "Invalid semester_id" }, { status: 400 });
    }

    // 2. Validate file (PDF only, 10 MB max)
    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are allowed" }, { status: 400 });
    }
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "File size exceeds 10 MB limit" }, { status: 400 });
    }

    // 3. Resolve university ownership
    const uni = resolveUniversity(scope, bodyUniversityId);
    if (!uni.ok) {
      return NextResponse.json({ error: uni.error }, { status: uni.error.includes("Not authorized") || uni.error.includes("Invalid university_id") ? 403 : 400 });
    }

    // 4. Upload to the private bucket (user's own folder, per storage RLS)
    const filePath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("study-resources")
      .upload(filePath, file, { contentType: "application/pdf" });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return NextResponse.json({ error: "Failed to upload file to storage" }, { status: 500 });
    }

    // 5. Publishing an exam timetable archives previously approved versions
    if (publish && category === "exam_timetable") {
      let query = supabase
        .from("study_resources")
        .update({ status: "archived" })
        .eq("category", "exam_timetable")
        .eq("status", "approved")
        .eq("university_id", uni.universityId);

      if (academicYear) query = query.eq("academic_year", academicYear);
      else query = query.is("academic_year", null);

      if (programId) query = query.eq("program_id", programId);
      else query = query.is("program_id", null);

      if (semesterId) query = query.eq("semester_id", semesterId);
      else query = query.is("semester_id", null);

      const { error: archiveError } = await query;
      if (archiveError) {
        await supabase.storage.from("study-resources").remove([filePath]);
        console.error("Timetable archive-previous error:", archiveError);
        return NextResponse.json({ error: "Failed to archive previous timetables" }, { status: 500 });
      }
    }

    // 6. Insert the resource row (RLS enforces uploader_id = auth.uid())
    const { data: resource, error: insertError } = await supabase
      .from("study_resources")
      .insert({
        university_id: uni.universityId,
        program_id: programId,
        semester_id: semesterId,
        title,
        description,
        category,
        priority,
        academic_year: academicYear,
        exam_session: examSession,
        source,
        file_path: filePath,
        storage_path: filePath,
        status: publish ? "approved" : "pending",
        uploader_id: user.id,
        created_by: user.id,
      })
      .select()
      .single();

    if (insertError) {
      await supabase.storage.from("study-resources").remove([filePath]);
      console.error("Database insert error:", insertError);
      return NextResponse.json({ error: "Failed to create resource record" }, { status: 500 });
    }

    return NextResponse.json(
      { message: publish ? "Resource uploaded and published" : "Resource uploaded as draft", resource },
      { status: 201 }
    );
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  try {
    const body = await request.json().catch(() => null);
    const {
      id,
      status,
      title,
      description,
      category,
      priority,
      university_id: bodyUniversityId,
      program_id: programId,
      semester_id: semesterId,
      academic_year: academicYear,
      exam_session: examSession,
      source,
    } = body || {};

    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Missing or invalid resource ID" }, { status: 400 });
    }
    if (status && !RESOURCE_STATUSES.includes(status as (typeof RESOURCE_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    if (category && !RESOURCE_CATEGORIES.includes(category as (typeof RESOURCE_CATEGORIES)[number])) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    if (priority && !RESOURCE_PRIORITIES.includes(priority as (typeof RESOURCE_PRIORITIES)[number])) {
      return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
    }
    if (bodyUniversityId && !isUuid(bodyUniversityId)) {
      return NextResponse.json({ error: "Invalid university_id" }, { status: 400 });
    }
    if (programId && !isUuid(programId)) {
      return NextResponse.json({ error: "Invalid program_id" }, { status: 400 });
    }
    if (semesterId && !isUuid(semesterId)) {
      return NextResponse.json({ error: "Invalid semester_id" }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("study_resources")
      .select("id, university_id")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: "Resource not found" }, { status: 404 });
    }
    if (!canAccessUniversity(scope, existing.university_id)) {
      return NextResponse.json({ error: "Not authorized to modify this resource" }, { status: 403 });
    }

    const updates: Record<string, unknown> = {};

    // Handle university_id update — university admins cannot retarget to a foreign university
    // (RLS WITH CHECK in 0017 will also block this, but validate early for better UX)
    if (bodyUniversityId !== undefined) {
      if (bodyUniversityId === "") {
        // Allow clearing university_id (super admin only effectively, but RLS will enforce)
        updates.university_id = null;
      } else {
        if (!canAccessUniversity(scope, bodyUniversityId)) {
          return NextResponse.json({ error: "Not authorized for this university" }, { status: 403 });
        }
        updates.university_id = bodyUniversityId;
      }
    }

    // Handle program_id and semester_id (empty string → null to allow clearing)
    if (programId !== undefined) {
      updates.program_id = programId === "" ? null : programId;
    }
    if (semesterId !== undefined) {
      updates.semester_id = semesterId === "" ? null : semesterId;
    }

    if (status) updates.status = status;
    if (typeof title === "string" && title.trim()) updates.title = title.trim();
    if (description !== undefined) updates.description = description;
    if (category) updates.category = category;
    if (priority) updates.priority = priority;
    if (academicYear !== undefined) updates.academic_year = academicYear;
    if (examSession !== undefined) updates.exam_session = examSession;
    if (source !== undefined) updates.source = source;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updatable fields provided" }, { status: 400 });
    }

    const { data: updated, error: updateError } = await supabase
      .from("study_resources")
      .update(updates)
      .eq("id", id)
      .select("id, university_id, program_id, semester_id, academic_year, title, description, category, priority, status, file_path, storage_path, created_at")
      .single();

    if (updateError) {
      return NextResponse.json({ error: "Failed to update resource" }, { status: 500 });
    }

    return NextResponse.json({ message: "Resource updated successfully", resource: updated }, { status: 200 });
  } catch (error) {
    console.error("Update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  try {
    const body = await request.json().catch(() => null);
    const { id } = body || {};

    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Missing or invalid resource ID" }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("study_resources")
      .select("id, university_id, file_path, storage_path")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: "Resource not found" }, { status: 404 });
    }
    if (!canAccessUniversity(scope, existing.university_id)) {
      return NextResponse.json({ error: "Not authorized to delete this resource" }, { status: 403 });
    }

    // 1. Remove stored files FIRST (file-first so a failed delete leaves the
    // row intact). Storage removal is admin-gated by RLS; a 404 for a missing
    // object is tolerated, any real error aborts without deleting the row.
    const paths = [existing.file_path, existing.storage_path].filter(
      (p, i, arr): p is string => Boolean(p) && arr.indexOf(p) === i
    );
    if (paths.length > 0) {
      const { error: storageError } = await supabase.storage
        .from("study-resources")
        .remove(paths);
      if (storageError && !isMissingObjectError(storageError)) {
        console.error("Storage remove error (row preserved):", storageError);
        return NextResponse.json(
          { error: "Failed to remove stored file" },
          { status: 500 }
        );
      }
    }

    // 2. Delete the row
    const { error: deleteError } = await supabase.from("study_resources").delete().eq("id", id);
    if (deleteError) {
      return NextResponse.json({ error: "Failed to delete resource" }, { status: 500 });
    }

    return NextResponse.json({ message: "Resource deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
