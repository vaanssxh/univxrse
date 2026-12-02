import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { canAccessUniversity, getAdminScope, isUuid } from "@/lib/roles";
import type { StorageError } from "@supabase/storage-js";

/**
 * Exam-timetable publishing via the study_resources infrastructure.
 *
 * Timetables are PDF documents stored in the private `study-resources`
 * bucket and tracked as study_resources rows with category =
 * 'exam_timetable'. Publishing a new version archives the previously
 * approved version for the same university / program / semester /
 * academic year — old timetables are never overwritten.
 *
 * All handlers run under RLS (anon key + session cookies) and enforce
 * server-side ownership: super_admin → any university, university_admin →
 * own university only.
 */

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB, matches bucket limit

const TIMETABLE_STATUSES = ["pending", "approved", "archived"] as const;
type TimetableStatus = (typeof TIMETABLE_STATUSES)[number];

type TimetableRow = {
  id: string;
  university_id: string;
  program_id: string | null;
  semester_id: string | null;
  title: string;
  description: string | null;
  category: string;
  academic_year: string | null;
  exam_session: string | null;
  source: string | null;
  file_path: string;
  storage_path: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/** 1. Validate session + admin scope for a request. */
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

/** Archive previously approved exam timetables for the same target. */
async function archivePreviousTimetables(
  supabase: Awaited<ReturnType<typeof createClient>>,
  target: {
    university_id: string;
    program_id: string | null;
    semester_id: string | null;
    academic_year: string | null;
    excludeId?: string;
  }
) {
  let query = supabase
    .from("study_resources")
    .update({ status: "archived" })
    .eq("category", "exam_timetable")
    .eq("status", "approved")
    .eq("university_id", target.university_id);

  if (target.academic_year) query = query.eq("academic_year", target.academic_year);
  else query = query.is("academic_year", null);

  if (target.program_id) query = query.eq("program_id", target.program_id);
  else query = query.is("program_id", null);

  if (target.semester_id) query = query.eq("semester_id", target.semester_id);
  else query = query.is("semester_id", null);

  if (target.excludeId) query = query.neq("id", target.excludeId);

  const { error } = await query;
  if (error) throw error;
}

// GET /api/timetables?university_id=&status=&academic_year=
// Admin: list exam timetables. University admins are scoped to their own
// universities (enforced by RLS + this handler).
export async function GET(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope, user } = authz;

  try {
    const { searchParams } = new URL(request.url);
    const universityId = searchParams.get("university_id") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const academicYear = searchParams.get("academic_year") ?? undefined;

    if (universityId && !isUuid(universityId)) {
      return NextResponse.json({ error: "Invalid university_id" }, { status: 400 });
    }
    if (universityId && !canAccessUniversity(scope, universityId)) {
      return NextResponse.json({ error: "Not authorized for this university" }, { status: 403 });
    }
    if (status && !TIMETABLE_STATUSES.includes(status as TimetableStatus)) {
      return NextResponse.json({ error: "Invalid status filter" }, { status: 400 });
    }

    let query = supabase
      .from("study_resources")
      .select("id, university_id, program_id, semester_id, academic_year, title, description, category, status, file_path, storage_path, created_at, updated_at")
      .eq("category", "exam_timetable")
      .order("created_at", { ascending: false })
      .limit(50);

    if (universityId) {
      query = query.eq("university_id", universityId);
    } else if (scope.isSuper) {
      // No filter for super admin: see all universities
    } else {
      query = query.in("university_id", scope.uniAdminUniversities);
    }
    if (status) query = query.eq("status", status);
    if (academicYear) query = query.eq("academic_year", academicYear);

    const { data, error } = await query;
    if (error) {
      console.error("Timetable list error:", error);
      return NextResponse.json({ error: "Failed to list timetables" }, { status: 500 });
    }

    return NextResponse.json({ timetables: (data ?? []) as TimetableRow[], count: data?.length ?? 0 });
  } catch (error) {
    console.error("Timetable list error:", error);
    void user;
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/timetables — multipart form: file (PDF) + metadata.
// Fields: file, title, description, university_id, program_id, semester_id,
// academic_year, exam_session, source, publish ("true"|"false").
export async function POST(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, user, scope } = authz;

  try {
    const form = await request.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
    }

    const file = form.get("file");
    const title = String(form.get("title") ?? "").trim();
    const description = form.get("description") ? String(form.get("description")) : null;
    const bodyUniversityId = form.get("university_id") ? String(form.get("university_id")) : null;
    const programId = form.get("program_id") ? String(form.get("program_id")) : null;
    const semesterId = form.get("semester_id") ? String(form.get("semester_id")) : null;
    const academicYear = form.get("academic_year") ? String(form.get("academic_year")) : null;
    const examSession = form.get("exam_session") ? String(form.get("exam_session")) : null;
    const source = form.get("source") ? String(form.get("source")) : null;
    const publish = form.get("publish") === "true";

    // Validate
    if (!title) {
      return NextResponse.json({ error: "Missing required field: title" }, { status: 400 });
    }
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Missing PDF file" }, { status: 400 });
    }
    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are accepted" }, { status: 400 });
    }
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "File exceeds the 10 MB limit" }, { status: 400 });
    }
    if (programId && !isUuid(programId)) {
      return NextResponse.json({ error: "Invalid program_id" }, { status: 400 });
    }
    if (semesterId && !isUuid(semesterId)) {
      return NextResponse.json({ error: "Invalid semester_id" }, { status: 400 });
    }

    // Resolve university ownership
    let universityId: string;
    if (scope.isSuper && !scope.uniAdminUniversities.length) {
      if (!bodyUniversityId || !isUuid(bodyUniversityId)) {
        return NextResponse.json({ error: "Missing required field: university_id" }, { status: 400 });
      }
      universityId = bodyUniversityId;
    } else if (scope.isSuper) {
      // Super admin who is also a uni admin: accept their pick or the body value
      if (bodyUniversityId) {
        if (!isUuid(bodyUniversityId)) {
          return NextResponse.json({ error: "Invalid university_id" }, { status: 400 });
        }
        universityId = bodyUniversityId;
      } else {
        universityId = scope.uniAdminUniversities[0];
      }
    } else {
      universityId = scope.uniAdminUniversities[0];
      if (bodyUniversityId && bodyUniversityId !== universityId) {
        return NextResponse.json({ error: "Not authorized for this university" }, { status: 403 });
      }
    }

    // 1. Upload the PDF to the private bucket
    const filePath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.pdf`;
    const { error: uploadError } = await supabase.storage
      .from("study-resources")
      .upload(filePath, file, { contentType: "application/pdf" });

    if (uploadError) {
      console.error("Timetable upload error:", uploadError);
      return NextResponse.json({ error: "Failed to upload PDF" }, { status: 500 });
    }

    // 2. On publish: archive previously approved versions for this target
    if (publish) {
      try {
        await archivePreviousTimetables(supabase, {
          university_id: universityId,
          program_id: programId,
          semester_id: semesterId,
          academic_year: academicYear,
        });
      } catch (err) {
        // Roll back the orphaned upload so we don't leak files
        await supabase.storage.from("study-resources").remove([filePath]);
        console.error("Timetable archive-previous error:", err);
        return NextResponse.json({ error: "Failed to archive previous timetables" }, { status: 500 });
      }
    }

    // 3. Insert the resource row (RLS enforces uploader_id = auth.uid())
    const { data: resource, error: insertError } = await supabase
      .from("study_resources")
      .insert({
        university_id: universityId,
        program_id: programId,
        semester_id: semesterId,
        title,
        description,
        category: "exam_timetable",
        academic_year: academicYear,
        exam_session: examSession,
        source,
        file_path: filePath,
        storage_path: filePath,
        status: publish ? "approved" : "pending",
        uploader_id: user.id,
        created_by: user.id,
      })
      .select("id, university_id, program_id, semester_id, academic_year, title, description, category, status, file_path, storage_path, created_at")
      .single();

    if (insertError) {
      // Roll back the orphaned upload
      await supabase.storage.from("study-resources").remove([filePath]);
      console.error("Timetable insert error:", insertError);
      return NextResponse.json({ error: "Failed to create timetable" }, { status: 500 });
    }

    return NextResponse.json(
      { message: publish ? "Timetable published successfully" : "Timetable saved as draft", timetable: resource },
      { status: 201 }
    );
  } catch (error) {
    console.error("Timetable creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PUT /api/timetables — status transitions: { id, status: 'pending' | 'approved' | 'archived' }
// Publishing archives the previously approved version for the same target.
export async function PUT(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  try {
    const body = await request.json().catch(() => null);
    const { id, status } = body || {};

    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Missing or invalid resource ID" }, { status: 400 });
    }
    if (!TIMETABLE_STATUSES.includes(status as TimetableStatus)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const { data: resource, error: resourceError } = await supabase
      .from("study_resources")
      .select("id, university_id, program_id, semester_id, academic_year, status, category")
      .eq("id", id)
      .single();

    if (resourceError || !resource) {
      return NextResponse.json({ error: "Timetable not found" }, { status: 404 });
    }
    if (resource.category !== "exam_timetable") {
      return NextResponse.json({ error: "Resource is not an exam timetable" }, { status: 400 });
    }
    if (!canAccessUniversity(scope, resource.university_id)) {
      return NextResponse.json({ error: "Not authorized to modify this timetable" }, { status: 403 });
    }

    // Publishing: archive the previously approved version first
    if (status === "approved" && resource.status !== "approved") {
      await archivePreviousTimetables(supabase, {
        university_id: resource.university_id,
        program_id: resource.program_id,
        semester_id: resource.semester_id,
        academic_year: resource.academic_year,
        excludeId: resource.id,
      });
    }

    const { data: updated, error: updateError } = await supabase
      .from("study_resources")
      .update({ status })
      .eq("id", id)
      .select("id, university_id, program_id, semester_id, academic_year, title, description, category, status, file_path, storage_path, created_at")
      .single();

    if (updateError) {
      return NextResponse.json({ error: "Failed to update timetable" }, { status: 500 });
    }

    return NextResponse.json({ message: "Timetable updated successfully", timetable: updated }, { status: 200 });
  } catch (error) {
    console.error("Timetable update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// DELETE /api/timetables — { id } — removes the row AND the stored PDF.
// Admins of that university may delete (super_admin: any).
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

    const { data: resource, error: resourceError } = await supabase
      .from("study_resources")
      .select("id, university_id, file_path, storage_path")
      .eq("id", id)
      .single();

    if (resourceError || !resource) {
      return NextResponse.json({ error: "Timetable not found" }, { status: 404 });
    }
    if (!canAccessUniversity(scope, resource.university_id)) {
      return NextResponse.json({ error: "Not authorized to delete this timetable" }, { status: 403 });
    }

    // Remove the stored PDF FIRST (file-first). Storage removal is admin-gated
    // by RLS; a missing-object 404 is tolerated, any real storage error aborts
    // and preserves the row. Duplicate dedup via first-occurrence index.
    const paths = [resource.file_path, resource.storage_path].filter(
      (p, i, arr): p is string => Boolean(p) && arr.indexOf(p) === i
    );
    if (paths.length > 0) {
      const { error: storageError } = await supabase.storage.from("study-resources").remove(paths);
      if (storageError && (storageError as StorageError).status !== 404) {
        console.error("Timetable storage remove error (row preserved):", storageError);
        return NextResponse.json({ error: "Failed to remove stored PDF" }, { status: 500 });
      }
    }

    const { error: deleteError } = await supabase.from("study_resources").delete().eq("id", id);
    if (deleteError) {
      return NextResponse.json({ error: "Failed to delete timetable" }, { status: 500 });
    }

    return NextResponse.json({ message: "Timetable deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Timetable deletion error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
