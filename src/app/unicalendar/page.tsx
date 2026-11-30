"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { redirect } from "next/navigation";

export default function UniCalendarPage() {
  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<
    | {
        id: string;
        title: string;
        description: string | null;
        event_type: string;
        status: string;
        start_date: string;
        end_date: string | null;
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
      redirect("/?next=/unicalendar");
    }
  }, [user, loading, supabase]);

  // Fetch events after session is validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchEvents = async () => {
      try {
        const { data, error } = await supabase
          .from("calendar_events")
          .select("*")
          .eq("status", "published")
          .order("start_date", { ascending: true })
          .limit(15);

        if (error) throw error;
        setEvents(data);
      } catch (err) {
        console.error("Failed to fetch calendar events:", err);
        setEvents([]);
      }
    };

    fetchEvents();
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

  if (!events) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto">
          <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
            UniCalendar
          </h1>
          <p className="text-[--color-muted-text] text-lg">
            Loading calendar events...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
          UniCalendar
        </h1>

        {/* Calendar events */}
        <div className="space-y-4">
          {events.map((event) => (
            <div
              key={event.id}
              className="pixel-border p-4 sm:p-6 lg:p-8 rounded-[4px] border border-[--color-border] bg-[--color-card-background]"
            >
              <div className="flex items-start gap-3">
                {/* Event type badge */}
                <span className="px-2 py-0.5 text-xs font-pixel bg-[--color-primary-accent] text-[--color-background] rounded ml-auto">
                  {event.event_type}
                </span>

                <div className="flex-1 min-w-0">
                  <h2 className="font-pixel text-[--color-warm-beige] text-lg sm:text-xl mb-1">
                    {event.title}
                  </h2>
                  {event.description && (
                    <p className="text-[--color-muted-text] text-sm line-clamp-2">
                      {event.description}
                    </p>
                  )}
                  <div className="text-xs mt-1">
                    <span className="text-[--color-muted-text]">
                      {new Date(event.start_date).toLocaleDateString()}
                      {event.end_date ? " — " : ""}
                      {event.end_date &&
                        new Date(event.end_date).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Empty state when no events */}
          {events.length === 0 && (
            <p className="text-[--color-muted-text] text-sm text-center py-8">
              No calendar events found. Ask your admin to create events.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}