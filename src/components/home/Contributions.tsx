"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Contributions() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8" aria-labelledby="contributions-title">
      <div className="mx-auto max-w-7xl">
        <div className="grid lg:grid-cols-12 gap-8 items-end mb-12 lg:mb-16">
          <div className="lg:col-span-7">
            <Badge variant="muted" size="lg" className="mb-4">
              Prototype · Student contributions
            </Badge>
            <h2 id="contributions-title" className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-4">
              Student <span className="text-[--color-primary-accent]">Contributions</span> & UniCredits
            </h2>
            <p className="text-[--color-muted-text] text-base sm:text-lg max-w-xl leading-relaxed">
              Students earn UniCredits by contributing code, documentation, designs, research,
              and community work. Credits carry recognition and governance rights across the ecosystem.
            </p>
          </div>
          <div className="lg:col-span-4 lg:col-start-9 hidden lg:flex lg:justify-end">
            <span className="font-mono text-xs text-[--color-muted-text] border-t-2 border-[--color-ink] pt-3 max-w-[14rem]">
              Recognition + governance — portable across every module and campus
            </span>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 mb-12 items-start">
          <Card variant="pixel" padding="md" className="lg:col-span-7">
            <CardHeader>
              <div className="flex items-center justify-between mb-4">
                <CardTitle className="flex items-center gap-2">
                  <svg className="w-6 h-6 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  Recent Contributions
                </CardTitle>
                <Badge variant="muted" size="sm">
                  Prototype
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* No contributions yet - invite user to start contributing */}
              <div className="p-8 border border-[--color-border] bg-[--color-background]/60 rounded-[4px]">
                <svg className="w-12 h-12 text-[--color-muted-text] mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <p className="font-sans text-[--color-primary-text] text-lg font-medium">No contributions yet</p>
                <p className="text-[--color-muted-text] text-sm mb-5">Start by contributing to a module — code, documentation, designs, research, or mentorship — to begin earning UniCredits.</p>
                <a
                  href="/modules"
                  className="inline-flex items-center gap-2 rounded-[4px] border border-[--color-primary-accent] bg-[--color-primary-accent] text-[--color-cream] text-sm font-medium px-4 py-2 hover:bg-[--color-primary-accent]/90 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  Browse Modules
                </a>
              </div>
            </CardContent>
          </Card>

          <Card variant="pixel" padding="md" className="lg:col-span-4 lg:col-start-9">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <svg className="w-6 h-6 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                UniCredits Leaderboard
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Empty state - no fabricated rankings */}
              <div className="p-6 border border-[--color-border] bg-[--color-background]/60 rounded-[4px]">
                <svg className="w-12 h-12 text-[--color-muted-text] mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                <p className="font-sans text-[--color-primary-text] text-lg font-medium">No leaderboard data</p>
                <p className="text-[--color-muted-text] text-sm">Real leaderboards require authentication and contribution activity. Your contributions will appear here as you engage with modules.</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card variant="pixel" padding="lg">
          <div className="grid lg:grid-cols-12 gap-8 mb-10 items-end">
            <div className="lg:col-span-7">
              <p className="font-mono text-xs text-[--color-primary-accent] mb-3 flex items-center gap-2">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                How UniCredits work
              </p>
              <h3 className="font-sans text-[--color-primary-text] text-2xl sm:text-3xl font-medium leading-tight mb-4">
                Contribute. Earn. <span className="text-[--color-primary-accent]">Get rewarded.</span>
              </h3>
              <p className="text-[--color-muted-text] text-base sm:text-lg max-w-xl leading-relaxed">
                Every contribution earns UniCredits, which carry standing across every module
                and university in the ecosystem.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:pr-16">
            {[{
              icon: (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              ),
              title: "Contribute",
              description: "Code, docs, designs, research, community work, mentorship — every contribution counts.",
              color: "#2E8B6B",
            }, {
              icon: (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              ),
              title: "Earn Credits",
              description: "Credits awarded by module maintainers and peer review. Transparent, auditable, portable.",
              color: "#B7791F",
            }, {
              icon: (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              ),
              title: "Get Perks",
              description: "Priority access, governance votes, exclusive events, certificate verification, and more.",
              color: "#D9453A",
            }].map((item, index) => (
              <div
                key={index}
                className="p-6 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] transition-[border-color]"
              >
                <div
                  className="w-12 h-12 rounded-[4px] flex items-center justify-center mb-4 border"
                  style={{ backgroundColor: `${item.color}20`, borderColor: item.color, color: item.color }}
                >
                  {item.icon}
                </div>
                <h4 className="font-sans text-[--color-primary-text] text-lg font-medium mb-2">{item.title}</h4>
                <p className="text-[--color-muted-text] text-sm leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </section>
  );
}