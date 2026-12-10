import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

/**
 * POST /api/student-register
 *
 * e234 — Explicit Student Registration with Temporary JG University Assignment.
 *
 * After Google sign-in, a user must explicitly register as a student before
 * receiving role='student' + a temporary university assignment. This route
 * invokes the SECURITY DEFINER RPC `assign_student_default_university()`
 * (migration 0023, option b), which:
 *   - derives the caller from auth.uid() (no caller-supplied user_id)
 *   - rejects any user who already holds ANY user_roles row
 *   - resolves JG University by its seeded UUID (must be active)
 *   - inserts idempotently via ON CONFLICT DO NOTHING
 *
 * The OAuth callback is intentionally NOT changed; session exchange is the
 * only thing that happens there.
 */
export async function POST() {
  const supabase = await createClient();

  // 1. Verify the server-validated session.
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  // 2. Fast path: the user already holds any role (existing assignments are
  //    preserved). The RPC would reject this too, but a client-side pre-check
  //    lets us report the specific role the user already has.
  const { data: existingRoles } = await supabase
    .from("user_roles")
    .select("role, university_id")
    .eq("user_id", user.id);

  if (existingRoles && existingRoles.length > 0) {
    return NextResponse.json({
      success: true,
      already_registered: true,
      message: "You already have a role on Univxrse; existing assignments are preserved.",
      user_role: existingRoles[0],
    });
  }

  // 3. Invoke the scoped SECURITY DEFINER RPC.
  const { data, error: rpcError } = await supabase.rpc(
    "assign_student_default_university"
  );

  if (rpcError) {
    const msg = rpcError.message ?? "";
    // The RPC raises these exact strings; map them to HTTP status codes.
    if (msg.includes("auth required")) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    if (msg.includes("not found or inactive")) {
      return NextResponse.json(
        { error: "JG University not found — contact an administrator" },
        { status: 404 }
      );
    }
    // Log unexpected Postgres/internal errors server-side and return generic 500.
    // Do NOT echo raw rpcError.message to the client (avoids exposing internals).
    console.error("assign_student_default_university RPC error:", msg);
    return NextResponse.json(
      { error: "Failed to register student role" },
      { status: 500 }
    );
  }

  if (data === "already_has_role") {
    // A concurrent duplicate won the race between our pre-check and the RPC.
    return NextResponse.json({
      success: true,
      already_registered: true,
      message: "You are already registered.",
    });
  }

  return NextResponse.json({
    success: true,
    already_registered: false,
    message: "Student role activated at JG University.",
  });
}
