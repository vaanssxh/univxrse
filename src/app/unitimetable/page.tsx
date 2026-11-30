"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { redirect } from "next/navigation";

export default function UniTimetablePage() {
  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [timetables, setTimetables] = useState<
    | {
        id: string;
        name: string;
        academic_year: string;
        semesters: { semester_number: number } | { semester_number: number }[] | null;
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
          .from("study_resources")
          .select("*")
          .eq("category", "exam_timetable")
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(10);

        if (error) throw error;

        // Normalize data for display - each resource has file_path and metadata
        type TimetableRow = {
          id: string;
          title?: string | null;
          subject_code?: string | null;
          semester_id?: string | null;
          created_at: string;
        };
        const normalizedData = (data ?? [] as TimetableRow[]).map((item) => ({
          id: item.id,
          name: item.title || "Timetable",
          academic_year: item.subject_code || "",
          semesters: item.semester_id ? { semester_number: parseInt(item.semester_id.split('_')[1]) || 1 } : null,
          created_at: item.created_at,
        }));

        setTimetables(
          normalizedData as {
            id: string;
            name: string;
            academic_year: string;
            semesters: { semester_number: number } | { semester_number: number }[] | null;
            created_at: string;
          }[]
        );
      } catch (err) {
        console.error("Failed to fetch timetables:", err);
        setTimetables(null);
      }
    };

    fetchTimetables();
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
                {timetable!.academic_year}
                {(() => {
                  const sem = Array.isArray(timetable!.semesters)
                    ? timetable!.semesters[0]
                    : timetable!.semesters;
                  return sem?.semester_number
                    ? ` • Semester ${sem.semester_number}`
                    : "";
                })()}
              </p>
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