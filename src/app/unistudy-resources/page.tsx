"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { redirect } from "next/navigation";

export function UniStudyResourcesPage() {
  const [user, setUser] = useState<{ email?: string; role?: string; university_id?: string; id?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<
    | {
        id: string;
        title: string;
        description: string | null;
        subject_code: string | null;
        priority: string;
        status: string;
        audience: string;
        created_at: string;
      }[]
    | null>(null);
  const [supabase] = useState(() => createClient());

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
      redirect("/?next=/unistudy-resources");
    }
  }, [user, loading, supabase]);

  // Check admin role after session is validated — query user_roles table
  useEffect(() => {
    if (!user || loading) return;

    ;(async () => {
      const userId = user?.id ?? "";
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("role, university_id")
        .eq("user_id", userId)
        .single();

      if (error) {
        console.error("Failed to fetch user roles:", error);
        return;
      }

      setUser({ ...user, role: roles?.role, university_id: roles?.university_id });
    })();
  }, [user, loading, supabase]);

  // Fetch resources after session is validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchResources = async () => {
      try {
        const { data, error } = await supabase
          .from("study_resources")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(15);

        if (error) throw error;
        setResources(data);
      } catch (err) {
        console.error("Failed to fetch study resources:", err);
        setResources([]);
      }
    };

    fetchResources();
  }, [user, loading]);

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
              <span className="text-[--color-primary-accent]">•</span> Create study resources system-wide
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
              <span className="text-[--color-primary-accent]">•</span> Create resources for your university
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Manage study resources
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> View and manage timetables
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

  if (!user) {
    return null;
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
          UniStudy Resources
        </h1>

        {/* Role-based dashboard */}
        {adminPanels.length > 0 && (
          <div className="space-y-4 mb-6">
            {adminPanels}
          </div>
        )}

        {/* Resources feed */}
        <div className="space-y-4">
          {resources?.map((res) => (
            <div
              key={res.id}
              className="pixel-border p-4 sm:p-6 lg:p-8 rounded-[4px] border border-[--color-border] bg-[--color-card-background]"
            >
              <div className="flex items-start gap-3">
                {/* Priority badge */}
                <span className="px-2 py-0.5 text-xs font-pixel bg-[--color-primary-accent] text-[--color-background] rounded ml-auto">
                  {res.priority}
                </span>

                <div className="flex-1 min-w-0">
                  <h2 className="font-pixel text-[--color-warm-beige] text-lg sm:text-xl mb-2">
                    {res.title}
                  </h2>
                  {res.description && (
                    <p className="text-[--color-muted-text] text-sm line-clamp-3">
                      {res.description}
                    </p>
                  )}
                  {res.subject_code && (
                    <p className="text-xs text-[--color-muted-text] mb-2">
                      Subject: {res.subject_code}
                    </p>
                  )}
                  <div className="text-xs mt-2">
                    <span className="text-[--color-muted-text]">
                      {res.created_at}
                    </span>
                    {res.audience !== "all" && (
                      <span className="ml-2 text-[--color-primary-accent] font-pixel">
                        {res.audience}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Empty state when no resources */}
          {resources?.length === 0 && (
            <p className="text-[--color-muted-text] text-sm text-center py-8">
              No study resources at this time.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}