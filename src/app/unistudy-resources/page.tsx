"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type StudyResource = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  subject_code: string | null;
  priority: string;
  status: string;
  audience: string;
  file_path: string;
  created_at: string;
  approved_at: string | null;
};

type UserWithRole = {
  email?: string;
  role?: string;
  university_id?: string;
  id?: string;
};

const CATEGORIES = [
  { value: "study_material", label: "Study Material" },
  { value: "exam_timetable", label: "Exam Timetable" },
  { value: "seating_arrangement", label: "Seating Arrangement" },
  { value: "question_paper", label: "Question Paper" },
  { value: "academic_notice", label: "Academic Notice" },
  { value: "other", label: "Other" },
] as const;

const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export default function UniStudyResourcesPage() {
  const [user, setUser] = useState<UserWithRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<StudyResource[] | null>(null);
  const [supabase] = useState(() => createClient());
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");
  const [showContact, setShowContact] = useState(false);
  // Tracks the user id whose role we've already loaded, so the role effect
  // does not re-query on every `user` reference change and refetches after a
  // sign-out / sign-in cycle.
  const roleFetchedFor = useRef<string | null>(null);

  useEffect(() => {
    const validateSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };
    validateSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "SIGNED_OUT") {
          // Clear the loaded user (and any attached role) and stop issuing
          // authenticated queries for the signed-out state.
          roleFetchedFor.current = null;
          setUser(null);
          return;
        }
        setUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/?next=/unistudy-resources");
    }
  }, [user, loading, supabase, router]);

  // Load the user's role once the session is validated. Re-runs only when the
  // authenticated user (by id) changes; the stale guard discards in-flight
  // responses after sign-out or unmount.
  useEffect(() => {
    if (!user?.id || loading) {
      roleFetchedFor.current = null;
      return;
    }
    if (roleFetchedFor.current === user.id) return; // already loaded

    let stale = false;

    const fetchRoles = async () => {
      // Re-validate the session before issuing an authenticated query. A user
      // who signed out in the meantime is an expected state, not an error, so
      // skip the query and log nothing.
      const { data: { user: current } } = await supabase.auth.getUser();
      if (stale || !current || current.id !== user.id) return;

      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("role, university_id")
        .eq("user_id", current.id)
        .limit(50);

      if (stale || !current) return;

      // The session was valid a moment ago, so this is a genuine database or
      // network failure worth logging.
      if (error) {
        console.error("Failed to fetch user roles:", error);
        return;
      }

      // Users may hold multiple roles (e.g. super_admin + university_admin);
      // prefer the most privileged.
      const rows = (roles ?? []) as { role: string; university_id: string | null }[];
      const chosen =
        rows.find((r) => r.role === "super_admin") ??
        rows.find((r) => r.role === "university_admin") ??
        rows[0];
      roleFetchedFor.current = current.id;
      setUser({
        ...current,
        role: chosen?.role,
        university_id: chosen?.university_id ?? undefined,
      });
    };

    fetchRoles();

    return () => {
      stale = true;
    };
  }, [user, loading, supabase]);

  // Fetch resources after session is validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchResources = async () => {
      try {
        let query = supabase
          .from("study_resources")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50);

        // Students only see approved/published resources
        const role = user.role;
        if (role !== "super_admin" && role !== "university_admin") {
          query = query.eq("status", "approved");
        }

        const { data, error } = await query;

        if (error) throw error;
        setResources(data || []);
      } catch (err) {
        console.error("Failed to fetch study resources:", err);
        setResources([]);
      }
    };

    fetchResources();
  }, [user, loading, supabase]);

  // Handle file download with signed URL via API route
  const handleDownload = async (resourceId: string) => {
    try {
      const response = await fetch("/api/study-resources/download", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ resourceId }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error || "Failed to get download URL");
      }

      const data = await response.json();

      // Open signed URL in new tab for download
      if (data.signedUrl) {
        window.open(data.signedUrl, "_blank");
      }
    } catch (err) {
      console.error("Failed to get download URL:", err);
      alert("Failed to download file. Please try again.");
    }
  };

  // Filter resources based on search and filters
  const filteredResources = resources?.filter((res) => {
    const matchesSearch = !searchQuery ||
      res.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (res.description && res.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (res.subject_code && res.subject_code.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = selectedCategory === "all" || res.category === selectedCategory;
    const matchesPriority = selectedPriority === "all" || res.priority === selectedPriority;

    return matchesSearch && matchesCategory && matchesPriority;
  });

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-[--color-primary-accent] border-t-transparent" aria-label="Loading" />
      </main>
    );
  }

  if (!user) {
    return null;
  }

  const role = user.role;
  const universityId = user.university_id;

  // Role-based admin panels
  const adminPanels = [];

  if (role === "super_admin") {
    adminPanels.push(
      <div key="super-admin" className="space-y-4 mb-6">
        <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Super Admin Panel</h2>
        <div className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
          <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">System-wide Management</h3>
          <ul className="space-y-2 text-[--color-muted-text]">
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Create study resources system-wide
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> View all university data
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> System settings and configuration
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (role === "university_admin" && universityId) {
    adminPanels.push(
      <div key="university-admin" className="space-y-4 mb-6">
        <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">University Admin Panel</h2>
        <div className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
          <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">University-Specific Management</h3>
          <ul className="space-y-2 text-[--color-muted-text]">
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Create resources for your university
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> Manage study resources
            </li>
            <li className="font-pixel">
              <span className="text-[--color-primary-accent]">•</span> View and manage timetables
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (role !== "super_admin" && role !== "university_admin") {
    adminPanels.push(
      <p key="no-access" className="text-[--color-muted-text] text-sm mt-4">
        You have no administrative privileges. Contact your super admin for access.
      </p>
    );
  }

  const getCategoryLabel = (category: string) => {
    return CATEGORIES.find(c => c.value === category)?.label || category;
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent": return "bg-[--color-error]";
      case "high": return "bg-[--color-warning]";
      case "normal": return "bg-[--color-primary-accent]";
      case "low": return "bg-[--color-muted-text]";
      default: return "bg-[--color-primary-accent]";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved": return "text-[--color-success]";
      case "pending": return "text-[--color-warning]";
      case "rejected": return "text-[--color-error]";
      case "archived": return "text-[--color-muted-text]";
      default: return "text-[--color-muted-text]";
    }
  };

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
          <div>
            <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl leading-tight">
              UniStudy Resources
            </h1>
            <p className="text-[--color-muted-text] text-sm mt-2">
              Download approved study material, timetables, and notices.
            </p>
          </div>
          <button
            onClick={() => setShowContact(!showContact)}
            aria-expanded={showContact}
            className="px-4 py-2 font-pixel text-sm bg-[--color-primary-accent] text-[--color-background] rounded-[4px] hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]"
          >
            {showContact ? "Hide Contact" : "Contact Us"}
          </button>
        </div>

        {/* Role-based dashboard */}
        {adminPanels.length > 0 && (
          <div className="space-y-4 mb-6">
            {adminPanels}
          </div>
        )}

        {/* Contact Us Section */}
        {showContact && (
          <div key="contact" className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] mb-6">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Contact Us — Document Suggestions</h2>
            <p className="text-[--color-muted-text] text-sm mb-4">
              Missing a study resource? Suggest a document for the library. Our team will review and add it if appropriate.
            </p>
            <div className="space-y-3">
              <p className="text-[--color-muted-text] text-sm">
                <strong>Email:</strong> <a href="mailto:library@jguniversity.edu.in" className="text-[--color-primary-accent] hover:underline">library@jguniversity.edu.in</a>
              </p>
              <p className="text-[--color-muted-text] text-sm">
                <strong>Subject line:</strong> &quot;Document Suggestion: [Category] — [Title]&quot;
              </p>
              <p className="text-[--color-muted-text] text-sm">
                <strong>Include:</strong> Document title, category, subject code (if applicable), and why it would be helpful.
              </p>
              <p className="text-[--color-muted-text] text-sm">
                <strong>Categories accepted:</strong> Study Material, Exam Timetable, Seating Arrangement, Question Paper, Academic Notice, Other
              </p>
            </div>
          </div>
        )}

        {/* Filters and Search */}
        <div className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] mb-6">
          <div className="space-y-4">
            {/* Search */}
            <div>
              <label htmlFor="search" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                Search Resources
              </label>
              <input
                id="search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, description, or subject code..."
                className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] placeholder-[--color-muted-text] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
              />
            </div>

            {/* Category & Priority Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label htmlFor="category" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                  Category
                </label>
                <select
                  id="category"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                >
                  <option value="all">All Categories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex-1">
                <label htmlFor="priority" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                  Priority
                </label>
                <select
                  id="priority"
                  value={selectedPriority}
                  onChange={(e) => setSelectedPriority(e.target.value)}
                  className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                >
                  <option value="all">All Priorities</option>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Resources feed */}
        <div className="space-y-4">
          {filteredResources?.map((res) => (
            <div
              key={res.id}
              className="pixel-border p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background]"
            >
              <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                {/* Category badge */}
                <span className="px-2 py-1 text-xs font-pixel bg-[--color-primary-accent]/20 text-[--color-primary-accent] rounded-[4px] w-fit">
                  {getCategoryLabel(res.category)}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-2">
                    <h2 className="font-pixel text-[--color-warm-beige] text-lg sm:text-xl">
                      {res.title}
                    </h2>
                    <div className="flex items-center gap-2">
                      {/* Priority badge */}
                      <span className={`px-2 py-0.5 text-xs font-pixel rounded ${getPriorityColor(res.priority)} text-[--color-background]`}>
                        {res.priority}
                      </span>
                      {/* Status badge */}
                      <span className={`px-2 py-0.5 text-xs font-pixel rounded bg-[--color-background]/50 ${getStatusColor(res.status)}`}>
                        {res.status}
                      </span>
                    </div>
                  </div>

                  {res.description && (
                    <p className="text-[--color-muted-text] text-sm line-clamp-3 mb-2">
                      {res.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    {res.subject_code && (
                      <span className="text-[--color-muted-text]">
                        Subject: <span className="font-mono">{res.subject_code}</span>
                      </span>
                    )}
                    <span className="text-[--color-muted-text]">
                      {new Date(res.created_at).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    {res.audience !== "all" && (
                      <span className="text-[--color-primary-accent] font-pixel">
                        {res.audience}
                      </span>
                    )}
                    {res.approved_at && (
                      <span className="text-[--color-success] font-pixel">
                        Approved: {new Date(res.approved_at).toLocaleDateString("en-IN", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                  </div>

                  {/* Download button */}
                  <div className="mt-3">
                    <button
                      onClick={() => handleDownload(res.id)}
                      className="px-4 py-2.5 font-pixel text-sm bg-[--color-primary-accent] text-[--color-background] rounded-[4px] hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-card-background] inline-flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Download PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Empty state when no resources */}
          {(!filteredResources || filteredResources.length === 0) && (
            <div className="pixel-border p-8 border border-[--color-border] bg-[--color-card-background]">
              <svg className="w-16 h-16 text-[--color-muted-text] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-[--color-muted-text] text-sm">
                {searchQuery || selectedCategory !== "all" || selectedPriority !== "all"
                  ? "No resources match your filters. Try adjusting your search."
                  : "No study resources at this time."}
              </p>
              {(searchQuery || selectedCategory !== "all" || selectedPriority !== "all") && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("all");
                    setSelectedPriority("all");
                  }}
                  className="mt-3 px-4 py-2 font-pixel text-sm bg-[--color-primary-accent] text-[--color-background] rounded-[4px] hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-card-background]"
                >
                  Clear Filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}