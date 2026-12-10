"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { GoogleSignInButton } from "@/components/ui/GoogleSignInButton";
import { createClient } from "@/lib/supabase/client";
import { siteConfig } from "@/config/site";

export function Hero() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [supabase] = useState(() => createClient());

  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsSignedIn(!!session?.user);
      setLoading(false);
    };
    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(!!session?.user);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  // Avoid showing hero before auth state is resolved to prevent CTA flicker
  if (loading) {
    return (
      <section
        className="relative min-h-[calc(75vh-4rem)] pb-12 px-4 sm:px-6 lg:px-8"
        aria-labelledby="hero-title"
      >
        <div className="relative mx-auto max-w-7xl animate-fade-in">
          <h1
            id="hero-title"
            className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl lg:text-6xl leading-[1.0] tracking-tighter mb-8"
          >
            <span className="block text-[--color-primary-accent]">UNIV</span>
            <span className="block text-[--color-warm-beige]">XRSE</span>
          </h1>
          <div className="flex flex-col sm:flex-row gap-3 mb-12" aria-hidden="true">
            <div className="h-12 w-40 bg-[--color-card-background] rounded-[4px]" />
            <div className="h-12 w-40 bg-[--color-card-background] rounded-[4px]" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="relative min-h-[calc(75vh-4rem)] pb-12 px-4 sm:px-6 lg:px-8"
      aria-labelledby="hero-title"
    >
      <div className="relative mx-auto max-w-7xl animate-fade-in">
        {/* Asymmetric left-anchored composition */}
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left column: copy + CTAs - spans 7/12 */}
          <div className="lg:col-span-7 pt-8 lg:pt-16">
            <div className="mb-6">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] bg-[--color-card-background] border border-[--color-border] text-[--color-muted-text] text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[--color-primary-accent]" aria-hidden="true" />
                Early access preview — foundation release
              </span>
            </div>

            <h1
              id="hero-title"
              className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl leading-[1.0] tracking-tighter mb-4"
            >
              <span className="block text-[--color-primary-accent]">UNIV</span>
              <span className="block text-[--color-warm-beige]">XRSE</span>
            </h1>

            <p className="font-sans text-[--color-primary-text] text-sm sm:text-base md:text-lg max-w-xl mb-6 sm:mb-8 leading-relaxed">
              A modern, multi-university student ecosystem. Your dashboard, documents, calendar,
              timetable, community, and opportunities — unified.
            </p>

            <div className="flex flex-col sm:flex-row items-start gap-3 mb-8 sm:mb-12">
              {isSignedIn ? (
                <Link href="/modules">
                  <Button variant="primary" size="lg">
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <GoogleSignInButton variant="primary" size="lg" redirectTo="/auth/callback?next=/modules" />
                  <Link href="/modules">
                    <Button variant="secondary" size="lg">
                      Explore Modules
                    </Button>
                  </Link>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-[--color-muted-text] text-xs sm:text-sm">
              <span className="flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-[--color-muted-text]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Targeting JG University, Ahmedabad
              </span>
              <span className="w-px h-5 bg-[--color-border]" aria-hidden="true" />
              <span className="flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-[--color-muted-text]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                {siteConfig.modules.length} Planned Modules
              </span>
              <span className="w-px h-5 bg-[--color-border]" aria-hidden="true" />
              <span className="flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-[--color-muted-text]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Phase 1: Foundation
              </span>
            </div>
          </div>

          {/* Right column: abstract pixel accent - spans 5/12, offset */}
          <div className="lg:col-span-5 lg:col-start-8 hidden lg:block relative">
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-2 opacity-30 pointer-events-none" aria-hidden="true">
              <div className="col-span-2 row-span-2 rounded-[4px] border-2 border-[--color-primary-accent] bg-[--color-primary-accent]/5" />
              <div className="rounded-[4px] border border-[--color-border] bg-[--color-card-background]/50" />
              <div className="col-span-2 rounded-[4px] border-2 border-[--color-ink] bg-[--color-yellow]/20" />
              <div className="rounded-[4px] border border-[--color-border] bg-[--color-card-background]/50" />
              <div className="rounded-[4px] border-2 border-[--color-success] bg-[--color-success]/10" />
            </div>
          </div>
        </div>

        {/* Scroll indicator - off-center, bottom-left of left column */}
        <div className="absolute bottom-6 left-0 lg:left-[10%]" aria-hidden="true">
          <button
            type="button"
            className="p-2 rounded-[4px] bg-[--color-card-background] border border-[--color-border] text-[--color-muted-text] hover:text-[--color-warm-beige] hover:border-[--color-border-hover] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]"
            aria-label="Scroll to modules"
            onClick={() => {
              const target = document.getElementById("modules");
              if (!target) return;
              const reduce =
                typeof window !== "undefined" &&
                window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
            }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}