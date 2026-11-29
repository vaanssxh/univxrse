"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { redirect } from "next/navigation";

export function UniTimetablePage() {
  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [timetables, setTimetables] = useState<Array<{
    id: string;
    name: string;
    description: string | null;
    semester_number: number;
    academic_year: string;
    is_active: boolean;
    created_at: string;
  } | null>>(null);
  const [supabase] = useState(() => createClient());

  useEffect(() => {
    const validateSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };
    validateSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!loading && !user) {
      redirect("/?next=/unitimetable");
    }
  }, [user, loading]);

  // Fetch timetables after session is validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchTimetables = async () => {
      try {
        const { data, error } = await supabase
          .from("sections")
          .select("*")
          .order("academic_year", { ascending: false })
          .limit(10);

        if (error) throw error;
        setTimetables(data as Array<{
          id: string;
          name: string;
          description: string | null;
          semester_number: number;
          academic_year: string;
          is_active: boolean;
          created_at: string;
        } | null>);
      } catch (err) {
        console.error("Failed to fetch timetables:", err);
        setTimetables(null);
      }
    };

    fetchTimetables();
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

  if (!timetables) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto">
          <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
            UniTimetable
          </h1>
          <p className="text-[--color-muted-text] text-lg">
            Loading timetables...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
          UniTimetable
        </h1>

        {/* Timetables list */}
        <div className="space-y-4">
          {timetables!.map((timetable) => (
            <div key={timetable!.id} className="pixel-border p-4 sm:p-6 lg:p-8 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
              <h2 className="font-pixel text-[--color-warm-beige] text-lg sm:text-xl mb-2">
                {timetable!.name}
              </h2>
              <p className="text-[--color-muted-text] text-sm">
                {timetable!.academic_year} • Semester {timetable!.semester_number}
              </p>
              {timetable!.is_active && (
                <p className="text-[--color-success] font-pixel mt-2">
                  Currently active
                </p>
              )}
              {!timetable!.is_active && (
                <p className="text-[--color-muted-text] font-pixel mt-2">
                  Archived
                </p>
              )}
            </div>
          ))}

          {/* Empty state when no timetables */}
          {timetables!.length === 0 && (
            <p className="text-[--color-muted-text] text-sm text-center py-8">
              No timetables found. Ask your admin to publish timetables.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}