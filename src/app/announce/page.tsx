"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function UniAnnouncePage() {
  const [user, setUser] = useState<{ email?: string; role?: string; university_id?: string; id?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [announcements, setAnnouncements] = useState<
    | {
        id: string;
        title: string;
        content: string | null;
        priority: string;
        audience: string;
        status: string;
        created_at: string;
      }[]
    | null>(null);
  const [supabase] = useState(() => createClient());
  const router = useRouter();

  useEffect(() => {
    const validateSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };
    validateSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/?next=/announce");
    }
  }, [user, loading, router]);

  // Check admin role after session is validated — query user_roles table
  useEffect(() => {
    if (!user || loading) return;

    ;(async () => {
      const userId = user?.id ?? "";
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("role, university_id")
        .eq("user_id", userId)
        .limit(50);

      if (error) {
        console.error("Failed to fetch user roles:", error);
        return;
      }

      // Users may hold multiple roles (e.g. super_admin + university_admin).
      const rows = (roles ?? []) as { role: string; university_id: string | null }[];
      const superRow = rows.find((r) => r.role === "super_admin");
      const uniAdminRow = rows.find((r) => r.role === "university_admin");
      const chosen = superRow ?? uniAdminRow ?? rows[0];
      setUser({ ...user, role: chosen?.role, university_id: chosen?.university_id ?? undefined });
    })();
  }, [user, loading, supabase]);

  // Fetch announcements after session is validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchAnnouncements = async () => {
      try {
        const { data, error } = await supabase
          .from("announcements")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(10);

        if (error) throw error;
        setAnnouncements(data);
      } catch (err) {
        console.error("Failed to fetch announcements:", err);
        setAnnouncements([]);
      }
    };

    fetchAnnouncements();
  }, [user, loading, supabase]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-[--color-primary-accent] border-t-transparent" aria-label="Loading" />
      </main>
    );
  }

  if (!user) {
    return null;
  }

  const role = user.role;
  const universityId = user.university_id;

  // Role-based admin panels
  const adminPanels = [];

  if (role === "super_admin") {
    adminPanels.push(
      <div key="super-admin" className="space-y-4 mb-6">
        <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Super Admin Panel</h2>
        <div className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
          <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">System-wide Management</h3>
          <ul className="space-y-2 text-[--color-muted-text]">
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Create announcements system-wide
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> View all university data
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> System settings and configuration
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (role === "university_admin" && universityId) {
    adminPanels.push(
      <div key="university-admin" className="space-y-4 mb-6">
        <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">University Admin Panel</h2>
        <div className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
          <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">University-Specific Management</h3>
          <ul className="space-y-2 text-[--color-muted-text]">
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Create announcements for your university
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Manage study resources
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> View and manage timetables
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Create and manage calendar events
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (role !== "super_admin" && role !== "university_admin") {
    adminPanels.push(
      <p key="no-access" className="text-[--color-muted-text] text-sm mt-4">
        You have no administrative privileges. Contact your super admin for access.
      </p>
    );
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
          UniAnnounce
        </h1>

        {/* Role-based dashboard */}
        {adminPanels.length > 0 && (
          <div className="space-y-4 mb-6">
            {adminPanels}
          </div>
        )}

        {/* Announcements feed */}
        <div className="space-y-4">
          {announcements?.map((ann) => (
            <div
              key={ann.id}
              className="pixel-border p-4 sm:p-6 lg:p-8 rounded-[4px] border border-[--color-border] bg-[--color-card-background]"
            >
              <div className="flex items-start gap-3">
                {/* Priority badge */}
                <span className="px-2 py-0.5 text-xs font-pixel bg-[--color-primary-accent] text-[--color-background] rounded shrink-0">
                  {ann.priority}
                </span>

                <div className="flex-1 min-w-0">
                  <h2 className="font-pixel text-[--color-warm-beige] text-lg sm:text-xl mb-2">
                    {ann.title}
                  </h2>
                  {ann.content && (
                    <p className="text-[--color-muted-text] text-sm line-clamp-3">
                      {ann.content}
                    </p>
                  )}
                  <div className="text-xs mt-2">
                    <span className="text-[--color-muted-text]">
                      {new Date(ann.created_at).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    {ann.audience !== "all" && (
                      <span className="ml-2 text-[--color-primary-accent] font-pixel">
                        {ann.audience}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Empty state when no announcements */}
          {announcements?.length === 0 && (
            <p className="text-[--color-muted-text] text-sm py-8">
              No announcements at this time.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}