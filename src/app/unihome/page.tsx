"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function UniHomePage() {
  const [user, setUser] = useState<{ email?: string } | null>(null);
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

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/?next=/unihome");
    }
  }, [user, loading, router]);

  // Fetch announcements after session is validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchAnnouncements = async () => {
      try {
        const { data, error } = await supabase
          .from("announcements")
          .select("*")
          .eq("status", "published")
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

  if (!announcements) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto">
          <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
            UniHome
          </h1>
          <p className="text-[--color-muted-text] text-lg">
            Loading announcements...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
          UniHome
        </h1>

        {/* Announcements feed */}
        <div className="space-y-4">
          {announcements.map((ann) => (
            <div key={ann.id} className="pixel-border p-4 sm:p-6 lg:p-8 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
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
                    {ann.audience !== 'all' && (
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
          {announcements.length === 0 && (
            <p className="text-[--color-muted-text] text-sm py-8">
              No published announcements at this time.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}