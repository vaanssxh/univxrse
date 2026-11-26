"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { siteConfig } from "@/config/site";

export function Hero() {
  return (
    <section
      className="relative min-h-[90vh] flex items-center justify-center pt-16 pb-20 px-4 sm:px-6 lg:px-8 overflow-hidden"
      aria-labelledby="hero-title"
    >
      <div className="absolute inset-0 bg-grid-pattern opacity-30" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[--color-card-background]/20 to-[--color-background] pointer-events-none" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl text-center">
        <div className="mb-8 animate-fade-in">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[--color-card-background] border border-[--color-border] text-[--color-muted-text] text-xs font-medium uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-[--color-primary-accent] animate-pulse-soft" aria-hidden="true" />
            Early Access Preview — Demo Content Only
          </span>
        </div>

        <h1
          id="hero-title"
          className="font-pixel text-[--color-warm-beige] text-4xl sm:text-5xl md:text-6xl lg:text-7xl leading-[1.05] tracking-tight mb-6 animate-slide-up"
          style={{ animationDelay: "100ms" }}
        >
          <span className="block text-[--color-primary-accent]">UNIV</span>
          <span className="block text-[--color-warm-beige]">XRSE</span>
        </h1>

        <p
          className="font-sans text-[--color-primary-text] text-lg md:text-xl max-w-3xl mx-auto mb-10 leading-relaxed animate-slide-up"
          style={{ animationDelay: "200ms" }}
        >
          A modern, multi-university student ecosystem. Your dashboard, documents, calendar,
          timetable, community, and opportunities — unified.
        </p>

        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16 animate-slide-up"
          style={{ animationDelay: "300ms" }}
        >
          <Link href="/auth/signup">
            <Button size="lg" rightIcon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            }>
              Get Started Free
            </Button>
          </Link>
          <Link href="/modules">
            <Button variant="secondary" size="lg">
              Explore Modules
            </Button>
          </Link>
        </div>

        <div
          className="flex flex-wrap items-center justify-center gap-6 text-[--color-muted-text] text-sm animate-fade-in"
          style={{ animationDelay: "400ms" }}
        >
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4 text-[--color-primary-accent]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Targeting JG University, Ahmedabad
          </span>
          <span className="w-px h-6 bg-[--color-border]" aria-hidden="true" />
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4 text-[--color-success]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            {siteConfig.modules.length} Planned Modules
          </span>
          <span className="w-px h-6 bg-[--color-border]" aria-hidden="true" />
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4 text-[--color-info]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Phase 1: Foundation
          </span>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-fade-in" style={{ animationDelay: "600ms" }}>
        <button
          type="button"
          className="p-2 rounded-full bg-[--color-card-background] border border-[--color-border] text-[--color-muted-text] hover:text-[--color-warm-beige] hover:border-[--color-border-hover] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]"
          aria-label="Scroll to modules"
        >
          <svg className="w-6 h-6 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
          </svg>
        </button>
      </div>
    </section>
  );
}