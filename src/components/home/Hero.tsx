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
        className="relative min-h-[75vh] flex items-center justify-center pt-16 pb-12 px-4 sm:px-6 lg:px-8 overflow-hidden"
        aria-labelledby="hero-title"
      >
        <div className="absolute inset-0 bg-grid-pattern" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[--color-card-background]/5 to-[--color-background] pointer-events-none" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl text-center">
          <div className="mb-6 animate-fade-in">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[--color-card-background] border border-[--color-border] text-[--color-muted-text] text-xs font-medium uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[--color-primary-accent] animate-pulse-soft" aria-hidden="true" />
              Early Access Preview — Foundation Release
            </span>
          </div>
          <h1
            id="hero-title"
            className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl lg:text-6xl leading-[1.0] tracking-tighter mb-4 animate-slide-up"
            style={{ animationDelay: "100ms" }}
          >
            <span className="block text-[--color-primary-accent]">UNIV</span>
            <span className="block text-[--color-warm-beige]">XRSE</span>
          </h1>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12 animate-slide-up" style={{ animationDelay: "300ms" }}>
            <div className="h-12 w-40 animate-pulse bg-[--color-card-background] rounded-[4px]" aria-hidden="true" />
            <div className="h-12 w-40 animate-pulse bg-[--color-card-background] rounded-[4px]" aria-hidden="true" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="relative min-h-[75vh] flex items-center justify-center pt-16 pb-12 px-4 sm:px-6 lg:px-8 overflow-hidden"
      aria-labelledby="hero-title"
    >
      <div className="absolute inset-0 bg-grid-pattern" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[--color-card-background]/5 to-[--color-background] pointer-events-none" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl text-center">
        <div className="mb-6 animate-fade-in">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[--color-card-background] border border-[--color-border] text-[--color-muted-text] text-xs font-medium uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[--color-primary-accent] animate-pulse-soft" aria-hidden="true" />
            Early Access Preview — Foundation Release
          </span>
        </div>

        <h1
          id="hero-title"
          className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl leading-[1.0] tracking-tighter mb-4 animate-slide-up"
          style={{ animationDelay: "100ms" }}
        >
          <span className="block text-[--color-primary-accent]">UNIV</span>
          <span className="block text-[--color-warm-beige]">XRSE</span>
        </h1>

        <p
          className="font-sans text-[--color-primary-text] text-sm sm:text-base md:text-lg max-w-xl sm:max-w-2xl mx-auto mb-6 sm:mb-8 leading-relaxed animate-slide-up"
          style={{ animationDelay: "200ms" }}
        >
          A modern, multi-university student ecosystem. Your dashboard, documents, calendar,
          timetable, community, and opportunities — unified.
        </p>

        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8 sm:mb-12 animate-slide-up"
          style={{ animationDelay: "300ms" }}
        >
          {isSignedIn ? (
            <Link href="/modules">
              <Button variant="primary" size="lg">
                Go to Dashboard
              </Button>
            </Link>
          ) : (
            <>
              <GoogleSignInButton variant="primary" size="lg" redirectTo="/auth/callback?next=/modules">
                Get Started Free
              </GoogleSignInButton>
              <Link href="/modules">
                <Button variant="secondary" size="lg">
                  Explore Modules
                </Button>
              </Link>
            </>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[--color-muted-text] text-xs sm:text-sm animate-fade-in"
          style={{ animationDelay: "400ms" }}
        >
          <span className="flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 text-[--color-primary-accent]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Targeting JG University, Ahmedabad
          </span>
          <span className="w-px h-5 bg-[--color-border]" aria-hidden="true" />
          <span className="flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 text-[--color-success]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            {siteConfig.modules.length} Planned Modules
          </span>
          <span className="w-px h-5 bg-[--color-border]" aria-hidden="true" />
          <span className="flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 text-[--color-info]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Phase 1: Foundation
          </span>
        </div>
      </div>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 animate-fade-in" style={{ animationDelay: "500ms" }}>
        <button
          type="button"
          className="p-2 rounded-full bg-[--color-card-background] border border-[--color-border] text-[--color-muted-text] hover:text-[--color-warm-beige] hover:border-[--color-border-hover] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]"
          aria-label="Scroll to modules"
        >
          <svg className="w-5 h-5 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
          </svg>
        </button>
      </div>
    </section>
  );
}