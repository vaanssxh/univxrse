import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { canAccessUniversity, getAdminScope, isUuid } from "@/lib/roles";

/**
 * /api/announcements — admin-only announcement management.
 *
 * GET    ?university_id=&status=&priority= — list announcements
 *          (admins see draft/archived/withdrawn rows for their universities;
 *          the 0016 admin-view RLS policy makes this possible under RLS)
 * POST   create — { title, content?, priority?, audience?, source?, status?,
 *          university_id?, program_id?, semester_id?, section_id? }
 *          status defaults to "draft"; publish via PUT when ready.
 * PUT    edit + status transitions: { id, title?, content?, priority?,
 *          audience?, source?, status? }
 *          - transition to "published" maintains published_at
 *          - transition to "archived" maintains archived_at
 * DELETE { id } — super_admin only (0007 RLS: "Super admins can manage
 *          announcements"). University admins withdraw instead.
 *
 * Runs under RLS (anon key + session cookies). super_admin → any university;
 * university_admin → own university only. Multi-role safe (no .single()).
 */

const ANNOUNCEMENT_STATUSES = ["draft", "published", "archived", "withdrawn"] as const;
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
const AUDIENCES = ["all", "students", "faculty", "staff", "university_admin"] as const;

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
 * Resolve the university for a create/update:
 * - university_admin → own university (body value must match, if given)
 * - super_admin → body university_id (optional: null = system-wide)
 */
function resolveCreateUniversity(
  scope: { isSuper: boolean; uniAdminUniversities: string[] },
  bodyUniversityId: string | null
): { ok: true; universityId: string | null } | { ok: false; error: string; status: number } {
  if (!scope.isSuper) {
    const own = scope.uniAdminUniversities[0];
    if (!own) return { ok: false, error: "No university admin role found", status: 403 };
    if (bodyUniversityId && bodyUniversityId !== own) {
      return { ok: false, error: "Not authorized for this university", status: 403 };
    }
    return { ok: true, universityId: own };
  }

  // super_admin: optional university_id (null → system-wide)
  if (bodyUniversityId && !isUuid(bodyUniversityId)) {
    return { ok: false, error: "Invalid university_id", status: 400 };
  }
  return { ok: true, universityId: bodyUniversityId ?? null };
}

// GET /api/announcements?university_id=&status=&priority=
export async function GET(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  try {
    const { searchParams } = new URL(request.url);
    const universityId = searchParams.get("university_id") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const priority = searchParams.get("priority") ?? undefined;

    if (universityId && !isUuid(universityId)) {
      return NextResponse.json({ error: "Invalid university_id" }, { status: 400 });
    }
    if (universityId && !canAccessUniversity(scope, universityId)) {
      return NextResponse.json({ error: "Not authorized for this university" }, { status: 403 });
    }
    if (status && !ANNOUNCEMENT_STATUSES.includes(status as (typeof ANNOUNCEMENT_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status filter" }, { status: 400 });
    }
    if (priority && !PRIORITIES.includes(priority as (typeof PRIORITIES)[number])) {
      return NextResponse.json({ error: "Invalid priority filter" }, { status: 400 });
    }

    let query = supabase
      .from("announcements")
      .select("id, university_id, title, priority, status, published_at, archived_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (universityId) {
      query = query.eq("university_id", universityId);
    } else if (scope.isSuper) {
      // super admin: all universities
    } else {
      query = query.in("university_id", scope.uniAdminUniversities);
    }
    if (status) query = query.eq("status", status);
    if (priority) query = query.eq("priority", priority);

    const { data, error } = await query;
    if (error) {
      console.error("Announcement list error:", error);
      return NextResponse.json({ error: "Failed to list announcements" }, { status: 500 });
    }

    return NextResponse.json({ announcements: data ?? [], count: data?.length ?? 0 });
  } catch (error) {
    console.error("Announcement list error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/announcements — create (status defaults to "draft")
export async function POST(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, user, scope } = authz;

  try {
    const body = await request.json().catch(() => null);
    const {
      title,
      content,
      priority,
      audience,
      source,
      status,
      university_id: bodyUniversityId,
      program_id: programId,
      semester_id: semesterId,
      section_id: sectionId,
    } = (body || {}) as Record<string, unknown>;

    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Missing required field: title" }, { status: 400 });
    }
    if (priority !== undefined && !PRIORITIES.includes(priority as string as (typeof PRIORITIES)[number])) {
      return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
    }
    if (audience !== undefined && !AUDIENCES.includes(audience as string as (typeof AUDIENCES)[number])) {
      return NextResponse.json({ error: "Invalid audience" }, { status: 400 });
    }
    if (status !== undefined && !ANNOUNCEMENT_STATUSES.includes(status as string as (typeof ANNOUNCEMENT_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    for (const [name, value] of [
      ["program_id", programId],
      ["semester_id", semesterId],
      ["section_id", sectionId],
    ] as const) {
      if (value !== undefined && value !== null && !isUuid(value)) {
        return NextResponse.json({ error: `Invalid ${name}` }, { status: 400 });
      }
    }

    const uni = resolveCreateUniversity(scope, typeof bodyUniversityId === "string" ? bodyUniversityId : null);
    if (!uni.ok) {
      return NextResponse.json({ error: uni.error }, { status: uni.status });
    }

    // Maintain published_at when created directly as published
    const finalStatus = (status as string) || "draft";
    const { data: announcement, error: insertError } = await supabase
      .from("announcements")
      .insert({
        title: title.trim(),
        content: typeof content === "string" ? content : null,
        priority: priority || "normal",
        audience: audience || "all",
        source: typeof source === "string" ? source : null,
        university_id: uni.universityId,
        program_id: (programId as string) ?? null,
        semester_id: (semesterId as string) ?? null,
        section_id: (sectionId as string) ?? null,
        status: finalStatus,
        published_at: finalStatus === "published" ? new Date().toISOString() : null,
        created_by: user.id,
      })
      .select("id, university_id, title, priority, status, published_at, created_at")
      .single();

    if (insertError) {
      console.error("Announcement insert error:", insertError);
      return NextResponse.json({ error: "Failed to create announcement" }, { status: 500 });
    }

    return NextResponse.json(
      { message: finalStatus === "published" ? "Announcement published successfully" : "Announcement created as draft", announcement },
      { status: 201 }
    );
  } catch (error) {
    console.error("Announcement creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PUT /api/announcements — full edit + status transitions
export async function PUT(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  try {
    const body = await request.json().catch(() => null);
    const { id, title, content, priority, audience, source, status } = (body || {}) as Record<string, unknown>;

    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Missing or invalid announcement ID" }, { status: 400 });
    }
    if (priority !== undefined && !PRIORITIES.includes(priority as string as (typeof PRIORITIES)[number])) {
      return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
    }
    if (audience !== undefined && !AUDIENCES.includes(audience as string as (typeof AUDIENCES)[number])) {
      return NextResponse.json({ error: "Invalid audience" }, { status: 400 });
    }
    if (status !== undefined && !ANNOUNCEMENT_STATUSES.includes(status as string as (typeof ANNOUNCEMENT_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("announcements")
      .select("id, university_id, status, published_at, archived_at")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
    }
    if (!canAccessUniversity(scope, existing.university_id)) {
      return NextResponse.json({ error: "Not authorized to modify this announcement" }, { status: 403 });
    }

    const updates: Record<string, unknown> = {};
    if (typeof title === "string" && title.trim()) updates.title = title.trim();
    if (content !== undefined) updates.content = typeof content === "string" ? content : null;
    if (priority !== undefined) updates.priority = priority;
    if (audience !== undefined) updates.audience = audience;
    if (source !== undefined) updates.source = typeof source === "string" ? source : null;

    // Status transitions maintain published_at / archived_at
    if (status !== undefined && status !== existing.status) {
      updates.status = status;
      if (status === "published" && !existing.published_at) {
        updates.published_at = new Date().toISOString();
      }
      if (status === "archived" && !existing.archived_at) {
        updates.archived_at = new Date().toISOString();
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updatable fields provided" }, { status: 400 });
    }

    const { data: updated, error: updateError } = await supabase
      .from("announcements")
      .update(updates)
      .eq("id", id)
      .select("id, university_id, title, priority, status, published_at, created_at")
      .single();

    if (updateError) {
      return NextResponse.json({ error: "Failed to update announcement" }, { status: 500 });
    }

    return NextResponse.json({ message: "Announcement updated successfully", announcement: updated }, { status: 200 });
  } catch (error) {
    console.error("Announcement update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// DELETE /api/announcements — super_admin only (0007 RLS)
export async function DELETE(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  if (!scope.isSuper) {
    return NextResponse.json(
      { error: "Super admin role required. Use withdraw instead." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const { id } = body || {};

    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Missing or invalid announcement ID" }, { status: 400 });
    }

    const { error: deleteError } = await supabase.from("announcements").delete().eq("id", id);
    if (deleteError) {
      return NextResponse.json({ error: "Failed to delete announcement" }, { status: 500 });
    }

    return NextResponse.json({ message: "Announcement deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Announcement deletion error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
