"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { redirect } from "next/navigation";

export function UniAdminPage() {
  const [user, setUser] = useState<{ email?: string; role?: string; university_id?: string } | null>(null);
  const [loading, setLoading] = useState(true);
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
      redirect("/?next=/uniadmin");
    }
  }, [user, loading, supabase]);

  // Check admin role after session is validated
  useEffect(() => {
    if (!user || loading) return;

    // Check if user has super_admin or university_admin role
    ;(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) return;

        // Fetch user's role from profiles table
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("role, university_id")
          .eq("id", session.user.id)
          .single();

        if (error) {
          console.error("Failed to fetch profile:", error);
          return;
        }

        // Store role info for rendering
        // We'll check this in the render phase
        setUser({ ...user, role: profile?.role, university_id: profile?. university_id });
      } catch (err) {
        console.error("Error checking admin role:", err);
      }
    })();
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

  // user.role and user.university_id should now be available
  const role = (user as { role?: string; university_id?: string }).role;
  const universityId = (user as { role?: string; university_id?: string }).university_id;

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
          UniAdmin
        </h1>
        <p className="text-[--color-muted-text] text-lg">
          Administrative tools for faculty and staff — attendance, grading, and analytics.
        </p>

        {/* Role-based dashboard */}
        {role === "super_admin" && (
          <div className="space-y-4 mb-6">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Super Admin Panel</h2>
            <div className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">System-wide Management</h3>
              <ul className="space-y-2 text-[--color-muted-text]">
                <li className="font-pixel">
                  <span className="text-[--color-primary-accent]">•</span> Manage users and roles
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
        )}

        {role === "university_admin" && universityId && (
          <div className="space-y-4 mb-6">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">University Admin Panel</h2>
            <div className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">University-Specific Management</h3>
              <ul className="space-y-2 text-[--color-muted-text]">
                <li className="font-pixel">
                  <span className="text-[--color-primary-accent]">•</span> Manage announcements for your university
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
        )}

        {role !== "super_admin" && role !== "university_admin" && (
          <p className="text-[--color-muted-text] text-sm mt-4">
            You have no administrative privileges. Contact your super admin for access.
          </p>
        )}
      </div>
    </main>
  );
}