"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/**
 * e234 — Explicit Student Registration CTA.
 *
 * Shown only to authenticated users who hold NO user_roles row at all.
 * Clicking the button POSTs to /api/student-register, which invokes the
 * SECURITY DEFINER RPC assign_student_default_university() (migration 0023):
 * role='student' + JG University are assigned ONLY by this explicit action.
 *
 * Hidden when:
 *   - the user is not signed in
 *   - the user already holds ANY role (student, university_admin,
 *     super_admin — existing assignments are preserved)
 */

type RegistrationResult = "registered" | "already" | "error";

interface RegisterResponse {
  success: boolean;
  already_registered: boolean;
  message: string;
  error?: string;
  user_role?: { role: string; university_id: string | null };
}

export function StudentRegisterCTA() {
  const [supabase] = useState(() => createClient());
  const [signedIn, setSignedIn] = useState(false);
  const [roles, setRoles] = useState<string[] | null>(null);
  const [checking, setChecking] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    let inFlight = false;

    const load = async () => {
      if (inFlight) return;
      inFlight = true;

      const { data: { session } } = await supabase.auth.getSession();
      if (!active) {
        inFlight = false;
        return;
      }
      setSignedIn(!!session);

      if (!session) {
        setRoles([]);
        setChecking(false);
        inFlight = false;
        return;
      }

      // "Users can view own roles" (0002) + 0015 SELECT grant: a user may
      // read their own user_roles rows.
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);
      if (!active) {
        inFlight = false;
        return;
      }
      if (error) {
        // Fail closed: query error means we cannot determine role status.
        // Do NOT treat as "no roles" — hide the CTA instead.
        setRoles(null);
        setChecking(false);
        inFlight = false;
        return;
      }
      setRoles((data ?? []).map((r) => r.role));
      setChecking(false);
      inFlight = false;
    };

    load();

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange(() => {
        load();
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const registerAsStudent = async () => {
    // inFlight guard: prevent duplicate submissions before React state updates.
    if (inFlight.current) return;
    inFlight.current = true;
    setIsRegistering(true);
    setResult(null);
    try {
      const response = await fetch("/api/student-register", {
        method: "POST",
        credentials: "include",
      });
      const payload = (await response.json().catch(() => null)) as RegisterResponse | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Student registration failed");
      }
      setResult(payload?.already_registered ? "already" : "registered");
      if (!payload?.already_registered) {
        window.location.href = "/modules";
      }
    } catch (error) {
      console.error("Student registration failed:", error);
      setResult("error");
    } finally {
      setIsRegistering(false);
      inFlight.current = false;
    }
  };

  if (checking || !signedIn || !roles || roles.length > 0) {
    return null;
  }

  return (
    <Card variant="pixel" padding="sm" className="mt-4">
      <h2 className="font-mono text-sm font-medium text-[--color-primary-text]">
        Activate your student role
      </h2>
      <p className="mt-1 text-xs text-[--color-muted-text]">
        JG University is the temporary default university during this phase.
        Registering explicitly assigns your student role — it is not automatic.
      </p>
      <Button
        variant="primary"
        size="sm"
        className="mt-3"
        loading={isRegistering}
        disabled={isRegistering}
        onClick={registerAsStudent}
      >
        {isRegistering ? "Registering..." : "Register as Student at JG University"}
      </Button>
      {result === "already" && (
        <p className="mt-2 text-xs text-[--color-muted-text]">
          You are already registered — your existing assignment is preserved.
        </p>
      )}
      {result === "error" && (
        <p className="mt-2 text-xs text-[--color-error]">
          Registration failed. Please try again, or contact an administrator.
        </p>
      )}
    </Card>
  );
}
