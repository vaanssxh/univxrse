import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { getAdminScope, isUuid } from "@/lib/roles";

/**
 * POST /api/study-resources/download — { resourceId }
 *
 * Returns a short-lived (60s) signed URL for a stored PDF in the private
 * `study-resources` bucket.
 *
 * Access rules (enforced in code; RLS already limits the row lookup):
 * - Admins (super_admin / university_admin, multi-role safe) may download
 *   any resource they can see, regardless of status.
 * - Students may download only "approved" resources.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. Validate session
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse + validate body
    const body = await request.json().catch(() => null);
    const resourceId = body?.resourceId as string | undefined;

    if (!resourceId || !isUuid(resourceId)) {
      return NextResponse.json({ error: "Missing or invalid resourceId" }, { status: 400 });
    }

    // 3. Look up the resource (RLS already limits what the user can see)
    const { data: resource, error: fetchError } = await supabase
      .from("study_resources")
      .select("id, title, file_path, storage_path, status, university_id")
      .eq("id", resourceId)
      .single();

    if (fetchError || !resource) {
      return NextResponse.json(
        { error: "Resource not found or not accessible" },
        { status: 404 }
      );
    }

    // 4. Resolve admin status (multi-role safe — users may hold several roles)
    const scope = await getAdminScope(supabase, user.id);
    const isAdmin = scope ? scope.isAdmin : false;

    if (!isAdmin && resource.status !== "approved") {
      return NextResponse.json(
        { error: "Resource not found or not accessible" },
        { status: 404 }
      );
    }

    // 5. Resolve the stored path (storage_path added in 0012; file_path is the fallback)
    const storagePath = resource.storage_path || resource.file_path;
    if (!storagePath) {
      return NextResponse.json(
        { error: "Resource has no associated file" },
        { status: 404 }
      );
    }

    // 6. Generate a short-lived signed URL (private bucket)
    const safeName = `${resource.title.replace(/[^a-z0-9\-_ ]/gi, "_") || "resource"}.pdf`;
    const { data: signed, error: signError } = await supabase.storage
      .from("study-resources")
      .createSignedUrl(storagePath, 60, { download: safeName });

    if (signError || !signed?.signedUrl) {
      console.error("Signed URL error:", signError);
      return NextResponse.json(
        { error: "Failed to generate download link" },
        { status: 500 }
      );
    }

    return NextResponse.json({ signedUrl: signed.signedUrl, expiresIn: 60 }, { status: 200 });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
