"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

export function DashboardPreview() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8" aria-labelledby="dashboard-title">
      <div className="mx-auto max-w-7xl">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-12 lg:mb-16">
          <div className="lg:col-span-7">
            <Badge variant="muted" size="lg" className="mb-4">
              Prototype · Student dashboard
            </Badge>
            <h2 id="dashboard-title" className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-4">
              Your Campus <span className="text-[--color-primary-accent]">Command Center</span>
            </h2>
            <p className="text-[--color-muted-text] text-base sm:text-lg max-w-xl leading-relaxed">
              A unified dashboard showing announcements, quick actions, and campus information —
              personalized for every student. Select a module from the navigation to get started.
            </p>
          </div>
          <div className="lg:col-span-4 lg:col-start-9 hidden lg:block">
            <dl className="font-mono text-xs border-t border-[--color-border]">
              <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[--color-border]">
                <dt className="text-[--color-muted-text]">Announcements</dt>
                <dd className="text-[--color-primary-text]">Live · Supabase</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-[--color-border]">
                <dt className="text-[--color-muted-text]">Quick actions</dt>
                <dd className="text-[--color-primary-text]">4 MVP modules</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-[--color-muted-text]">Stats</dt>
                <dd className="text-[--color-primary-text]">Populate on use</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <Card variant="pixel" padding="md">
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-[4px] bg-[--color-primary-accent] flex items-center justify-center">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-sans text-[--color-primary-text] text-lg font-medium">Overview</p>
                      <p className="text-[--color-muted-text] text-sm">Student</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="muted" size="sm">
                      Home
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="font-sans text-[--color-primary-text] text-sm font-medium mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-[--color-muted-text]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.599 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    Announcements
                  </h3>
                  <div className="space-y-3" role="list">
                    {/* Announcements will be loaded from Supabase; showing empty state */}
                    <p className="text-[--color-muted-text] text-sm py-8">
                      No announcements at this time. Check back later or ask your admin to publish announcements.
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="font-sans text-[--color-primary-text] text-sm font-medium mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-[--color-muted-text]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    Quick Links
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" role="list">
                    {/* MVP module navigation links */}
                    <Link href="/unihome" key="announcements">
                      <article
                        className={cn(
                          "p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] cursor-pointer group"
                        )}
                        role="listitem"
                      >
                        <div className="w-10 h-10 rounded-[4px] flex items-center justify-center mb-3 border" style={{ backgroundColor: "rgba(244,90,77,0.2)", borderColor: "var(--color-primary-accent)" }}>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-primary-accent)" }} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                          </svg>
                        </div>
                        <h4 className="font-medium text-[--color-primary-text] text-sm mb-1">Announcements</h4>
                        <p className="text-[--color-muted-text] text-xs">View system announcements</p>
                      </article>
                    </Link>
                    <Link href="/unitimetable" key="timetable">
                      <article
                        className={cn(
                          "p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] cursor-pointer group"
                        )}
                        role="listitem"
                      >
                        <div className="w-10 h-10 rounded-[4px] flex items-center justify-center mb-3 border" style={{ backgroundColor: "rgba(46,139,107,0.2)", borderColor: "var(--color-success)" }}>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-success)" }} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                          </svg>
                        </div>
                        <h4 className="font-medium text-[--color-primary-text] text-sm mb-1">Timetable</h4>
                        <p className="text-[--color-muted-text] text-xs">View your schedule</p>
                      </article>
                    </Link>
                    <Link href="/unicalendar" key="calendar">
                      <article
                        className={cn(
                          "p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] cursor-pointer group"
                        )}
                        role="listitem"
                      >
                        <div className="w-10 h-10 rounded-[4px] flex items-center justify-center mb-3 border" style={{ backgroundColor: "rgba(244,90,77,0.2)", borderColor: "var(--color-primary-accent)" }}>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-primary-accent)" }} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <h4 className="font-medium text-[--color-primary-text] text-sm mb-1">Calendar</h4>
                        <p className="text-[--color-muted-text] text-xs">Upcoming events</p>
                      </article>
                    </Link>
                    <Link href="/unistudy-resources" key="resources">
                      <article
                        className={cn(
                          "p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] cursor-pointer group"
                        )}
                        role="listitem"
                      >
                        <div className="w-10 h-10 rounded-[4px] flex items-center justify-center mb-3 border" style={{ backgroundColor: "rgba(183,121,31,0.2)", borderColor: "var(--color-warning)" }}>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-warning)" }} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                          </svg>
                        </div>
                        <h4 className="font-medium text-[--color-primary-text] text-sm mb-1">Resources</h4>
                        <p className="text-[--color-muted-text] text-xs">Study resources & PDFs</p>
                      </article>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
            <Card variant="pixel" padding="md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <svg className="w-6 h-6 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Your Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Stats section removed - no fabricated data */}
                <p className="text-[--color-muted-text] text-sm py-8">
                  Real statistics will appear once you&apos;ve engaged with your modules.
                </p>
              </CardContent>
            </Card>

            <Card variant="pixel" padding="md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <svg className="w-6 h-6 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Quick Links
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {/* Only MVP module links - no postponed features */}
                <a
                  href="/unihome"
                  className="flex items-center gap-3 p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] group"
                >
                  <div className="w-8 h-8 rounded-[4px] flex items-center justify-center flex-shrink-0 border" style={{ backgroundColor: "rgba(244,90,77,0.2)", borderColor: "var(--color-primary-accent)" }}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-primary-accent)" }} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[--color-primary-text] text-sm">Home</p>
                    <p className="text-[--color-muted-text] text-xs">Dashboard</p>
                  </div>
                  <svg className="w-4 h-4 text-[--color-muted-text] group-hover:text-[--color-primary-accent] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </a>
                <a
                  href="/unitimetable"
                  className="flex items-center gap-3 p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] group"
                >
                  <div className="w-8 h-8 rounded-[4px] flex items-center justify-center flex-shrink-0 border" style={{ backgroundColor: "rgba(46,139,107,0.2)", borderColor: "var(--color-success)" }}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-success)" }} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[--color-primary-text] text-sm">Timetable</p>
                    <p className="text-[--color-muted-text] text-xs">View schedule</p>
                  </div>
                  <svg className="w-4 h-4 text-[--color-muted-text] group-hover:text-[--color-primary-accent] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </a>
                <a
                  href="/unicalendar"
                  className="flex items-center gap-3 p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] group"
                >
                  <div className="w-8 h-8 rounded-[4px] flex items-center justify-center flex-shrink-0 border" style={{ backgroundColor: "rgba(244,90,77,0.2)", borderColor: "var(--color-primary-accent)" }}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-primary-accent)" }} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[--color-primary-text] text-sm">Calendar</p>
                    <p className="text-[--color-muted-text] text-xs">Upcoming events</p>
                  </div>
                  <svg className="w-4 h-4 text-[--color-muted-text] group-hover:text-[--color-primary-accent] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </a>
                <a
                  href="/unistudy-resources"
                  className="flex items-center gap-3 p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-[border-color,background-color] group"
                >
                  <div className="w-8 h-8 rounded-[4px] flex items-center justify-center flex-shrink-0 border" style={{ backgroundColor: "rgba(183,121,31,0.2)", borderColor: "var(--color-warning)" }}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: "var(--color-warning)" }} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[--color-primary-text] text-sm">Resources</p>
                    <p className="text-[--color-muted-text] text-xs">Study library</p>
                  </div>
                  <svg className="w-4 h-4 text-[--color-muted-text] group-hover:text-[--color-primary-accent] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622z" />
                  </svg>
                </a>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}