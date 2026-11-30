"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Contributions() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8" aria-labelledby="contributions-title">
      <div className="mx-auto max-w-7xl">
        <div className="text-center mb-12">
          <Badge variant="accent" size="lg" className="mb-4">
            <span className="font-pixel text-xs">PROTOTYPE</span> Student Contributions
          </Badge>
          <h2 id="contributions-title" className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-4">
            Student <span className="text-[--color-primary-accent]">Contributions</span> & UniCredits
          </h2>
          <p className="text-[--color-muted-text] text-lg max-w-2xl mx-auto leading-relaxed">
            Students earn UniCredits by contributing code, documentation, designs, research, community work,
            and mentorship. Credits unlock perks, recognition, and governance rights. Connect with modules to start earning.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 mb-12">
          <Card variant="pixel" padding="md">
            <CardHeader>
              <div className="flex items-center justify-between mb-4">
                <CardTitle className="flex items-center gap-2">
                  <svg className="w-6 h-6 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  Recent Contributions
                </CardTitle>
                <Badge variant="accent" size="sm" className="text-[--color-primary-accent]">
                  PROTOTYPE
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* No contributions yet - invite user to start contributing */}
              <div className="p-8 text-center border border-[--color-border] bg-[--color-background]/60 rounded-[4px]">
                <svg className="w-12 h-12 text-[--color-muted-text] mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <p className="font-pixel text-[--color-warm-beige] text-lg">No contributions yet</p>
                <p className="text-[--color-muted-text] text-sm">Start by contributing to a module — code, documentation, designs, research, or mentorship — to begin earning UniCredits.</p>
                <a
                  href="/modules"
                  className="flex items-center gap-2 rounded-[4px] border border-[--color-primary-accent] bg-[--color-primary-accent] text-[--color-background] text-sm font-medium px-4 py-2 hover:bg-[--color-primary-accent]/90 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  Browse Modules
                </a>
              </div>
            </CardContent>
          </Card>

          <Card variant="pixel" padding="md">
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
              <div className="p-6 text-center border border-[--color-border] bg-[--color-background]/60 rounded-[4px]">
                <svg className="w-12 h-12 text-[--color-muted-text] mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                <p className="font-pixel text-[--color-warm-beige] text-lg">No leaderboard data</p>
                <p className="text-[--color-muted-text] text-sm">Real leaderboards require authentication and contribution activity. Your contributions will appear here as you engage with modules.</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card variant="pixel" padding="lg" className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[--color-primary-accent]/15 text-[--color-primary-accent] border border-[--color-primary-accent]/30 text-sm font-medium mb-4">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              How UniCredits Work
            </div>
            <h3 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl leading-tight mb-4">
              Earn. <span className="text-[--color-primary-accent]">Build.</span> Unlock.
            </h3>
            <p className="text-[--color-muted-text] text-lg max-w-2xl mx-auto leading-relaxed">
              Every contribution to the Univxrse ecosystem earns you UniCredits — a universal
              reputation currency across all modules and universities.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[{
              icon: (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              ),
              title: "Contribute",
              description: "Code, docs, designs, research, community work, mentorship — every contribution counts.",
              color: "#6b9b6b",
            }, {
              icon: (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              ),
              title: "Earn Credits",
              description: "Credits awarded by module maintainers and peer review. Transparent, auditable, portable.",
              color: "#E8D6B8",
            }, {
              icon: (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              ),
              title: "Unlock Perks",
              description: "Priority access, governance votes, exclusive events, certificate verification, and more.",
              color: "#B9473D",
            }].map((item, index) => (
              <div
                key={index}
                className="text-center p-6 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] transition-all"
              >
                <div
                  className="w-16 h-16 rounded-[4px] flex items-center justify-center mx-auto mb-4 text-white"
                  style={{ backgroundColor: item.color }}
                >
                  {item.icon}
                </div>
                <h4 className="font-pixel text-[--color-warm-beige] text-lg mb-2">{item.title}</h4>
                <p className="text-[--color-muted-text] text-sm leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </section>
  );
}