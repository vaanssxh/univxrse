"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { siteConfig } from "@/config/site";

const moduleIcons: Record<string, React.ReactNode> = {
  home: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  ),
  vault: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
  calendar: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  ),
  timetable: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  ),
  community: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  contribute: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  ),
  credits: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  opportunities: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  mentor: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  ),
  admin: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
};

const statusLabels = {
  planned: "Planned",
  "in-development": "In Development",
  beta: "Beta",
  live: "Live",
};

const statusBadgeVariants = {
  planned: "muted" as const,
  "in-development": "info" as const,
  beta: "warning" as const,
  live: "success" as const,
};

export function ModuleCards() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[--color-pink]" aria-labelledby="modules-title">
      <div className="mx-auto max-w-7xl">
        <div className="grid lg:grid-cols-12 gap-8 items-end mb-12 lg:mb-16">
          <div className="lg:col-span-7">
            <Badge variant="muted" size="lg" className="mb-4">
              Ecosystem
            </Badge>
            <h2 id="modules-title" className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-4">
              The <span className="text-[--color-primary-accent]">Univxrse</span> Modules
            </h2>
            <p className="text-[--color-muted-text] text-base sm:text-lg max-w-xl leading-relaxed">
              Eleven modules covering a student&apos;s full academic life.
              Built for JG University first, designed for every campus.
            </p>
          </div>
          <div className="lg:col-span-4 lg:col-start-9 hidden lg:block">
            <dl className="font-mono text-xs border-t border-[--color-ink]">
              <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[--color-border]">
                <dt className="text-[--color-muted-text]">Modules</dt>
                <dd className="text-[--color-ink]">{siteConfig.modules.length}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[--color-border]">
                <dt className="text-[--color-muted-text]">Status</dt>
                <dd className="text-[--color-ink]">All planned</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-[--color-muted-text]">Phase</dt>
                <dd className="text-[--color-ink]">1 — Foundation</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {siteConfig.modules.map((module, index) => (
            <Link href={module.href} key={module.id}>
              <article
                className={`group relative ${index % 2 === 1 ? "xl:mt-8" : ""}`}
              >
                <Card variant="pixel" padding="md" hoverable className="card-lift h-full flex flex-col">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div
                        className="tile-tactile w-12 h-12 rounded-[4px] flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${module.color}20`, borderColor: module.color, color: module.color }}
                      >
                        {moduleIcons[module.icon]}
                      </div>
                      <Badge
                        variant={statusBadgeVariants[module.status]}
                        size="sm"
                        className="whitespace-nowrap"
                      >
                        {statusLabels[module.status]}
                      </Badge>
                    </div>
                    <CardTitle className="font-display text-lg sm:text-xl font-semibold tracking-tight">{module.name}</CardTitle>
                    <CardDescription className="text-base">{module.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1" />
                </Card>
              </article>
            </Link>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-[--color-muted-text] text-sm mb-4">
            All modules are in
            <span className="mx-1 inline-block rounded-[4px] border-2 border-[--color-ink] bg-[--color-yellow] px-2 py-0.5 font-mono text-xs font-semibold text-[--color-ink] shadow-[2px_2px_0_0_var(--color-ink)]">
              planned
            </span>
            stage. This preview demonstrates the intended module structure and visual design.
          </p>
          <Link href="/modules">
            <Button variant="secondary" size="md">
              View Full Module Roadmap
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}