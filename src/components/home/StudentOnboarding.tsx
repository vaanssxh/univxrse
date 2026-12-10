"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { siteConfig } from "@/config/site";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StudentRegisterCTA } from "@/components/layout/StudentRegisterCTA";

/**
 * First-time student onboarding banner.
 *
 * Visible only to signed-in users who hold NO user_roles row (fail-closed:
 * hidden while the role query is in flight or has errored, and hidden for
 * users who already hold any role — students, university admins, and
 * returning registered users never see it). The explicit registration action
 * is mounted inline, immediately below the JG University information
 * (StudentRegisterCTA + /api/student-register) — the single registration
 * CTA in the app.
 */
export function StudentOnboarding() {
  const [supabase] = useState(() => createClient());
  const [signedIn, setSignedIn] = useState(false);
  const [roles, setRoles] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;

    const loadRoles = async (userId: string) => {
      setRoles(null);
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .limit(50);
      if (error || !active) return; // fail-closed: hide on query error
      setRoles((data ?? []).map((row) => row.role));
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const session = data.session;
      setSignedIn(Boolean(session));
      if (session) loadRoles(session.user.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === "SIGNED_IN") {
        setSignedIn(true);
        supabase.auth.getUser().then(({ data: userData }) => {
          if (userData.user) loadRoles(userData.user.id);
        });
      } else if (event === "SIGNED_OUT") {
        setSignedIn(false);
        setRoles(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  if (!signedIn || !roles || roles.length > 0) return null;

  const university = siteConfig.university;

  return (
    <div className="mb-12 lg:mb-16">
      <Card variant="pixel" padding="lg">
        <CardHeader>
          <div className="mb-4">
            <Badge variant="success" size="sm">
              First-time student
            </Badge>
          </div>
          <CardTitle className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
            Welcome to Univxrse — one quick step before you start
          </CardTitle>
          <CardDescription className="text-base">
            You&apos;re signed in, but university-specific resources stay hidden until you
            complete one explicit step: registering as a student. It takes a few seconds and
            it&apos;s the only step you&apos;ll ever need.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wider text-[--color-muted-text] mb-2">
                Your university
              </h3>
              <p className="text-[--color-muted-text] text-sm leading-relaxed">
                <span className="font-semibold text-[--color-ink]">{university.name}</span>
                {" "}({university.location}) is the only university available during this
                first phase — more universities join in later phases. Registering assigns
                you to {university.name}; you are not choosing from a list.
              </p>
              <StudentRegisterCTA />
            </div>
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wider text-[--color-muted-text] mb-2">
                Where things live after you register
              </h3>
              <ul className="space-y-1.5 text-sm text-[--color-muted-text]">
                <li>
                  <span className="font-semibold text-[--color-ink]">UniHome</span> — announcements and quick actions
                </li>
                <li>
                  <span className="font-semibold text-[--color-ink]">UniStudy Resources</span> — academic PDF library
                </li>
                <li>
                  <span className="font-semibold text-[--color-ink]">UniTimetable</span> — exam timetable PDFs
                </li>
                <li>
                  <span className="font-semibold text-[--color-ink]">UniCalendar</span> — academic events and reminders
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
