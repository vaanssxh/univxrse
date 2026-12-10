"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { ModuleCards } from "@/components/home/ModuleCards";
import { StudentRegisterCTA } from "@/components/layout/StudentRegisterCTA";

export default function ModulesPage() {
  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [supabase] = useState(() => createClient());
  const router = useRouter();

  useEffect(() => {
    // Use getUser() to validate session with Supabase server (not just local getSession())
    const validateSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };
    validateSession();

    // Listen for auth changes (sign-in, sign-out, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/?next=/modules");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[--color-background] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-[--color-primary-accent] border-t-transparent" aria-label="Loading" />
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="min-h-screen bg-[--color-background]">
      <ModuleCards />

      <section className="py-20 px-4 sm:px-6 lg:px-8" aria-labelledby="overview-title">
        <div className="mx-auto max-w-7xl">
          <div className="text-center mb-12">
            <h2 id="overview-title" className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl leading-tight mb-4">
              Welcome to Your <span className="text-[--color-primary-accent]">Dashboard</span>
            </h2>
            <p className="text-[--color-muted-text] text-lg max-w-2xl mx-auto leading-relaxed">
              Signed in as <strong className="text-[--color-warm-beige]">{user.email}</strong>.
              This is your central hub — all 10 Univxrse modules are accessible from here.
            </p>
          </div>

          <div className="mx-auto max-w-md">
            <StudentRegisterCTA />
          </div>
        </div>
      </section>
    </main>
  );
}