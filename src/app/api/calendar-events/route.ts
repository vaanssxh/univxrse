import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { canAccessUniversity, getAdminScope, isUuid } from "@/lib/roles";

/**
 * /api/calendar-events — admin-only academic calendar management.
 *
 * GET    ?university_id=&status=&event_type= — list calendar events
 *          (admins see draft/cancelled rows for their universities; the 0016
 *          admin-view RLS policy makes this possible under RLS)
 * POST   create — { title, start_date, description?, event_type?, end_date?,
 *          all_day?, location?, status?, university_id?, program_id?,
 *          semester_id?, section_id? }
 *          status defaults to "draft"; publish/cancel via PUT when ready.
 *          NOTE: schema limitation — status is draft/published/cancelled only
 *          (no "archived" value); cancellation is the archive path.
 * PUT    edit + status transitions: { id, title?, description?, event_type?,
 *          start_date?, end_date?, all_day?, location?, status? }
 *          status: draft | published | cancelled
 * DELETE { id } — super_admin only (0009 RLS: "Super admins can delete events")
 *
 * Runs under RLS (anon key + session cookies). super_admin → any university;
 * university_admin → own university only. Multi-role safe (no .single()).
 */

const CALENDAR_STATUSES = ["draft", "published", "cancelled"] as const;
const EVENT_TYPES = ["academic", "exam", "holiday", "event", "deadline", "other"] as const;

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
 * Resolve the university for a create/update (calendar_events.university_id
 * is NOT NULL, so a concrete university is always required):
 * - university_admin → own university (body value must match, if given)
 * - super_admin → body university_id, falling back to their own if one exists
 */
function resolveCreateUniversity(
  scope: { isSuper: boolean; uniAdminUniversities: string[] },
  bodyUniversityId: string | null
): { ok: true; universityId: string } | { ok: false; error: string; status: number } {
  const own = scope.uniAdminUniversities[0];
  if (!scope.isSuper) {
    if (!own) return { ok: false, error: "No university admin role found", status: 403 };
    if (bodyUniversityId && bodyUniversityId !== own) {
      return { ok: false, error: "Not authorized for this university", status: 403 };
    }
    return { ok: true, universityId: own };
  }

  // super_admin
  if (bodyUniversityId) {
    if (!isUuid(bodyUniversityId)) return { ok: false, error: "Invalid university_id", status: 400 };
    return { ok: true, universityId: bodyUniversityId };
  }
  if (own) return { ok: true, universityId: own };
  return { ok: false, error: "Missing required field: university_id", status: 400 };
}

// GET /api/calendar-events?university_id=&status=&event_type=
export async function GET(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  try {
    const { searchParams } = new URL(request.url);
    const universityId = searchParams.get("university_id") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const eventType = searchParams.get("event_type") ?? undefined;

    if (universityId && !isUuid(universityId)) {
      return NextResponse.json({ error: "Invalid university_id" }, { status: 400 });
    }
    if (universityId && !canAccessUniversity(scope, universityId)) {
      return NextResponse.json({ error: "Not authorized for this university" }, { status: 403 });
    }
    if (status && !CALENDAR_STATUSES.includes(status as (typeof CALENDAR_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status filter" }, { status: 400 });
    }
    if (eventType && !EVENT_TYPES.includes(eventType as (typeof EVENT_TYPES)[number])) {
      return NextResponse.json({ error: "Invalid event_type filter" }, { status: 400 });
    }

    let query = supabase
      .from("calendar_events")
      .select("id, university_id, title, event_type, status, start_date, end_date, location, all_day, created_at")
      .order("start_date", { ascending: false })
      .limit(50);

    if (universityId) {
      query = query.eq("university_id", universityId);
    } else if (scope.isSuper) {
      // super admin: all universities
    } else {
      query = query.in("university_id", scope.uniAdminUniversities);
    }
    if (status) query = query.eq("status", status);
    if (eventType) query = query.eq("event_type", eventType);

    const { data, error } = await query;
    if (error) {
      console.error("Calendar event list error:", error);
      return NextResponse.json({ error: "Failed to list calendar events" }, { status: 500 });
    }

    return NextResponse.json({ events: data ?? [], count: data?.length ?? 0 });
  } catch (error) {
    console.error("Calendar event list error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/calendar-events — create (status defaults to "draft")
export async function POST(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, user, scope } = authz;

  try {
    const body = await request.json().catch(() => null);
    const {
      title,
      description,
      event_type: eventType,
      start_date: startDate,
      end_date: endDate,
      all_day: allDay,
      location,
      status,
      university_id: bodyUniversityId,
      program_id: programId,
      semester_id: semesterId,
      section_id: sectionId,
    } = (body || {}) as Record<string, unknown>;

    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Missing required field: title" }, { status: 400 });
    }
    if (typeof startDate !== "string" || Number.isNaN(Date.parse(startDate))) {
      return NextResponse.json({ error: "Missing or invalid start_date" }, { status: 400 });
    }
    if (endDate !== undefined && endDate !== null && Number.isNaN(Date.parse(String(endDate)))) {
      return NextResponse.json({ error: "Invalid end_date" }, { status: 400 });
    }
    if (eventType !== undefined && !EVENT_TYPES.includes(eventType as string as (typeof EVENT_TYPES)[number])) {
      return NextResponse.json({ error: "Invalid event_type" }, { status: 400 });
    }
    if (status !== undefined && !CALENDAR_STATUSES.includes(status as string as (typeof CALENDAR_STATUSES)[number])) {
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

    const { data: event, error: insertError } = await supabase
      .from("calendar_events")
      .insert({
        title: title.trim(),
        description: typeof description === "string" ? description : null,
        event_type: eventType || "academic",
        start_date: startDate,
        end_date: endDate ?? null,
        all_day: Boolean(allDay),
        location: typeof location === "string" ? location : null,
        university_id: uni.universityId,
        program_id: (programId as string) ?? null,
        semester_id: (semesterId as string) ?? null,
        section_id: (sectionId as string) ?? null,
        status: (status as string) || "draft",
        created_by: user.id,
      })
      .select("id, university_id, title, event_type, status, start_date, end_date, location, all_day, created_at")
      .single();

    if (insertError) {
      console.error("Calendar event insert error:", insertError);
      return NextResponse.json({ error: "Failed to create calendar event" }, { status: 500 });
    }

    return NextResponse.json(
      {
        message:
          status === "published"
            ? "Calendar event published successfully"
            : "Calendar event created as draft",
        event,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Calendar event creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PUT /api/calendar-events — full edit + status transitions
// (draft → publish / cancel; cancelled → republish; no "archive" — schema)
export async function PUT(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  try {
    const body = await request.json().catch(() => null);
    const {
      id,
      title,
      description,
      event_type: eventType,
      start_date: startDate,
      end_date: endDate,
      all_day: allDay,
      location,
      status,
    } = (body || {}) as Record<string, unknown>;

    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Missing or invalid calendar event ID" }, { status: 400 });
    }
    if (eventType !== undefined && !EVENT_TYPES.includes(eventType as string as (typeof EVENT_TYPES)[number])) {
      return NextResponse.json({ error: "Invalid event_type" }, { status: 400 });
    }
    if (status !== undefined && !CALENDAR_STATUSES.includes(status as string as (typeof CALENDAR_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    if (startDate !== undefined && Number.isNaN(Date.parse(String(startDate)))) {
      return NextResponse.json({ error: "Invalid start_date" }, { status: 400 });
    }
    if (endDate !== undefined && endDate !== null && Number.isNaN(Date.parse(String(endDate)))) {
      return NextResponse.json({ error: "Invalid end_date" }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("calendar_events")
      .select("id, university_id, status")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: "Calendar event not found" }, { status: 404 });
    }
    if (!canAccessUniversity(scope, existing.university_id)) {
      return NextResponse.json({ error: "Not authorized to modify this calendar event" }, { status: 403 });
    }

    const updates: Record<string, unknown> = {};
    if (typeof title === "string" && title.trim()) updates.title = title.trim();
    if (description !== undefined) updates.description = typeof description === "string" ? description : null;
    if (eventType !== undefined) updates.event_type = eventType;
    if (startDate !== undefined) updates.start_date = startDate;
    if (endDate !== undefined) updates.end_date = endDate;
    if (allDay !== undefined) updates.all_day = Boolean(allDay);
    if (location !== undefined) updates.location = typeof location === "string" ? location : null;
    if (status !== undefined && status !== existing.status) updates.status = status;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updatable fields provided" }, { status: 400 });
    }

    const { data: updated, error: updateError } = await supabase
      .from("calendar_events")
      .update(updates)
      .eq("id", id)
      .select("id, university_id, title, event_type, status, start_date, end_date, location, all_day, created_at")
      .single();

    if (updateError) {
      return NextResponse.json({ error: "Failed to update calendar event" }, { status: 500 });
    }

    return NextResponse.json({ message: "Calendar event updated successfully", event: updated }, { status: 200 });
  } catch (error) {
    console.error("Calendar event update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// DELETE /api/calendar-events — super_admin only (0009 RLS)
export async function DELETE(request: NextRequest) {
  const authz = await requireAdmin();
  if (!authz.ok) return authz.res;
  const { supabase, scope } = authz;

  if (!scope.isSuper) {
    return NextResponse.json(
      { error: "Super admin role required. Use cancel instead." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const { id } = body || {};

    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: "Missing or invalid calendar event ID" }, { status: 400 });
    }

    const { error: deleteError } = await supabase.from("calendar_events").delete().eq("id", id);
    if (deleteError) {
      return NextResponse.json({ error: "Failed to delete calendar event" }, { status: 500 });
    }

    return NextResponse.json({ message: "Calendar event deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Calendar event deletion error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
