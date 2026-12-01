"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type TimetableRow = {
  id: string;
  name: string;
  academic_year: string;
  exam_session: string;
  created_at: string;
};

export default function UniTimetablePage() {
  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [timetables, setTimetables] = useState<TimetableRow[] | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [supabase] = useState(() => createClient());
  const router = useRouter();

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
      router.push("/?next=/unitimetable");
    }
  }, [user, loading, router]);

  // Fetch timetables after session is validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchTimetables = async () => {
      try {
        const { data, error } = await supabase
          .from("study_resources")
          .select("id, title, academic_year, exam_session, created_at")
          .eq("category", "exam_timetable")
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(10);

        if (error) throw error;

        // Each approved exam timetable is a PDF resource row; show its
        // title plus the academic year / exam session metadata.
        const normalized = (data ?? []).map((item) => ({
          id: item.id,
          name: item.title || "Exam Timetable",
          academic_year: item.academic_year || "",
          exam_session: item.exam_session || "",
          created_at: item.created_at,
        }));

        setTimetables(normalized);
      } catch (err) {
        console.error("Failed to fetch timetables:", err);
        setTimetables(null);
      }
    };

    fetchTimetables();
  }, [user, loading, supabase]);

  // Open the timetable PDF via a short-lived signed URL (student-gated)
  const handleViewPdf = async (timetable: TimetableRow) => {
    setDownloadingId(timetable.id);
    try {
      const response = await fetch("/api/study-resources/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resourceId: timetable.id }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error || "Failed to get download URL");
      }

      const data = await response.json();
      if (data.signedUrl) {
        window.open(data.signedUrl, "_blank");
      }
    } catch (err) {
      console.error("Failed to get download URL:", err);
      alert("Failed to open the PDF. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  };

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
              <p className="text-[--color-muted-text] text-sm mb-3">
                {[timetable!.academic_year, timetable!.exam_session].filter(Boolean).join(" • ") ||
                  "Exam Timetable"}
              </p>
              <button
                onClick={() => handleViewPdf(timetable!)}
                disabled={downloadingId === timetable!.id}
                className="px-4 py-2 font-pixel text-sm bg-[--color-primary-accent] text-[--color-background] rounded-[4px] hover:opacity-90 transition-opacity disabled:opacity-50 inline-flex items-center gap-2"
              >
                {downloadingId === timetable!.id ? "Preparing…" : "View PDF"}
              </button>
            </div>
          ))}

          {/* Empty state when no timetables */}
          {timetables!.length === 0 && (
            <p className="text-[--color-muted-text] text-sm py-8">
              No timetables found. Ask your admin to publish timetables.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}