import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Admin scope helpers for API routes.
 *
 * All admin routes run with the anon publishable key + session cookies, so
 * RLS still applies. These helpers resolve the caller's roles from
 * `user_roles` (SELECT on own rows is granted to authenticated) WITHOUT
 * `.single()` — users can hold multiple roles (e.g. super_admin +
 * university_admin), and `.single()` would throw on the second row.
 */

export type RoleRow = { role: string; university_id: string | null };

export type AdminScope = {
  /** true if the user has any admin role */
  isAdmin: boolean;
  /** true if the user has a super_admin role row */
  isSuper: boolean;
  /** university_ids the user is a university_admin for (deduped) */
  uniAdminUniversities: string[];
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strict UUID check for any user-supplied id field. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * Fetch all role rows for a user and derive the admin scope.
 * Returns null on query error (caller should fail closed with 500/403).
 */
export async function getAdminScope(
  supabase: SupabaseClient,
  userId: string
): Promise<AdminScope | null> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role, university_id")
    .eq("user_id", userId)
    .limit(50);

  if (error) return null;

  const roles = (data ?? []) as RoleRow[];
  const isSuper = roles.some((r) => r.role === "super_admin");
  const uniAdminUniversities = [
    ...new Set(
      roles
        .filter((r) => r.role === "university_admin" && r.university_id)
        .map((r) => r.university_id as string)
    ),
  ];

  return {
    isAdmin: isSuper || uniAdminUniversities.length > 0,
    isSuper,
    uniAdminUniversities,
  };
}

/**
 * Can this scope access the given university?
 * super_admin → any; university_admin → their own universities only.
 */
export function canAccessUniversity(
  scope: AdminScope,
  universityId: string | null | undefined
): boolean {
  if (scope.isSuper) return true;
  if (!universityId) return false;
  return scope.uniAdminUniversities.includes(universityId);
}
