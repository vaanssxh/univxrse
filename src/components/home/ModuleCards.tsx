"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { siteConfig, type Module } from "@/config/site";
import { StudentOnboarding } from "@/components/home/StudentOnboarding";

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
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.436 60.436 0 00-.491-6.347m-15.482 4.573a51.645 51.645 0 0115.906-3.225m-15.906 7.5h14.236a74.589 74.589 0 0012.65-1.23" />
    </svg>
  ),
  admin: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V3m0 16v-3m5.066-4.066 2.12-2.12m-11.313-.046L6.04 12.046m13.92 0-1.344-1.344M4.24 20.24l1.344-1.344m0-12.8 1.344 1.344m8.482 8.482L20.24 19.76M12 12a2 2 0 114 0c0 .553-.225 1.054-.593 1.412m-2.806-.819a1.5 1.5 0 10-3 0m.806.819a.998.998 0 00.399.399" />
    </svg>
  ),
  book: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.042v12.916M6.75 6.253h2.25a2.25 2.25 0 012.25 2.25v12m0-12a2.25 2.25 0 00-2.25 2.25V21m5.25-14.747h2.25a2.25 2.25 0 012.25 2.25v12m0-12a2.25 2.25 0 00-2.25 2.25V21" />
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

function ModuleCard({ module }: { module: Module }) {
  return (
    <Link href={module.href}>
      <article className="group relative">
        <Card variant="pixel" padding="md" hoverable className="card-lift h-full flex flex-col">
          <CardHeader>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div
                className="tile-tactile w-12 h-12 rounded-[4px] flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: `${module.color}20`, borderColor: module.color, color: module.color }}
              >
                {moduleIcons[module.icon]}
              </div>
              <Badge variant={statusBadgeVariants[module.status]} size="sm" className="whitespace-nowrap">
                {statusLabels[module.status]}
              </Badge>
            </div>
            <CardTitle className="font-display text-lg sm:text-xl font-semibold tracking-tight">{module.name}</CardTitle>
            <CardDescription className="text-base">{module.description}</CardDescription>
            {module.adminOnly && (
              <p className="mt-2 font-mono text-xs text-[--color-muted-text]">
                Available to university administrators
              </p>
            )}
          </CardHeader>
          <CardContent className="flex-1" />
        </Card>
      </article>
    </Link>
  );
}

export function ModuleCards() {
  const liveModules = siteConfig.modules.filter((module) => module.status === "live");
  const plannedModules = siteConfig.modules.filter((module) => module.status !== "live");

  return (
    <section
      id="modules"
      className="py-20 px-4 sm:px-6 lg:px-8 bg-[--color-pink] scroll-mt-16"
      aria-labelledby="modules-title"
    >
      <div className="mx-auto max-w-7xl">
        <StudentOnboarding />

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
              The ones working today come first; the rest of the roadmap follows.
            </p>
          </div>
          <div className="lg:col-span-4 lg:col-start-9 hidden lg:block">
            <dl className="font-mono text-xs border-t border-[--color-ink]">
              <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[--color-border]">
                <dt className="text-[--color-muted-text]">Modules</dt>
                <dd className="text-[--color-ink]">{siteConfig.modules.length}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[--color-border]">
                <dt className="text-[--color-muted-text]">Live now</dt>
                <dd className="text-[--color-ink]">{liveModules.length}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-[--color-muted-text]">Phase</dt>
                <dd className="text-[--color-ink]">1 — Foundation</dd>
              </div>
            </dl>
          </div>
        </div>

        <div aria-labelledby="modules-working-title">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <h3 id="modules-working-title" className="font-pixel text-lg sm:text-xl text-[--color-warm-beige]">
              Working <span className="text-[--color-success]">now</span>
            </h3>
            <Badge variant="success" size="sm" className="whitespace-nowrap">
              {liveModules.length} live
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {liveModules.map((module) => (
              <ModuleCard key={module.id} module={module} />
            ))}
          </div>
        </div>

        <div className="mt-16" aria-labelledby="modules-planned-title">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <h3 id="modules-planned-title" className="font-pixel text-lg sm:text-xl text-[--color-warm-beige]">
              Planned
            </h3>
            <Badge variant="muted" size="sm" className="whitespace-nowrap">
              On the roadmap
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {plannedModules.map((module) => (
              <ModuleCard key={module.id} module={module} />
            ))}
          </div>
        </div>

        <div className="mt-12 text-center">
          <p className="text-[--color-muted-text] text-sm mb-4">
            {plannedModules.length} modules are in the
            <span className="mx-1 inline-block rounded-[4px] border-2 border-[--color-ink] bg-[--color-yellow] px-1.5 py-0.5 font-mono text-xs font-semibold text-[--color-ink] shadow-[2px_2px_0_0_var(--color-ink)]">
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
