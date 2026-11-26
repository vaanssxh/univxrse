"use client";

import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn, formatRelativeTime, getInitials } from "@/lib/utils";

// Fixed reference date for demo (Jan 16, 2024) to avoid hydration mismatches
const DEMO_REFERENCE_DATE = new Date("2024-01-16T12:00:00Z");

const contributions = [
  {
    id: "1",
    userName: "Arjun Patel",
    userAvatar: null,
    type: "code" as const,
    title: "UniTimetable Conflict Detection Algorithm",
    description: "Implemented a graph-based algorithm to detect timetable conflicts in real-time. Reduces scheduling errors by 94%.",
    module: "UniTimetable",
    creditsEarned: 150,
    createdAt: "2024-01-10T14:30:00Z",
    status: "approved" as const,
  },
  {
    id: "2",
    userName: "Sneha Reddy",
    userAvatar: null,
    type: "documentation" as const,
    title: "UniVault API Documentation v2.0",
    description: "Comprehensive API docs with interactive examples, authentication flows, and error handling guides.",
    module: "UniVault",
    creditsEarned: 80,
    createdAt: "2024-01-08T09:15:00Z",
    status: "approved" as const,
  },
  {
    id: "3",
    userName: "Rahul Mehta",
    userAvatar: null,
    type: "design" as const,
    title: "UniCommunity Dark Mode Theme",
    description: "Designed and implemented a cohesive dark mode theme for the community module with accessibility compliance.",
    module: "UniCommunity",
    creditsEarned: 120,
    createdAt: "2024-01-05T16:45:00Z",
    status: "approved" as const,
  },
  {
    id: "4",
    userName: "Kavya Nair",
    userAvatar: null,
    type: "community" as const,
    title: "Peer Mentorship Program Framework",
    description: "Created the structure for UniMentor including matching algorithms, session templates, and feedback loops.",
    module: "UniMentor",
    creditsEarned: 200,
    createdAt: "2024-01-03T11:20:00Z",
    status: "approved" as const,
  },
  {
    id: "5",
    userName: "Devansh Shah",
    userAvatar: null,
    type: "research" as const,
    title: "Blockchain Credential Verification Research",
    description: "Feasibility study for verifiable credentials using Polygon zkEVM. Includes gas optimization strategies.",
    module: "UniVault",
    creditsEarned: 180,
    createdAt: "2024-01-01T10:00:00Z",
    status: "pending" as const,
  },
  {
    id: "6",
    userName: "Ananya Desai",
    userAvatar: null,
    type: "mentorship" as const,
    title: "First-Year CS Orientation Sessions",
    description: "Conducted 8 weekly sessions for 120+ first-year students covering academics, campus life, and resources.",
    module: "UniMentor",
    creditsEarned: 90,
    createdAt: "2023-12-28T15:30:00Z",
    status: "approved" as const,
  },
];

const typeStyles = {
  code: { bg: "#6b9b6b", label: "Code", icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  )},
  documentation: { bg: "#5a8bbd", label: "Documentation", icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  )},
  design: { bg: "#D96D5E", label: "Design", icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17a.003.003 0 01-.003-.003z" />
    </svg>
  )},
  community: { bg: "#E8D6B8", label: "Community", icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  )},
  research: { bg: "#c95a5a", label: "Research", icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  )},
  mentorship: { bg: "#d4a55e", label: "Mentorship", icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  )},
};

const leaderboard = [
  { rank: 1, name: "Arjun Patel", university: "JG University", credits: 2847, contributions: 12 },
  { rank: 2, name: "Kavya Nair", university: "JG University", credits: 2456, contributions: 9 },
  { rank: 3, name: "Sneha Reddy", university: "JG University", credits: 2103, contributions: 15 },
  { rank: 4, name: "Devansh Shah", university: "JG University", credits: 1876, contributions: 7 },
  { rank: 5, name: "Rahul Mehta", university: "JG University", credits: 1654, contributions: 11 },
  { rank: 6, name: "Ananya Desai", university: "JG University", credits: 1432, contributions: 8 },
  { rank: 7, name: "Priya Sharma", university: "JG University", credits: 1247, contributions: 12 },
  { rank: 8, name: "Aditya Joshi", university: "JG University", credits: 1108, contributions: 6 },
];

export function Contributions() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8" aria-labelledby="contributions-title">
      <div className="mx-auto max-w-7xl">
        <div className="text-center mb-12">
          <Badge variant="accent" size="lg" className="mb-4">
            <span className="font-pixel text-xs">ECOSYSTEM</span>
          </Badge>
          <h2 id="contributions-title" className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-4">
            Student <span className="text-[--color-primary-accent]">Contributions</span> & UniCredits
          </h2>
          <p className="text-[--color-muted-text] text-lg max-w-2xl mx-auto leading-relaxed">
            Students earn UniCredits by contributing code, documentation, designs, research, community work,
            and mentorship. Credits unlock perks, recognition, and governance rights. Demo data shown.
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
                <Badge variant="accent" size="sm">Demo Data</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {contributions.map((contribution) => {
                const typeInfo = typeStyles[contribution.type];
                return (
                  <article
                    key={contribution.id}
                    className="p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/50 hover:border-[--color-border-hover] transition-all"
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className="w-10 h-10 rounded-[4px] flex items-center justify-center flex-shrink-0 text-white"
                        style={{ backgroundColor: typeInfo.bg }}
                      >
                        {typeInfo.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium text-[--color-primary-text] text-sm">{contribution.title}</h4>
                              <Badge variant={contribution.status === "approved" ? "success" : contribution.status === "pending" ? "warning" : "error"} size="sm">
                                {contribution.status}
                              </Badge>
                            </div>
                            <p className="text-[--color-muted-text] text-xs mb-2">{contribution.description}</p>
                            <div className="flex items-center gap-3 text-xs text-[--color-muted-text]">
                              <span className="flex items-center gap-1">
                                {typeInfo.icon}
                                <span>{typeInfo.label}</span>
                              </span>
                              <span className="flex items-center gap-1">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                                </svg>
                                {contribution.module}
                              </span>
                              <span className="flex items-center gap-1">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                {formatRelativeTime(contribution.createdAt, DEMO_REFERENCE_DATE)}
                              </span>
                            </div>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="font-pixel text-[--color-warm-beige] text-lg">+{contribution.creditsEarned}</p>
                            <p className="text-[--color-muted-text] text-xs">UniCredits</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-[4px] bg-[--color-primary-accent]/20 border border-[--color-primary-accent] flex items-center justify-center text-[--color-primary-accent] text-xs font-medium">
                            {getInitials(contribution.userName)}
                          </div>
                          <span className="text-[--color-primary-text] text-sm font-medium">{contribution.userName}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </CardContent>
            <CardFooter>
              <Button variant="ghost" size="sm" fullWidth className="justify-center">
                View All Contributions
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Button>
            </CardFooter>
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
              {leaderboard.map((entry) => (
                <div
                  key={entry.rank}
                  className={cn(
                    "flex items-center gap-4 p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/50 hover:border-[--color-border-hover] transition-all",
                    entry.rank <= 3 && "bg-[--color-warm-beige]/5 border-[--color-warm-beige]/30"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-[4px] flex items-center justify-center font-pixel text-sm font-bold flex-shrink-0",
                    entry.rank === 1 && "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30",
                    entry.rank === 2 && "bg-gray-400/20 text-gray-300 border border-gray-400/30",
                    entry.rank === 3 && "bg-amber-600/20 text-amber-400 border border-amber-600/30",
                    entry.rank > 3 && "bg-[--color-card-background] text-[--color-muted-text] border border-[--color-border]"
                  )}>
                    #{entry.rank}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-[--color-primary-text] text-sm truncate">{entry.name}</span>
                      <Badge variant="muted" size="sm">{entry.university}</Badge>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-[--color-muted-text]">
                      <span className="flex items-center gap-1">
                        <svg className="w-3 h-3 text-[--color-warm-beige]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M10 15a5 5 0 01-5-5V8.31c0-.97.53-1.84 1.32-2.26a9.958 9.958 0 014.68 0c.79.42 1.32 1.29 1.32 2.26V10a5 5 0 01-5 5zm0 2a8 8 0 01-8-8c0-2.47 1.22-4.66 3.08-5.94.16-.11.35-.17.54-.17s.38.06.54.17C14.78 5.34 16 7.53 16 10a8 8 0 01-8 8z" />
                        </svg>
                        {entry.credits.toLocaleString()} credits
                      </span>
                      <span className="flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {entry.contributions} contributions
                      </span>
                    </div>
                  </div>
                  {entry.rank <= 3 && (
                    <div className="flex items-center gap-1 text-[--color-warm-beige]">
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
            <CardFooter>
              <div className="flex items-center justify-between">
                <p className="text-[--color-muted-text] text-sm">
                  <span className="font-pixel text-[--color-primary-accent] text-xs">DEMO</span>{" "}
                  Rankings based on demo data. Real leaderboards require authentication.
                </p>
                <Button variant="ghost" size="sm">
                  View Full Leaderboard
                </Button>
              </div>
            </CardFooter>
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
            {[
              {
                icon: (
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                ),
                title: "Contribute",
                description: "Code, docs, designs, research, community work, mentorship — every contribution counts.",
                color: "#6b9b6b",
              },
              {
                icon: (
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                ),
                title: "Earn Credits",
                description: "Credits awarded by module maintainers and peer review. Transparent, auditable, portable.",
                color: "#E8D6B8",
              },
              {
                icon: (
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                ),
                title: "Unlock Perks",
                description: "Priority access, governance votes, exclusive events, certificate verification, and more.",
                color: "#B9473D",
              },
            ].map((item, index) => (
              <div
                key={index}
                className="text-center p-6 rounded-[4px] border border-[--color-border] bg-[--color-background]/50 hover:border-[--color-border-hover] transition-all"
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