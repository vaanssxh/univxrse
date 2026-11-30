"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/Card";

type StudyResource = {
  id: string;
  title: string;
  description: string | null;
  file_type: string;
  subject_code: string | null;
  priority: string;
  status: string;
  audience: string;
  file_path: string;
  university_id: string | null;
  created_by: string | null;
  created_at: string;
  approved_at: string | null;
  updated_at: string;
};

type Announcement = {
  id: string;
  university_id: string;
  program_id: string | null;
  semester_id: string | null;
  section_id: string | null;
  title: string;
  content: string | null;
  priority: string;
  audience: string;
  status: string;
  source: string | null;
  created_by: string | null;
  created_at: string;
  published_at: string | null;
  archived_at: string | null;
  updated_at: string;
};

type Timetable = {
  id: string;
  name: string;
  academic_year: string;
  university_id: string;
  program_id: string;
  semester_id: string;
  created_at: string;
  updated_at: string;
};

type CalendarEvent = {
  id: string;
  university_id: string;
  program_id: string | null;
  semester_id: string | null;
  section_id: string | null;
  title: string;
  description: string | null;
  event_type: string;
  start_date: string;
  end_date: string | null;
  all_day: boolean;
  location: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type UserWithRole = {
  email?: string;
  role?: string;
  university_id?: string;
  id?: string;
};

const FILE_TYPES = [
  { value: "pdf", label: "PDF" },
  { value: "doc", label: "Document" },
  { value: "ppt", label: "Presentation" },
  { value: "image", label: "Image" },
  { value: "other", label: "Other" },
] as const;

const STATUSES = ["pending", "approved", "rejected", "archived"] as const;

const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

const ANNOUNCEMENT_STATUSES = ["draft", "published", "archived", "withdrawn"] as const;

const ANNOUNCEMENT_AUDIENCES = ["all", "students", "faculty", "staff", "university_admin"] as const;

const EVENT_TYPES = ["academic", "exam", "holiday", "event", "deadline", "other"] as const;

const CALENDAR_STATUSES = ["draft", "published", "cancelled"] as const;

export default function UniAdminPage() {
  const [user, setUser] = useState<UserWithRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<StudyResource[] | null>(null);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [supabase] = useState(() => createClient());

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingResource, setEditingResource] = useState<StudyResource | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  // Delete confirmation state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingResourceId, setDeletingResourceId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Admin panels data state
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(null);
  const [timetables, setTimetables] = useState<Timetable[] | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[] | null>(null);

  // Success/error toasts
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const dismissToast = useCallback(() => setToast(null), []);

  // Session validation + role fetch
  useEffect(() => {
    const validateSession = async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        setUser(null);
        setLoading(false);
        return;
      }
      setUser({ id: user.id, email: user.email });
      setLoading(false);
    };
    validateSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ? { id: session.user.id, email: session.user.email } : null);
      }
    );

    return () => subscription.unsubscribe();
  }, [supabase]);

  // Fetch user role from user_roles
  useEffect(() => {
    if (!user || loading) return;

    ;(async () => {
      const userId = user.id ?? "";
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("role, university_id")
        .eq("user_id", userId)
        .limit(50);

      if (error) {
        console.error("Failed to fetch user roles:", error);
        return;
      }

      // Users may hold multiple roles (e.g. super_admin + university_admin).
      // Prefer super_admin for the UI, otherwise fall back to the first row.
      const rows = (roles ?? []) as { role: string; university_id: string | null }[];
      const superRow = rows.find((r) => r.role === "super_admin");
      const uniAdminRow = rows.find((r) => r.role === "university_admin");
      const chosen = superRow ?? uniAdminRow ?? rows[0];
      setUser({ ...user, role: chosen?.role, university_id: chosen?.university_id ?? undefined });
    })();
  }, [user, loading, supabase]);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!loading && !user) {
      redirect("/?next=/uniadmin");
    }
  }, [user, loading]);

  // Fetch resources after session + role validated
  useEffect(() => {
    if (!user || loading) return;

    const fetchResources = async () => {
      setResourcesLoading(true);
      try {
        let query = supabase
          .from("study_resources")
          .select("*")
          .order("created_at", { ascending: false });

        // University admins see only their university's resources
        const role = user.role;
        const universityId = user.university_id;
        if (role === "university_admin" && universityId) {
          query = query.eq("university_id", universityId);
        }
        // super_admin sees all (no filter)

        const { data, error } = await query;

        if (error) throw error;
        setResources(data || []);
      } catch (err) {
        console.error("Failed to fetch study resources:", err);
        setResources([]);
      } finally {
        setResourcesLoading(false);
      }
    };

    fetchResources();
  }, [user, loading, supabase]);

  const isAdmin = user?.role === "super_admin" || user?.role === "university_admin";
  const isSuperAdmin = user?.role === "super_admin";
  const isUniversityAdmin = user?.role === "university_admin";
  const universityId = user?.university_id;

  // Fetch announcements (super_admin + university admins scoped to their university)
  useEffect(() => {
    if (!user || loading) return;

    const fetchAnnouncements = async () => {
      try {
        let query = "/api/announcements";
        if (isUniversityAdmin && universityId) {
          // University admins only see their university's announcements
          query += `?university_id=${universityId}`;
        }
        const response = await fetch(query, { method: "GET" });
        const data = await response.json();
        setAnnouncements(data || []);
      } catch (err) {
        console.error("Failed to fetch announcements:", err);
        setAnnouncements([]);
      }
    };

    fetchAnnouncements();
  }, [user, loading, isSuperAdmin, universityId]);

  // Fetch timetables (super_admin + university admins scoped to their university)
  useEffect(() => {
    if (!user || loading) return;

    const fetchTimetables = async () => {
      try {
        let query = "/api/timetables";
        if (isUniversityAdmin && universityId) {
          query += `?university_id=${universityId}`;
        }
        const response = await fetch(query, { method: "GET" });
        const data = await response.json();
        setTimetables(data || []);
      } catch (err) {
        console.error("Failed to fetch timetables:", err);
        setTimetables([]);
      }
    };

    fetchTimetables();
  }, [user, loading, isSuperAdmin, universityId]);

  // Fetch calendar events (super_admin + university admins scoped to their university)
  useEffect(() => {
    if (!user || loading) return;

    const fetchCalendarEvents = async () => {
      try {
        let query = "/api/calendar-events";
        if (isUniversityAdmin && universityId) {
          query += `?university_id=${universityId}`;
        }
        const response = await fetch(query, { method: "GET" });
        const data = await response.json();
        setCalendarEvents(data || []);
      } catch (err) {
        console.error("Failed to fetch calendar events:", err);
        setCalendarEvents([]);
      }
    };

    fetchCalendarEvents();
  }, [user, loading, isSuperAdmin, universityId]);

  const handleUploadSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setUploading(true);
    setUploadError(null);

    const formData = new FormData(e.currentTarget);

    try {
      const response = await fetch("/api/study-resources/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Upload failed");
      }

      setShowUploadModal(false);
      setToast({ message: "Resource uploaded successfully", type: "success" });
      // Refresh resources
      if (user) {
        void (async () => {
          let query = supabase
            .from("study_resources")
            .select("*")
            .order("created_at", { ascending: false });
          if (isUniversityAdmin && universityId) {
            query = query.eq("university_id", universityId);
          }
          const { data } = await query;
          setResources(data || []);
        })();
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateStatus = async (resourceId: string, newStatus: string) => {
    setUpdating(true);
    setUpdateError(null);

    try {
      const response = await fetch("/api/study-resources/upload", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: resourceId, status: newStatus }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Update failed");
      }

      setShowEditModal(false);
      setEditingResource(null);
      setToast({ message: "Resource updated successfully", type: "success" });

      // Refresh resources
      if (user) {
        void (async () => {
          let query = supabase
            .from("study_resources")
            .select("*")
            .order("created_at", { ascending: false });
          if (isUniversityAdmin && universityId) {
            query = query.eq("university_id", universityId);
          }
          const { data } = await query;
          setResources(data || []);
        })();
      }
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingResourceId) return;
    setDeleting(true);

    try {
      const response = await fetch("/api/study-resources/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingResourceId }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Delete failed");
      }

      setShowDeleteConfirm(false);
      setDeletingResourceId(null);
      setToast({ message: "Resource deleted successfully", type: "success" });

      if (user) {
        void (async () => {
          let query = supabase
            .from("study_resources")
            .select("*")
            .order("created_at", { ascending: false });
          if (isUniversityAdmin && universityId) {
            query = query.eq("university_id", universityId);
          }
          const { data } = await query;
          setResources(data || []);
        })();
      }
    } catch (err) {
      console.error("Delete error:", err);
    } finally {
      setDeleting(false);
    }
  };

  const getCategoryLabel = (fileType: string) => {
    return FILE_TYPES.find(c => c.value === fileType)?.label || fileType;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved": return "text-[--color-success] bg-[--color-success]/20 border-[--color-success]/40";
      case "pending": return "text-[--color-warning] bg-[--color-warning]/20 border-[--color-warning]/40";
      case "rejected": return "text-[--color-error] bg-[--color-error]/20 border-[--color-error]/40";
      case "archived": return "text-[--color-muted-text] bg-[--color-muted-text]/20 border-[--color-muted-text]/40";
      default: return "text-[--color-muted-text]";
    }
  };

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

  if (!isAdmin) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto">
          <div className="pixel-border p-8 sm:p-12 rounded-[4px] border border-[--color-border] bg-[--color-card-background] text-center">
            <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">UniAdmin</h1>
            <p className="text-[--color-muted-text] text-lg mb-6">
              Administrative tools for faculty and staff — attendance, grading, and analytics.
            </p>
            <div className="pixel-border p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] inline-block">
              <p className="text-[--color-muted-text] text-sm mb-3">
                You have no administrative privileges. Contact your super admin for access.
              </p>
              <Button variant="ghost" onClick={() => { window.location.href = "/?next=/uniadmin"; }}>
                Back to Home
              </Button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8 gap-4">
          <div>
            <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-2">
              UniAdmin
            </h1>
            <p className="text-[--color-muted-text] text-sm">
              {isSuperAdmin ? "System-wide administrative management" : `University-scoped management (${universityId})`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge role={user.role ?? "student"} universityId={universityId ?? ""} />
            <Button
              onClick={() => setShowUploadModal(true)}
              className="hidden sm:inline-flex"
            >
              Upload Resource
            </Button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className={`fixed top-4 right-4 px-4 py-3 rounded-[4px] border border-[--color-border] shadow-[--shadow-pixel] z-50 ${
            toast.type === "success"
              ? "bg-[--color-success]/20 text-[--color-success] border-[--color-success]/40"
              : "bg-[--color-error]/20 text-[--color-error] border-[--color-error]/40"
          }`}>
            <span className="font-pixel text-sm">{toast.message}</span>
            <button
              onClick={dismissToast}
              className="ml-3 text-[--color-muted-text] hover:text-[--color-warm-beige]"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        )}

        {/* Resource table */}
        <Card variant="pixel" padding="none">
          <CardHeader>
            <CardTitle className="text-xl">Study Resources</CardTitle>
            <CardDescription>
              {isSuperAdmin
                ? "Manage study resources across all universities."
                : "Manage study resources for your university."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[--color-border]">
                    <th className="px-4 py-3 font-pixel text-[--color-warm-beige] text-sm">Title</th>
                    <th className="px-4 py-3 font-pixel text-[--color-warm-beige] text-sm">Category</th>
                    <th className="px-4 py-3 font-pixel text-[--color-warm-beige] text-sm">Status</th>
                    <th className="px-4 py-3 font-pixel text-[--color-warm-beige] text-sm">Priority</th>
                    <th className="px-4 py-3 font-pixel text-[--color-warm-beige] text-sm">University</th>
                    <th className="px-4 py-3 font-pixel text-[--color-warm-beige] text-sm">Created</th>
                    <th className="px-4 py-3 font-pixel text-[--color-warm-beige] text-sm text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {resourcesLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[--color-muted-text]">
                        Loading resources...
                      </td>
                    </tr>
                  ) : resources?.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[--color-muted-text]">
                        No study resources found.
                      </td>
                    </tr>
                  ) : (
                    (resources ?? []).map((res) => (
                      <tr
                        key={res.id}
                        className="border-b border-[--color-border]/50 hover:bg-[--color-background]/30 transition-colors"
                      >
                        <td className="px-4 py-3 text-[--color-primary-text] font-mono text-sm">
                          {res.title}
                        </td>
                        <td className="px-4 py-3 text-[--color-muted-text] text-sm">
                          <span className="px-2 py-1 text-xs font-pixel bg-[--color-background] border border-[--color-border] rounded-[4px]">
                            {getCategoryLabel(res.file_type)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span className={`px-2 py-1 text-xs font-pixel border rounded-[4px] ${getStatusColor(res.status)}`}>
                            {res.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[--color-muted-text] text-sm">
                          {res.priority}
                        </td>
                        <td className="px-4 py-3 text-[--color-muted-text] text-sm">
                          {isSuperAdmin ? (res.university_id ?? "System-wide") : "Current University"}
                        </td>
                        <td className="px-4 py-3 text-[--color-muted-text] text-sm font-mono">
                          {new Date(res.created_at).toLocaleDateString("en-IN", {
                            year: "numeric", month: "short", day: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => {
                                setEditingResource(res);
                                setShowEditModal(true);
                              }}
                              className="px-2 py-1 text-[--color-primary-accent] hover:opacity-80 font-pixel text-xs"
                              title="Edit status"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                setDeletingResourceId(res.id);
                                setShowDeleteConfirm(true);
                              }}
                              className="px-2 py-1 text-[--color-error] hover:opacity-80 font-pixel text-xs"
                              title="Delete"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
          <CardFooter className="flex items-center justify-between">
            <span className="text-[--color-muted-text] text-xs">
              {resources?.length ?? 0} resource{resources?.length !== 1 ? "s" : ""}
            </span>
            <Button variant="outline" size="sm" onClick={() => setShowUploadModal(true)} disabled={!isAdmin}>
              Upload Resource
            </Button>
          </CardFooter>
        </Card>

        {/* Announcements Panel */}
        {isSuperAdmin && (
          <div key="admin-announcements" className="mt-6 p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] space-y-4">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Announcements</h2>
            <div className="pixel-border p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/20">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-3">Create System-Wide Announcement</h3>
              <form className="space-y-3" onSubmit={async (e) => {
                e.preventDefault();
                const title = e.target.querySelector('input[name="announce-title"]') as HTMLInputElement;
                const content = e.target.querySelector('textarea[name="announce-content"]') as HTMLTextAreaElement;
                const priority = e.target.querySelector('select[name="announce-priority"]') as HTMLSelectElement;
                const audience = e.target.querySelector('select[name="announce-audience"]') as HTMLSelectElement;

                const response = await fetch("/api/announcements", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    title: title?.value,
                    content: content?.value,
                    priority: priority?.value,
                    audience: audience?.value,
                  }),
                });

                const data = await response.json();
                if (response.ok) {
                  setToast({ message: data.message || "Announcement created", type: "success" });
                } else {
                  setToast({ message: data.error || "Failed to create announcement", type: "error" });
                }
              }}>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Title *</label>
                    <input name="announce-title" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Priority</label>
                    <select name="announce-priority">
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Content</label>
                  <textarea name="announce-content" rows={3} className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm"></textarea>
                </div>
                <div>
                  <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Audience</label>
                  <select name="announce-audience">
                    {ANNOUNCEMENT_AUDIENCES.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => {}}>Cancel</Button>
                  <Button type="submit" loading>Create Announcement</Button>
                </div>
              </form>
            </div>

            {/* Announcements feed */}
            <div className="mt-4">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-2">System Announcements</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[--color-border]/50">
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Title</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Priority</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Status</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {announcements?.map((a: Announcement) => (
                      <tr key={a.id} className="border-b border-[--color-border]/50 hover:bg-[--color-background]/30">
                        <td className="px-3 py-2 text-[--color-primary-text] text-sm">{a.title}</td>
                        <td className="px-3 py-2 text-[--color-primary-accent] text-xs font-pixel">{a.priority}</td>
                        <td className="px-3 py-2 text-[--color-warm-beige] text-xs">{a.status}</td>
                        <td className="px-3 py-2 text-right">
                          <Button variant="ghost" size="sm" className="text-[--color-primary-accent] text-xs font-pixel">Edit</Button>
                          <Button variant="ghost" size="sm" className="text-[--color-error] text-xs font-pixel">Delete</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {announcements?.length === 0 && (
                <p className="text-[--color-muted-text] text-xs text-center py-2">No announcements</p>
              )}
            </div>
          </div>
        )}

        {/* Timetables Panel */}
        {isSuperAdmin && (
          <div key="admin-timetables" className="mt-6 p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] space-y-4">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Timetables</h2>
            <div className="pixel-border p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/20">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-3">Publish Timetable</h3>
              <form className="space-y-3" onSubmit={async (e) => {
                e.preventDefault();
                const name = e.target.querySelector('input[name="timetable-name"]') as HTMLInputElement;
                const academicYear = e.target.querySelector('input[name="timetable-year"]') as HTMLInputElement;
                const programId = e.target.querySelector('input[name="timetable-program"]') as HTMLInputElement;
                const semesterId = e.target.querySelector('input[name="timetable-semester"]') as HTMLInputElement;

                const response = await fetch("/api/timetables", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: name?.value,
                    academic_year: academicYear?.value,
                    program_id: programId?.value,
                    semester_id: semesterId?.value,
                  }),
                });

                const data = await response.json();
                if (response.ok) {
                  setToast({ message: data.message || "Timetable published", type: "success" });
                } else {
                  setToast({ message: data.error || "Failed to publish timetable", type: "error" });
                }
              }}>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Name *</label>
                    <input name="timetable-name" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Academic Year</label>
                    <input name="timetable-year" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Program ID</label>
                    <input name="timetable-program" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Semester ID</label>
                    <input name="timetable-semester" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => {}}>Cancel</Button>
                  <Button type="submit" loading>Publish Timetable</Button>
                </div>
              </form>
            </div>

            {/* Timetables feed */}
            <div className="mt-4">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-2">Published Timetables</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[--color-border]/50">
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Name</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Academic Year</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timetables?.map((t: Timetable) => (
                      <tr key={t.id} className="border-b border-[--color-border]/50 hover:bg-[--color-background]/30">
                        <td className="px-3 py-2 text-[--color-primary-text] text-sm">{t.name}</td>
                        <td className="px-3 py-2 text-[--color-warm-beige] text-xs">{t.academic_year}</td>
                        <td className="px-3 py-2 text-right">
                          <Button variant="ghost" size="sm" className="text-[--color-primary-accent] text-xs font-pixel">View</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {timetables?.length === 0 && (
                <p className="text-[--color-muted-text] text-xs text-center py-2">No timetables</p>
              )}
            </div>
          </div>
        )}

        {/* Calendar Events Panel */}
        {isSuperAdmin && (
          <div key="admin-calendar-events" className="mt-6 p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] space-y-4">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Calendar Events</h2>
            <div className="pixel-border p-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/20">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-3">Create Calendar Event</h3>
              <form className="space-y-3" onSubmit={async (e) => {
                e.preventDefault();
                const title = e.target.querySelector('input[name="calendar-title"]') as HTMLInputElement;
                const description = e.target.querySelector('textarea[name="calendar-desc"]') as HTMLTextAreaElement;
                const eventType = e.target.querySelector('select[name="calendar-event-type"]') as HTMLSelectElement;
                const startDate = e.target.querySelector('input[name="calendar-start"]') as HTMLInputElement;
                const endDate = e.target.querySelector('input[name="calendar-end"]') as HTMLInputElement;

                const response = await fetch("/api/calendar-events", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    title: title?.value,
                    description: description?.value,
                    event_type: eventType?.value,
                    start_date: startDate?.value,
                    end_date: endDate?.value,
                  }),
                });

                const data = await response.json();
                if (response.ok) {
                  setToast({ message: data.message || "Calendar event created", type: "success" });
                } else {
                  setToast({ message: data.error || "Failed to create calendar event", type: "error" });
                }
              }}>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Title *</label>
                    <input name="calendar-title" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Event Type</label>
                    <select name="calendar-event-type">
                      {EVENT_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Description</label>
                  <textarea name="calendar-desc" rows={3} className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm"></textarea>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">Start Date</label>
                    <input name="calendar-start" type="datetime-local" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-sm mb-1">End Date</label>
                    <input name="calendar-end" type="datetime-local" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => {}}>Cancel</Button>
                  <Button type="submit" loading>Create Event</Button>
                </div>
              </form>
            </div>

            {/* Calendar events feed */}
            <div className="mt-4">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-2">Published Events</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[--color-border]/50">
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Title</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Type</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Status</th>
                      <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calendarEvents?.map((e: CalendarEvent) => (
                      <tr key={e.id} className="border-b border-[--color-border]/50 hover:bg-[--color-background]/30">
                        <td className="px-3 py-2 text-[--color-primary-text] text-sm">{e.title}</td>
                        <td className="px-3 py-2 text-[--color-primary-accent] text-xs font-pixel">{e.event_type}</td>
                        <td className="px-3 py-2 text-[--color-warm-beige] text-xs">{e.status}</td>
                        <td className="px-3 py-2 text-right">
                          <Button variant="ghost" size="sm" className="text-[--color-primary-accent] text-xs font-pixel">View</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {calendarEvents?.length === 0 && (
                <p className="text-[--color-muted-text] text-xs text-center py-2">No events</p>
              )}
            </div>
          </div>
        )}

        {/* Upload Modal */}
        <div
          className={`fixed inset-0 z-[60] ${
            showUploadModal ? "flex" : "hidden"
          }`}
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowUploadModal(false)}
          />
          <Card variant="pixel" className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-0 sm:max-w-lg sm:p-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Upload Study Resource</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pb-6">
              <form onSubmit={handleUploadSubmit}>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="title" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                      Title *
                    </label>
                    <input
                      id="title"
                      name="title"
                      type="text"
                      required
                      className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="description" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                      Description
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      rows={3}
                      className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="category" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                      Category *
                    </label>
                    <select
                      id="category"
                      name="category"
                      required
                      className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                    >
                      {FILE_TYPES.map((cat) => (
                        <option key={cat.value} value={cat.value}>{cat.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="subject_code" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                        Subject Code
                      </label>
                      <input
                        id="subject_code"
                        name="subject_code"
                        type="text"
                        className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="priority" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                        Priority
                      </label>
                      <select
                        id="priority"
                        name="priority"
                        className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="audience" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                      Audience
                    </label>
                    <select
                      id="audience"
                      name="audience"
                      className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                    >
                      <option value="all">All Users</option>
                      <option value="students">Students</option>
                      <option value="faculty">Faculty</option>
                      <option value="staff">Staff</option>
                      <option value="university_admin">University Admins</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="file" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                      PDF File *
                    </label>
                    <input
                      id="file"
                      name="file"
                      type="file"
                      accept="application/pdf"
                      required
                      className="block w-full text-[--color-warm-beige] text-sm file:mr-4 file:py-2 file:px-4 file:rounded-[4px] file:border-0 file:text-[--color-primary-text] file:bg-[--color-primary-accent] hover:file:bg-[--color-secondary-accent]"
                    />
                  </div>
                  {uploadError && (
                    <div className="px-4 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-pixel">
                      {uploadError}
                    </div>
                  )}
                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowUploadModal(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={uploading} disabled={uploading}>
                      {uploading ? "Uploading…" : "Upload Resource"}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Edit Modal */}
        <div
          className={`fixed inset-0 z-[60] ${
            showEditModal ? "flex" : "hidden"
          }`}
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowEditModal(false)}
          />
          {editingResource && (
            <Card variant="pixel" className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-0 sm:max-w-lg sm:p-0">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Update Resource Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pb-6">
                <div>
                  <p className="font-pixel text-[--color-warm-beige] text-sm mb-2">
                    {editingResource.title}
                  </p>
                  <span className={`px-2 py-1 text-xs font-pixel border rounded-[4px] ${getStatusColor(editingResource.status)}`}>
                    Current: {editingResource.status}
                  </span>
                </div>
                <div className="space-y-3">
                  {STATUSES.map((status) => (
                    <button
                      key={status}
                      onClick={() => {
                        handleUpdateStatus(editingResource.id, status);
                      }}
                      disabled={updating}
                      className={`w-full px-4 py-2 text-left font-pixel text-sm border rounded-[4px] transition-all ${
                        editingResource.status === status
                          ? "bg-[--color-primary-accent] text-[--color-background] border-[--color-primary-accent]"
                          : "bg-[--color-background] text-[--color-warm-beige] border-[--color-border] hover:bg-[--color-card-background] hover:border-[--color-border-hover]"
                      }`}
                    >
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </button>
                  ))}
                </div>
                {updateError && (
                  <div className="px-4 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-pixel">
                    {updateError}
                  </div>
                )}
                <div className="flex justify-end pt-4">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowEditModal(false)}>
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Delete Confirmation Modal */}
        <div
          className={`fixed inset-0 z-[60] ${
            showDeleteConfirm ? "flex" : "hidden"
          }`}
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowDeleteConfirm(false)}
          />
          <Card variant="pixel" className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-0 sm:max-w-lg sm:p-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Delete Resource</CardTitle>
            </CardHeader>
            <CardContent className="pb-6">
              <p className="text-[--color-muted-text] text-sm mb-4">
                Are you sure you want to delete this resource? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowDeleteConfirm(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="text-[--color-error] border-[--color-error]/40 hover:bg-[--color-error]/20"
                >
                  {deleting ? "Deleting…" : "Delete"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Admin role info */}
        <div className="mt-6 px-4 py-3 rounded-[4px] border border-[--color-border] bg-[--color-background]/30 text-xs text-[--color-muted-text] font-mono">
          Role: {user.role} {universityId ? `• University: ${universityId}` : ""}
        </div>
      </div>
    </main>
  );
}

function Badge({ role, universityId }: { role: string; universityId: string }) {
  const isSuperAdmin = role === "super_admin";
  const isUniversityAdmin = role === "university_admin";

  return (
    <span className={`px-3 py-1 rounded-[4px] font-pixel text-xs border ${
      isSuperAdmin
        ? "bg-[--color-error]/20 text-[--color-error] border-[--color-error]/40"
        : isUniversityAdmin
          ? "bg-[--color-info]/20 text-[--color-info] border-[--color-info]/40"
          : "bg-[--color-muted-text]/20 text-[--color-muted-text] border-[--color-muted-text]/40"
    }`}>
      {isSuperAdmin ? "SUPER ADMIN" : isUniversityAdmin ? "UNIVERSITY ADMIN" : "STUDENT"}
      {universityId && ` • ${universityId.slice(0, 8)}…`}
    </span>
  );
}