"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { cn, formatRelativeTime } from "@/lib/utils";

const demoUser = {
  name: "Priya Sharma",
  program: "B.Tech Computer Science",
  year: 3,
  university: "JG University",
  credits: 1247,
  avatar: null,
};

const announcements = [
  {
    id: "1",
    title: "Mid-Semester Exam Schedule Released",
    content: "The exam timetable for Semester 5 is now available. Check UniCalendar for your personalized schedule.",
    type: "info" as const,
    author: "Academic Office",
    publishedAt: "2024-01-15T10:00:00Z",
    priority: "high" as const,
  },
  {
    id: "2",
    title: "Hackathon Registration Opens Tomorrow",
    content: "JGU HackFest 2024 registrations open at 10 AM. Form teams of 3-4. Prizes worth ₹2L+.",
    type: "success" as const,
    author: "Tech Club",
    publishedAt: "2024-01-14T16:30:00Z",
    priority: "medium" as const,
  },
  {
    id: "3",
    title: "Library Extended Hours During Exams",
    content: "Central Library will remain open 24/7 from Jan 20 - Feb 10. Bring your student ID for entry.",
    type: "warning" as const,
    author: "Library Admin",
    publishedAt: "2024-01-13T09:00:00Z",
    priority: "medium" as const,
  },
];

const quickActions = [
  { id: "1", label: "View Timetable", description: "Today's classes & rooms", icon: "timetable", href: "/unitimetable", color: "#6b9b6b" },
  { id: "2", label: "Check Grades", description: "Semester 4 results", icon: "grades", href: "/univault/grades", color: "#B9473D" },
  { id: "3", label: "Submit Assignment", description: "CS301 - Due tomorrow", icon: "assignment", href: "/unihome/assignments", color: "#D96D5E" },
  { id: "4", label: "Browse Opportunities", description: "Internships & hackathons", icon: "opportunities", href: "/uniopportunities", color: "#5a8bbd" },
  { id: "5", label: "Join Study Group", description: "CS301 - Data Structures", icon: "community", href: "/unicommunity/groups", color: "#E8D6B8" },
  { id: "6", label: "Verify Certificate", description: "Blockchain verification", icon: "vault", href: "/univault/verify", color: "#d4a55e" },
];

const stats = [
  { id: "1", label: "UniCredits", value: "1,247", change: "+23 this week", changeType: "positive" as const, icon: "credits", color: "#E8D6B8" },
  { id: "2", label: "Attendance", value: "94%", change: "+2% vs last month", changeType: "positive" as const, icon: "attendance", color: "#6b9b6b" },
  { id: "3", label: "Assignments", value: "3 pending", change: "1 overdue", changeType: "negative" as const, icon: "assignment", color: "#c95a5a" },
  { id: "4", label: "Contributions", value: "12 approved", change: "2 pending review", changeType: "neutral" as const, icon: "contribute", color: "#5a8bbd" },
];

const upcomingEvents = [
  {
    id: "1",
    title: "CS301: Data Structures Lecture",
    startAt: "2024-01-16T09:00:00Z",
    endAt: "2024-01-16T10:30Z",
    location: "Room 301, Block A",
    type: "academic" as const,
  },
  {
    id: "2",
    title: "Tech Club Weekly Meetup",
    startAt: "2024-01-16T17:00:00Z",
    endAt: "2024-01-16T18:30Z",
    location: "Innovation Lab, Block C",
    type: "social" as const,
  },
  {
    id: "3",
    title: "Career Fair Prep Workshop",
    startAt: "2024-01-17T14:00:00Z",
    endAt: "2024-01-17T16:00Z",
    location: "Auditorium, Main Building",
    type: "career" as const,
  },
];

const typeStyles = {
  info: "bg-[--color-info]/15 text-[--color-info] border-[--color-info]/30",
  success: "bg-[--color-success]/15 text-[--color-success] border-[--color-success]/30",
  warning: "bg-[--color-warning]/15 text-[--color-warning] border-[--color-warning]/30",
  error: "bg-[--color-error]/15 text-[--color-error] border-[--color-error]/30",
};

// Fixed reference date for demo (Jan 16, 2024) to avoid hydration mismatches
const DEMO_REFERENCE_DATE = new Date("2024-01-16T12:00:00Z");

const typeIcons = {
  academic: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
  ),
  social: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  career: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  workshop: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  ),
  exam: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  ),
  holiday: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  ),
};

export function DashboardPreview() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8" aria-labelledby="dashboard-title">
      <div className="mx-auto max-w-7xl">
        <div className="text-center mb-12">
          <Badge variant="accent" size="lg" className="mb-4">
            <span className="font-pixel text-xs">DEMO</span> Student Dashboard Preview
          </Badge>
          <h2 id="dashboard-title" className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-4">
            Your Campus <span className="text-[--color-primary-accent]">Command Center</span>
          </h2>
          <p className="text-[--color-muted-text] text-lg max-w-2xl mx-auto leading-relaxed">
            A unified dashboard showing announcements, quick actions, stats, and upcoming events —
            personalized for every student. This is a visual prototype with demonstration data.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card variant="pixel" padding="md">
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-[4px] bg-[--color-primary-accent] flex items-center justify-center">
                      <span className="font-pixel text-[--color-primary-text] text-xl">
                        {demoUser.name.charAt(0)}
                      </span>
                    </div>
                    <div>
                      <p className="font-pixel text-[--color-warm-beige] text-lg">{demoUser.name}</p>
                      <p className="text-[--color-muted-text] text-sm">{demoUser.program} • Year {demoUser.year}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-pixel text-[--color-warm-beige] text-2xl tabular-nums">{demoUser.credits.toLocaleString()}</p>
                      <p className="text-[--color-muted-text] text-xs">UniCredits</p>
                    </div>
                    <Badge variant="accent" dot size="sm">
                      {demoUser.university}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="font-pixel text-[--color-warm-beige] text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.599 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    Announcements
                  </h3>
                  <div className="space-y-3" role="list">
                    {announcements.map((announcement) => (
                      <article
                        key={announcement.id}
                        className={cn(
                          "p-4 rounded-[4px] border bg-[--color-background]/60",
                          typeStyles[announcement.type]
                        )}
                        role="listitem"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium text-[--color-primary-text]">{announcement.title}</h4>
                              <Badge variant={announcement.type} size="sm">{announcement.priority}</Badge>
                            </div>
                            <p className="text-[--color-muted-text] text-sm mb-2">{announcement.content}</p>
                            <div className="flex items-center gap-3 text-xs text-[--color-muted-text]">
                              <span className="flex items-center gap-1">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                {formatRelativeTime(announcement.publishedAt, DEMO_REFERENCE_DATE)}
                              </span>
                              <span className="flex items-center gap-1">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                {announcement.author}
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-pixel text-[--color-warm-beige] text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    Quick Actions
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" role="list">
                    {quickActions.map((action) => (
                      <article
                        key={action.id}
                        className={cn(
                          "p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-all cursor-pointer group"
                        )}
                        role="listitem"
                      >
                        <div className="w-10 h-10 rounded-[4px] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform border" style={{ backgroundColor: `${action.color}20`, borderColor: action.color }}>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: action.color }} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                          </svg>
                        </div>
                        <h4 className="font-medium text-[--color-primary-text] text-sm mb-1">{action.label}</h4>
                        <p className="text-[--color-muted-text] text-xs">{action.description}</p>
                      </article>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-pixel text-[--color-warm-beige] text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-[--color-primary-accent]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Upcoming Events
                  </h3>
                  <div className="space-y-3" role="list">
                    {upcomingEvents.map((event) => (
                      <article
                        key={event.id}
                        className="flex items-start gap-4 p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] transition-all"
                        role="listitem"
                      >
                        <div className="w-12 h-12 rounded-[4px] flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `var(--color-${event.type})` }}>
                          {typeIcons[event.type]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-[--color-primary-text] text-sm mb-1">{event.title}</h4>
                          <p className="text-[--color-muted-text] text-xs mb-2">{event.location}</p>
                          <div className="flex items-center gap-3 text-xs text-[--color-muted-text]">
                            <span className="flex items-center gap-1">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {new Date(event.startAt).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                            </span>
                            <span className="flex items-center gap-1">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              {new Date(event.startAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })} - {new Date(event.endAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                            </span>
                            <Badge variant={event.type as "info" | "success" | "warning" | "error"} size="sm">{event.type}</Badge>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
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
                {stats.map((stat) => (
                  <div key={stat.id} className="p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/50">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-8 h-8 rounded-[4px] flex items-center justify-center border-2" style={{ backgroundColor: `${stat.color}30`, borderColor: stat.color }}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: stat.color }} aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <p className="text-[--color-muted-text] text-xs uppercase tracking-wider">{stat.label}</p>
                        <p className="font-pixel text-[--color-warm-beige] text-xl tabular-nums">{stat.value}</p>
                      </div>
                    </div>
                    {stat.change && (
                      <div className="ml-11 flex items-center gap-1">
                        <span className={cn(
                          "text-xs font-medium",
                          stat.changeType === "positive" && "text-[--color-success]",
                          stat.changeType === "negative" && "text-[--color-error]",
                          stat.changeType === "neutral" && "text-[--color-muted-text]"
                        )}>
                          {stat.change}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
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
                {quickActions.slice(0, 4).map((action) => (
                  <a
                    key={action.id}
                    href={action.href}
                    className="flex items-center gap-3 p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/60 hover:border-[--color-border-hover] hover:bg-[--color-card-background]/50 transition-all group"
                  >
                    <div className="w-8 h-8 rounded-[4px] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform border" style={{ backgroundColor: `${action.color}20`, borderColor: action.color }}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ stroke: action.color }} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[--color-primary-text] text-sm">{action.label}</p>
                      <p className="text-[--color-muted-text] text-xs truncate">{action.description}</p>
                    </div>
                    <svg className="w-4 h-4 text-[--color-muted-text] group-hover:text-[--color-primary-accent] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </a>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}