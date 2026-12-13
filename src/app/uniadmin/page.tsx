"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/Card";

type StudyResource = {
  id: string;
  university_id: string;
  program_id: string | null;
  semester_id: string | null;
  section_id: string | null;
  title: string;
  description: string | null;
  category: string;
  academic_year: string | null;
  exam_session: string | null;
  source: string | null;
  priority: string;
  status: string;
  audience: string;
  file_path: string;
  storage_path: string | null;
  uploader_id: string | null;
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
  university_id: string;
  program_id: string | null;
  semester_id: string | null;
  title: string;
  description: string | null;
  category: string;
  academic_year: string | null;
  exam_session: string | null;
  source: string | null;
  file_path: string;
  storage_path: string | null;
  status: string;
  created_by: string | null;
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
  id: string;
  email?: string;
};

// Mirrors RESOURCE_CATEGORIES in src/app/api/study-resources/upload/route.ts
const RESOURCE_CATEGORIES = [
  "study_material",
  "exam_timetable",
  "seating_arrangement",
  "question_paper",
  "academic_notice",
  "other",
] as const;

const RESOURCE_CATEGORY_LABELS: Record<string, string> = {
  study_material: "Study Material",
  exam_timetable: "Exam Timetable",
  seating_arrangement: "Seating Arrangement",
  question_paper: "Question Paper",
  academic_notice: "Academic Notice",
  other: "Other",
};

const STATUSES = ["pending", "approved", "rejected", "archived"] as const;

const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

const ANNOUNCEMENT_AUDIENCES = ["all", "students", "faculty", "staff", "university_admin"] as const;

const EVENT_TYPES = ["academic", "exam", "holiday", "event", "deadline", "other"] as const;


export default function UniAdminPage() {
  const [user, setUser] = useState<UserWithRole | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [roleUniversityId, setRoleUniversityId] = useState<string | null>(null);
  const [roleUserId, setRoleUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<StudyResource[] | null>(null);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourcesError, setResourcesError] = useState<string | null>(null);
  const [supabase] = useState(() => createClient());
  const roleFetchGuard = useRef<string | null>(null);
  const userRef = useRef<UserWithRole | null>(null);
  const router = useRouter();

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // University selector (super admin only; uni admins are auto-scoped by the API)
  const [universities, setUniversities] = useState<{ id: string; name: string }[]>([]);
  const [universitiesLoading, setUniversitiesLoading] = useState(false);
  const [universitiesError, setUniversitiesError] = useState<string | null>(null);
  const [selectedUniversityId, setSelectedUniversityId] = useState("");
  const [universitiesRetry, setUniversitiesRetry] = useState(0);

  // Edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingResource, setEditingResource] = useState<StudyResource | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const inFlightEdit = useRef(false);

  // Edit modal form state
  const [editForm, setEditForm] = useState<{
    title: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    academic_year: string;
    exam_session: string;
    source: string;
    university_id: string;
    program_id: string;
    semester_id: string;
  }>({
    title: "",
    description: "",
    category: "study_material",
    priority: "normal",
    status: "pending",
    academic_year: "",
    exam_session: "",
    source: "",
    university_id: "",
    program_id: "",
    semester_id: "",
  });

  // Programs / Semesters for edit modal dropdowns
  const [programs, setPrograms] = useState<{ id: string; name: string }[]>([]);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [programsError, setProgramsError] = useState<string | null>(null);
  const [semesters, setSemesters] = useState<{ id: string; name: string }[]>([]);
  const [semestersLoading, setSemestersLoading] = useState(false);
  const [semestersError, setSemestersError] = useState<string | null>(null);

  // Delete confirmation state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingResourceId, setDeletingResourceId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Admin panels data state — each panel loads and fails independently
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [announcementsError, setAnnouncementsError] = useState<string | null>(null);

  const [timetables, setTimetables] = useState<Timetable[]>([]);
  const [timetablesLoading, setTimetablesLoading] = useState(false);
  const [timetablesError, setTimetablesError] = useState<string | null>(null);

  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [calendarEventsLoading, setCalendarEventsLoading] = useState(false);
  const [calendarEventsError, setCalendarEventsError] = useState<string | null>(null);

  // Panel form / action submit states
  const [announcing, setAnnouncing] = useState(false);
  const [publishingTimetable, setPublishingTimetable] = useState(false);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [panelActionBusy, setPanelActionBusy] = useState(false);

  // Success/error toasts
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const dismissToast = useCallback(() => setToast(null), []);

  // Session validation (identity only — role is resolved separately below)
  useEffect(() => {
    const validateSession = async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        setUser(null);
        setRole(null);
        setRoleUniversityId(null);
        setRoleUserId(null);
        setLoading(false);
        return;
      }
      userRef.current = { id: user.id, email: user.email };
      setUser(userRef.current);
      setLoading(false);
    };
    validateSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // No-op for same-identity token refreshes; only new identities or
        // sign-out change state, so the role-fetch effect cannot re-fire.
        if (event === "SIGNED_OUT") {
          userRef.current = null;
          setUser(null);
          setRole(null);
          setRoleUniversityId(null);
          setRoleUserId(null);
        } else if (session?.user && userRef.current?.id !== session.user.id) {
          userRef.current = { id: session.user.id, email: session.user.email };
          setUser(userRef.current);
          setRole(null);
          setRoleUniversityId(null);
          setRoleUserId(null);
          // New identity: allow the role query to run exactly once for it
          roleFetchGuard.current = null;
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [supabase]);

  // Fetch user role from user_roles — keyed on the stable user.id, once
  // per identity (guard set before the await and never cleared on error,
  // so a failed fetch does not re-trigger; StrictMode-safe).
  useEffect(() => {
    if (!user || loading || roleUserId === user.id) return;
    if (roleFetchGuard.current === user.id) return;
    roleFetchGuard.current = user.id;

    (async () => {
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("role, university_id")
        .eq("user_id", user.id)
        .limit(50);

      if (error) {
        console.error(
          `Failed to fetch user roles: ${error.message} (Code: ${error.code})`
        );
        return;
      }

      // Users may hold multiple roles (e.g. super_admin + university_admin).
      // Prefer super_admin for the UI, otherwise fall back to the first row.
      const rows = (roles ?? []) as { role: string; university_id: string | null }[];
      const superRow = rows.find((r) => r.role === "super_admin");
      const uniAdminRow = rows.find((r) => r.role === "university_admin");
      const chosen = superRow ?? uniAdminRow ?? rows[0];
      setRole(chosen?.role ?? null);
      setRoleUniversityId(chosen?.university_id ?? null);
      setRoleUserId(user.id);
    })();
  }, [user, loading, supabase, roleUserId]);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!loading && !user) {
      router.push("/?next=/uniadmin");
    }
  }, [user, loading, router]);

  const isAdmin = role === "super_admin" || role === "university_admin";
  const isSuperAdmin = role === "super_admin";
  const isUniversityAdmin = role === "university_admin";
  const universityId = roleUniversityId;

  // Fetch active universities for the upload form's university selector.
  // Super admins pick a target university; uni admins are auto-scoped by
  // the API and never see this field. Runs once per resolved admin
  // identity; re-runnable via the retry counter.
  useEffect(() => {
    if (!isSuperAdmin || !user || roleUserId !== user.id) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one fetch per admin identity (guarded by roleUserId); cancellation guard, not a synchronous mirror of a prop
    setUniversitiesLoading(true);
    setUniversitiesError(null);
    (async () => {
      const { data, error } = await supabase
        .from("universities")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (cancelled) return;
      if (error) {
        // Surface the actual PostgREST failure (message + code + hint + details)
        // so a 42501 "permission denied" is diagnosable instead of a generic
        // string. Falls back to the generic text only if the error is empty.
        const errorDetail = [
          error.message,
          error.code ? `code ${error.code}` : "",
          error.hint,
          error.details,
        ]
          .filter((part): part is string => Boolean(part))
          .join(" — ");
        setUniversitiesError(errorDetail || "Failed to load universities");
        console.error("Failed to fetch universities:", {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
      } else {
        setUniversities((data ?? []) as { id: string; name: string }[]);
      }
      setUniversitiesLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, isSuperAdmin, user, roleUserId, universitiesRetry]);

  // Fetch programs for the selected university (for edit modal)
  useEffect(() => {
    if (!editForm.university_id) {
      return;
    }
    let cancelled = false;
    (async () => {
      setProgramsLoading(true);
      setProgramsError(null);
      const { data, error } = await supabase
        .from("programs")
        .select("id, name")
        .eq("university_id", editForm.university_id)
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (cancelled) return;
      if (error) {
        const errorDetail = [
          error.message,
          error.code ? `code ${error.code}` : "",
          error.hint,
          error.details,
        ]
          .filter((part): part is string => Boolean(part))
          .join(" — ");
        setProgramsError(errorDetail || "Failed to load programs");
        console.error("Failed to fetch programs:", {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
      } else {
        setPrograms((data ?? []) as { id: string; name: string }[]);
      }
      setProgramsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, editForm.university_id]);

  // Fetch semesters for the selected university + program (for edit modal)
  useEffect(() => {
    if (!editForm.university_id || !editForm.program_id) {
      return;
    }
    let cancelled = false;
    (async () => {
      setSemestersLoading(true);
      setSemestersError(null);
      const { data, error } = await supabase
        .from("semesters")
        .select("id, name")
        .eq("university_id", editForm.university_id)
        .eq("program_id", editForm.program_id)
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (cancelled) return;
      if (error) {
        const errorDetail = [
          error.message,
          error.code ? `code ${error.code}` : "",
          error.hint,
          error.details,
        ]
          .filter((part): part is string => Boolean(part))
          .join(" — ");
        setSemestersError(errorDetail || "Failed to load semesters");
        console.error("Failed to fetch semesters:", {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
      } else {
        setSemesters((data ?? []) as { id: string; name: string }[]);
      }
      setSemestersLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, editForm.university_id, editForm.program_id]);

  // Controlled university selector shared by the three admin publishing
  // forms (announcements / timetables / calendar events). Reuses the same
  // state and fetch effect as the PDF upload modal and mirrors its
  // loading / error / empty / retry states. Submit handlers read the value
  // from `selectedUniversityId` — no manual UUID entry anywhere.
  const renderUniversitySelect = ({
    id,
    label,
    required,
    disabled,
    emptyOptionLabel,
  }: {
    id: string;
    label: string;
    required: boolean;
    disabled: boolean;
    emptyOptionLabel: string;
  }) => (
    <div>
      <label htmlFor={id} className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
        {label}
      </label>
      {universitiesLoading && (
        <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
          Loading universities…
        </div>
      )}
      {!universitiesLoading && universitiesError && (
        <div className="space-y-2">
          <div className="px-3 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-mono">
            {universitiesError}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => setUniversitiesRetry((r) => r + 1)}
          >
            Retry
          </Button>
        </div>
      )}
      {!universitiesLoading && !universitiesError && universities.length === 0 && (
        <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
          No active universities found.
        </div>
      )}
      {!universitiesLoading && !universitiesError && universities.length > 0 && (
        <select
          id={id}
          required={required}
          value={selectedUniversityId}
          disabled={disabled}
          onChange={(e) => setSelectedUniversityId(e.target.value)}
          className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm"
        >
          <option value="" disabled={required}>
            {emptyOptionLabel}
          </option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );

  // Lock background scroll while the upload modal is open; restore on close/unmount
  useEffect(() => {
    if (!showUploadModal) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [showUploadModal]);

  // Load study resources (university admins scoped to their university; super admins see all)
  const refreshResources = useCallback(async (signal?: AbortSignal) => {
    setResourcesLoading(true);
    setResourcesError(null);
    try {
      let query = supabase
        .from("study_resources")
        .select("*")
        .order("created_at", { ascending: false });

      if (isUniversityAdmin && universityId) {
        query = query.eq("university_id", universityId);
      }

      if (signal) {
        query = query.abortSignal(signal);
      }

      const { data, error } = await query;
      if (error) throw error;
      setResources(data || []);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error(
        `Failed to fetch study resources: ${
          err instanceof Error ? err.message : String(err)
        } (Code: ${"code" in (err as object) ? String((err as { code: string }).code) : "N/A"})`
      );
      setResourcesError(err instanceof Error ? err.message : "Failed to load study resources");
    } finally {
      setResourcesLoading(false);
    }
  }, [supabase, isUniversityAdmin, universityId]);

  useEffect(() => {
    if (!user || loading || roleUserId !== user.id) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-time resource fetch keyed to the resolved role scope; the fetcher manages its own loading/error state, not a synchronous mirror of a prop.
    void refreshResources(controller.signal);
    return () => controller.abort();
  }, [user, loading, roleUserId, refreshResources]);

  // Admin panels load independently: each GET endpoint returns an envelope
  // ({ announcements | timetables | events, count }); check response.ok first.
  const fetchAnnouncements = useCallback(async (signal?: AbortSignal) => {
    setAnnouncementsLoading(true);
    setAnnouncementsError(null);
    try {
      let query = "/api/announcements";
      if (isUniversityAdmin && universityId) {
        query += `?university_id=${universityId}`;
      }
      const response = await fetch(query, { method: "GET", signal });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Announcements request failed (${response.status})`);
      setAnnouncements(Array.isArray(data?.announcements) ? data.announcements : []);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error(`Failed to fetch announcements: ${err instanceof Error ? err.message : String(err)}`);
      setAnnouncements([]);
      setAnnouncementsError(err instanceof Error ? err.message : "Failed to load announcements");
    } finally {
      setAnnouncementsLoading(false);
    }
  }, [isUniversityAdmin, universityId]);

  const fetchTimetables = useCallback(async (signal?: AbortSignal) => {
    setTimetablesLoading(true);
    setTimetablesError(null);
    try {
      let query = "/api/timetables";
      if (isUniversityAdmin && universityId) {
        query += `?university_id=${universityId}`;
      }
      const response = await fetch(query, { method: "GET", signal });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Timetables request failed (${response.status})`);
      setTimetables(Array.isArray(data?.timetables) ? data.timetables : []);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error(`Failed to fetch timetables: ${err instanceof Error ? err.message : String(err)}`);
      setTimetables([]);
      setTimetablesError(err instanceof Error ? err.message : "Failed to load timetables");
    } finally {
      setTimetablesLoading(false);
    }
  }, [isUniversityAdmin, universityId]);

  const fetchCalendarEvents = useCallback(async (signal?: AbortSignal) => {
    setCalendarEventsLoading(true);
    setCalendarEventsError(null);
    try {
      let query = "/api/calendar-events";
      if (isUniversityAdmin && universityId) {
        query += `?university_id=${universityId}`;
      }
      const response = await fetch(query, { method: "GET", signal });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Calendar events request failed (${response.status})`);
      setCalendarEvents(Array.isArray(data?.events) ? data.events : []);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error(`Failed to fetch calendar events: ${err instanceof Error ? err.message : String(err)}`);
      setCalendarEvents([]);
      setCalendarEventsError(err instanceof Error ? err.message : "Failed to load calendar events");
    } finally {
      setCalendarEventsLoading(false);
    }
  }, [isUniversityAdmin, universityId]);

  useEffect(() => {
    if (!user || loading || roleUserId !== user.id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-time panel fetch keyed to auth/admin scope; each fetch manages its own loading/error state, not a synchronous mirror of a prop.
    void fetchAnnouncements();
    void fetchTimetables();
    void fetchCalendarEvents();
  }, [user, loading, roleUserId, isAdmin, fetchAnnouncements, fetchTimetables, fetchCalendarEvents]);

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
        const error = await response.json().catch(() => null);
        throw new Error(error?.error || "Upload failed");
      }

      const result = await response.json().catch(() => null);
      setShowUploadModal(false);
      setSelectedFile(null);
      setSelectedUniversityId("");
      // Reset form fields explicitly
      const form = e.currentTarget;
      form.reset();
      setToast({
        message: result?.message || "Resource uploaded successfully",
        type: "success",
      });
      void refreshResources();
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
        const error = await response.json().catch(() => null);
        throw new Error(error?.error || "Update failed");
      }

      setShowEditModal(false);
      setEditingResource(null);
      setToast({ message: "Resource updated successfully", type: "success" });

      void refreshResources();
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
        const error = await response.json().catch(() => null);
        throw new Error(error?.error || "Delete failed");
      }

      setDeletingResourceId(null);
      setShowDeleteConfirm(false);
      setToast({ message: "Resource deleted successfully", type: "success" });

      void refreshResources();
    } catch (err) {
      console.error("Delete error:", err);
      setToast({ message: err instanceof Error ? err.message : "Delete failed", type: "error" });
    } finally {
      setDeleting(false);
    }
  };

  const handleEditOpen = (resource: StudyResource) => {
    setEditingResource(resource);
    setEditForm({
      title: resource.title,
      description: resource.description ?? "",
      category: resource.category,
      priority: resource.priority,
      status: resource.status,
      academic_year: resource.academic_year ?? "",
      exam_session: resource.exam_session ?? "",
      source: resource.source ?? "",
      university_id: resource.university_id ?? "",
      program_id: resource.program_id ?? "",
      semester_id: resource.semester_id ?? "",
    });
    setShowEditModal(true);
    setUpdateError(null);
  };

  const handleEditSubmit = async () => {
    if (inFlightEdit.current) return;
    if (!editingResource) return;

    inFlightEdit.current = true;
    setUpdating(true);
    setUpdateError(null);

    try {
      const response = await fetch("/api/study-resources/upload", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingResource.id,
          title: editForm.title.trim() || undefined,
          description: editForm.description || undefined,
          category: editForm.category,
          priority: editForm.priority,
          status: editForm.status,
          academic_year: editForm.academic_year || undefined,
          exam_session: editForm.exam_session || undefined,
          source: editForm.source || undefined,
          university_id: editForm.university_id || undefined,
          program_id: editForm.program_id || undefined,
          semester_id: editForm.semester_id || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error || "Update failed");
      }

      setShowEditModal(false);
      setEditingResource(null);
      setToast({ message: "Resource updated successfully", type: "success" });

      void refreshResources();
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setUpdating(false);
      inFlightEdit.current = false;
    }
  };

  // Announcement row actions: publish/archive via PUT, withdraw (uni admin) or delete (super admin).
  const handleAnnouncementAction = async (announcementId: string, action: "publish" | "archive" | "withdraw" | "delete") => {
    setPanelActionBusy(true);
    try {
      if (action === "delete") {
        const response = await fetch("/api/announcements", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: announcementId }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Failed to delete announcement");
        setToast({ message: "Announcement deleted", type: "success" });
      } else {
        const status = action === "publish" ? "published" : action === "archive" ? "archived" : "withdrawn";
        const response = await fetch("/api/announcements", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: announcementId, status }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Failed to update announcement");
        setToast({
          message: action === "publish" ? "Announcement published" : action === "archive" ? "Announcement archived" : "Announcement withdrawn",
          type: "success",
        });
      }
      void fetchAnnouncements();
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed to update announcement", type: "error" });
    } finally {
      setPanelActionBusy(false);
    }
  };

  // Calendar row actions: cancel via PUT (any admin) or delete via DELETE (super admin only).
  const handleCalendarAction = async (eventId: string, action: "cancel" | "delete") => {
    setPanelActionBusy(true);
    try {
      if (action === "delete") {
        const response = await fetch("/api/calendar-events", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: eventId }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Failed to delete event");
        setToast({ message: "Event deleted", type: "success" });
      } else {
        const response = await fetch("/api/calendar-events", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: eventId, status: "cancelled" }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Failed to cancel event");
        setToast({ message: "Event cancelled", type: "success" });
      }
      void fetchCalendarEvents();
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed to update event", type: "error" });
    } finally {
      setPanelActionBusy(false);
    }
  };

  // Timetable row actions: publish/archive via PUT, or open the stored PDF via the signed-URL route.
  const handleTimetableAction = async (timetableId: string, action: "publish" | "archive" | "view") => {
    setPanelActionBusy(true);
    try {
      if (action === "view") {
        const response = await fetch("/api/study-resources/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resourceId: timetableId }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Failed to fetch timetable");
        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
        return;
      }
      const status = action === "publish" ? "approved" : "archived";
      const response = await fetch("/api/timetables", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: timetableId, status }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Failed to update timetable");
      setToast({ message: action === "publish" ? "Timetable published" : "Timetable archived", type: "success" });
      void fetchTimetables();
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed to update timetable", type: "error" });
      return;
    } finally {
      setPanelActionBusy(false);
    }
  };

  const getCategoryLabel = (category: string) => {
    return RESOURCE_CATEGORY_LABELS[category] ?? category;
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
          <div className="pixel-border p-8 sm:p-12 rounded-[4px] border border-[--color-border] bg-[--color-card-background]">
            <h1 className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">UniAdmin</h1>
            <p className="text-[--color-muted-text] text-lg mb-6">
              Administrative tools for faculty and staff — attendance, grading, and analytics.
            </p>
            <div className="pixel-border p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] inline-block">
              <p className="text-[--color-muted-text] text-sm mb-3">
                You have no administrative privileges. Contact your super admin for access.
              </p>
              <Button variant="ghost" onClick={() => router.push("/?next=/uniadmin")}>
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
            <Badge role={role ?? "student"} universityId={universityId ?? ""} />
            <Button
              onClick={() => setShowUploadModal(true)}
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
                  {resourcesError ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[--color-error]">
                        Failed to load resources.{" "}
                        <button
                          onClick={() => refreshResources()}
                          className="underline"
                        >
                          Retry
                        </button>
                      </td>
                    </tr>
                  ) : resourcesLoading ? (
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
                            {getCategoryLabel(res.category)}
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
                              onClick={() => handleEditOpen(res)}
                              className="px-2 py-1 text-[--color-primary-accent] hover:opacity-80 font-pixel text-xs"
                              title="Edit resource"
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
        {isAdmin && (
          <div key="admin-announcements" className="mt-6 p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] space-y-4">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Announcements</h2>
            <div className="pixel-border p-3 sm:p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/20">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-3">{isSuperAdmin ? "Create System-Wide Announcement" : "Create Announcement"}</h3>
              <form className="space-y-3" onSubmit={async (e) => {
                e.preventDefault();
                setAnnouncing(true);
                try {
                  const target = e.currentTarget;
                  const title = target.querySelector('input[name="announce-title"]') as HTMLInputElement;
                  const content = target.querySelector('textarea[name="announce-content"]') as HTMLTextAreaElement;
                  const priority = target.querySelector('select[name="announce-priority"]') as HTMLSelectElement;
                  const audience = target.querySelector('select[name="announce-audience"]') as HTMLSelectElement;

                  const payload: Record<string, string> = {
                    title: title?.value ?? "",
                    priority: priority?.value ?? "normal",
                    audience: audience?.value ?? "all",
                  };
                  const contentValue = content?.value?.trim();
                  if (contentValue) payload.content = contentValue;
                  if (isSuperAdmin) {
                    // Super admins may target a specific university (or leave it
                    // empty for a system-wide announcement); uni admins are
                    // always scoped to their own university by the API.
                    if (selectedUniversityId) payload.university_id = selectedUniversityId;
                  }

                  const response = await fetch("/api/announcements", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });

                  const data = await response.json().catch(() => null);
                  if (response.ok) {
                    target.reset();
                    setSelectedUniversityId("");
                    setToast({ message: data?.message || "Announcement created", type: "success" });
                    void fetchAnnouncements();
                  } else {
                    setToast({ message: data?.error || "Failed to create announcement", type: "error" });
                  }
                } catch (err) {
                  console.error("Announcement create error:", err);
                  setToast({ message: "Failed to create announcement", type: "error" });
                } finally {
                  setAnnouncing(false);
                }
              }}>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Title *</label>
                    <input name="announce-title" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Priority</label>
                    <select name="announce-priority" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm">
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Content</label>
                  <textarea name="announce-content" rows={3} className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm"></textarea>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Audience</label>
                    <select name="announce-audience" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm">
                      {ANNOUNCEMENT_AUDIENCES.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>
                  {isSuperAdmin &&
                    renderUniversitySelect({
                      id: "announce-university",
                      label: "University (optional — system-wide)",
                      required: false,
                      disabled: announcing,
                      emptyOptionLabel: "System-wide (all universities)",
                    })}
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={(ev) => { ev.currentTarget.closest("form")?.reset(); setSelectedUniversityId(""); }}>Cancel</Button>
                  <Button type="submit" variant="primary" loading={announcing}>Create Announcement</Button>
                </div>
              </form>
            </div>

            {/* Announcements feed */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-pixel text-[--color-warm-beige] text-sm">{isSuperAdmin ? "System Announcements" : "Announcements"}</h3>
                <button type="button" onClick={() => void fetchAnnouncements()} className="text-[--color-muted-text] hover:text-[--color-primary-accent] text-xs font-pixel" disabled={announcementsLoading}>Retry</button>
              </div>
              {announcementsError ? (
                <p className="text-[--color-error] text-xs py-2 px-3 border border-[--color-error]/40 bg-[--color-error]/10 rounded-[4px]">{announcementsError}</p>
              ) : announcementsLoading && announcements.length === 0 ? (
                <p className="text-[--color-muted-text] text-xs py-2">Loading announcements...</p>
              ) : announcements.length === 0 ? (
                <p className="text-[--color-muted-text] text-xs py-2">No announcements</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[480px]">
                    <thead>
                      <tr className="border-b border-[--color-border]/50">
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Title</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Priority</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Status</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {announcements.map((a) => (
                        <tr key={a.id} className="border-b border-[--color-border]/50 hover:bg-[--color-background]/30">
                          <td className="px-3 py-2 text-[--color-primary-text] text-sm">{a.title}</td>
                          <td className="px-3 py-2 text-[--color-primary-accent] text-xs font-pixel">{a.priority}</td>
                          <td className="px-3 py-2 text-[--color-warm-beige] text-xs">{a.status}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-[--color-primary-accent] text-xs font-pixel"
                                loading={panelActionBusy}
                                onClick={() => void handleAnnouncementAction(a.id, a.status === "published" ? "archive" : "publish")}
                              >
                                {a.status === "published" ? "Archive" : "Publish"}
                              </Button>
                              {isSuperAdmin ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-[--color-error] text-xs font-pixel"
                                  loading={panelActionBusy}
                                  onClick={() => void handleAnnouncementAction(a.id, "delete")}
                                >
                                  Delete
                                </Button>
                              ) : (
                                a.status !== "withdrawn" && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-[--color-warning] text-xs font-pixel"
                                    loading={panelActionBusy}
                                    onClick={() => void handleAnnouncementAction(a.id, "withdraw")}
                                  >
                                    Withdraw
                                  </Button>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Timetables Panel */}
        {isAdmin && (
          <div key="admin-timetables" className="mt-6 p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] space-y-4">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Timetables</h2>
            <div className="pixel-border p-3 sm:p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/20">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-3">Publish Timetable (PDF)</h3>
              <form className="space-y-3" onSubmit={async (e) => {
                e.preventDefault();
                setPublishingTimetable(true);
                try {
                  const target = e.currentTarget;
                  const fd = new FormData(target);
                  // Super admin: university comes from the shared controlled
                  // select (required); uni admins are always scoped to their
                  // own university by the API.
                  if (isSuperAdmin && selectedUniversityId) fd.set("university_id", selectedUniversityId);
                  const sourceValue = (target.querySelector('input[name="timetable-source"]') as HTMLInputElement)?.value?.trim();
                  if (sourceValue) fd.set("source", sourceValue);

                  const response = await fetch("/api/timetables", {
                    method: "POST",
                    body: fd,
                  });

                  const data = await response.json().catch(() => null);
                  if (response.ok) {
                    target.reset();
                    setSelectedUniversityId("");
                    setToast({ message: data?.message || "Timetable saved", type: "success" });
                    void fetchTimetables();
                  } else {
                    setToast({ message: data?.error || "Failed to publish timetable", type: "error" });
                  }
                } catch (err) {
                  console.error("Timetable publish error:", err);
                  setToast({ message: "Failed to publish timetable", type: "error" });
                } finally {
                  setPublishingTimetable(false);
                }
              }}>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Title *</label>
                    <input name="title" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Academic Year</label>
                    <input name="academic_year" placeholder="2026-27" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Description</label>
                  <input name="description" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Program ID</label>
                    <input name="program_id" placeholder="UUID (optional)" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Semester ID</label>
                    <input name="semester_id" placeholder="UUID (optional)" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Exam Session</label>
                    <input name="exam_session" placeholder="e.g. End Semester" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Source</label>
                    <input name="timetable-source" placeholder="e.g. Exam Board" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                </div>
                {isSuperAdmin &&
                  renderUniversitySelect({
                    id: "timetable-university",
                    label: "University *",
                    required: true,
                    disabled: publishingTimetable,
                    emptyOptionLabel: "Select a university…",
                  })}
                <div>
                  <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">PDF File *</label>
                  <input name="file" type="file" accept="application/pdf" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm file:mr-3 file:border-0 file:bg-[--color-primary-accent] file:px-3 file:py-1 file:text-[--color-background] file:font-pixel file:text-xs file:rounded-[4px]" />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" name="publish" value="true" className="h-4 w-4 accent-[--color-primary-accent]" />
                  <span className="font-mono text-xs text-[--color-warm-beige]">Publish immediately (archives the previous approved version)</span>
                </label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={(ev) => { ev.currentTarget.closest("form")?.reset(); setSelectedUniversityId(""); }}>Cancel</Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={publishingTimetable}
                    disabled={
                      isSuperAdmin &&
                      (selectedUniversityId === "" ||
                        universitiesLoading ||
                        universitiesError !== null)
                    }
                  >
                    Save Timetable
                  </Button>
                </div>
              </form>
            </div>

            {/* Timetables feed */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-pixel text-[--color-warm-beige] text-sm">Timetables</h3>
                <button type="button" onClick={() => void fetchTimetables()} className="text-[--color-muted-text] hover:text-[--color-primary-accent] text-xs font-pixel" disabled={timetablesLoading}>Retry</button>
              </div>
              {timetablesError ? (
                <p className="text-[--color-error] text-xs py-2 px-3 border border-[--color-error]/40 bg-[--color-error]/10 rounded-[4px]">{timetablesError}</p>
              ) : timetablesLoading && timetables.length === 0 ? (
                <p className="text-[--color-muted-text] text-xs py-2">Loading timetables...</p>
              ) : timetables.length === 0 ? (
                <p className="text-[--color-muted-text] text-xs py-2">No timetables</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[480px]">
                    <thead>
                      <tr className="border-b border-[--color-border]/50">
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Title</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Year</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Status</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {timetables.map((t: Timetable) => (
                        <tr key={t.id} className="border-b border-[--color-border]/50 hover:bg-[--color-background]/30">
                          <td className="px-3 py-2 text-[--color-primary-text] text-sm">{t.title}</td>
                          <td className="px-3 py-2 text-[--color-warm-beige] text-xs">{t.academic_year ?? "—"}</td>
                          <td className="px-3 py-2 text-[--color-warm-beige] text-xs">{t.status}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-[--color-primary-accent] text-xs font-pixel"
                                loading={panelActionBusy}
                                onClick={() => void handleTimetableAction(t.id, "view")}
                              >
                                View
                              </Button>
                              {t.status !== "approved" ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-[--color-success] text-xs font-pixel"
                                  loading={panelActionBusy}
                                  onClick={() => void handleTimetableAction(t.id, "publish")}
                                >
                                  Publish
                                </Button>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-[--color-muted-text] text-xs font-pixel"
                                  loading={panelActionBusy}
                                  onClick={() => void handleTimetableAction(t.id, "archive")}
                                >
                                  Archive
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Calendar Events Panel */}
        {isAdmin && (
          <div key="admin-calendar-events" className="mt-6 p-4 sm:p-6 rounded-[4px] border border-[--color-border] bg-[--color-card-background] space-y-4">
            <h2 className="font-pixel text-[--color-warm-beige] text-lg mb-3">Calendar Events</h2>
            <div className="pixel-border p-3 sm:p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/20">
              <h3 className="font-pixel text-[--color-warm-beige] text-sm mb-3">Create Calendar Event</h3>
              <form className="space-y-3" onSubmit={async (e) => {
                e.preventDefault();
                setCreatingEvent(true);
                try {
                  const target = e.currentTarget;
                  const title = (target.querySelector('input[name="calendar-title"]') as HTMLInputElement)?.value?.trim() ?? "";
                  const description = (target.querySelector('textarea[name="calendar-desc"]') as HTMLTextAreaElement)?.value?.trim();
                  const eventType = (target.querySelector('select[name="calendar-event-type"]') as HTMLSelectElement)?.value;
                  const startDate = (target.querySelector('input[name="calendar-start"]') as HTMLInputElement)?.value;
                  const endDate = (target.querySelector('input[name="calendar-end"]') as HTMLInputElement)?.value;
                  const locationValue = (target.querySelector('input[name="calendar-location"]') as HTMLInputElement)?.value?.trim();
                  const allDay = (target.querySelector('input[name="calendar-allday"]') as HTMLInputElement)?.checked === true;

                  const payload: Record<string, string | boolean> = { title, start_date: startDate };
                  if (description) payload.description = description;
                  if (eventType) payload.event_type = eventType;
                  if (endDate) payload.end_date = endDate; // empty end_date → 400; omit instead
                  if (locationValue) payload.location = locationValue;
                  payload.all_day = allDay;
                  // Super admin: university comes from the shared controlled
                  // select (required); uni admins are always scoped to their
                  // own university by the API.
                  if (isSuperAdmin && selectedUniversityId) payload.university_id = selectedUniversityId;

                  const response = await fetch("/api/calendar-events", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });

                  const data = await response.json().catch(() => null);
                  if (response.ok) {
                    target.reset();
                    setSelectedUniversityId("");
                    setToast({ message: data?.message || "Calendar event created", type: "success" });
                    void fetchCalendarEvents();
                  } else {
                    setToast({ message: data?.error || "Failed to create calendar event", type: "error" });
                  }
                } catch (err) {
                  console.error("Calendar event create error:", err);
                  setToast({ message: "Failed to create calendar event", type: "error" });
                } finally {
                  setCreatingEvent(false);
                }
              }}>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Title *</label>
                    <input name="calendar-title" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Event Type</label>
                    <select name="calendar-event-type" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm">
                      <option value="">—</option>
                      {EVENT_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Description</label>
                  <textarea name="calendar-desc" rows={3} className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm"></textarea>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Start Date *</label>
                    <input name="calendar-start" type="datetime-local" required className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">End Date</label>
                    <input name="calendar-end" type="datetime-local" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">Location</label>
                    <input name="calendar-location" placeholder="e.g. Seminar Hall A" className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm" />
                  </div>
                  {isSuperAdmin &&
                    renderUniversitySelect({
                      id: "calendar-university",
                      label: "University *",
                      required: true,
                      disabled: creatingEvent,
                      emptyOptionLabel: "Select a university…",
                    })}
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" name="calendar-allday" className="h-4 w-4 accent-[--color-primary-accent]" />
                  <span className="font-mono text-xs text-[--color-warm-beige]">All day</span>
                </label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={(ev) => { ev.currentTarget.closest("form")?.reset(); setSelectedUniversityId(""); }}>Cancel</Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={creatingEvent}
                    disabled={
                      isSuperAdmin &&
                      (selectedUniversityId === "" ||
                        universitiesLoading ||
                        universitiesError !== null)
                    }
                  >
                    Create Event
                  </Button>
                </div>
              </form>
            </div>

            {/* Calendar events feed */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-pixel text-[--color-warm-beige] text-sm">Events</h3>
                <button type="button" onClick={() => void fetchCalendarEvents()} className="text-[--color-muted-text] hover:text-[--color-primary-accent] text-xs font-pixel" disabled={calendarEventsLoading}>Retry</button>
              </div>
              {calendarEventsError ? (
                <p className="text-[--color-error] text-xs py-2 px-3 border border-[--color-error]/40 bg-[--color-error]/10 rounded-[4px]">{calendarEventsError}</p>
              ) : calendarEventsLoading && calendarEvents.length === 0 ? (
                <p className="text-[--color-muted-text] text-xs py-2">Loading events...</p>
              ) : calendarEvents.length === 0 ? (
                <p className="text-[--color-muted-text] text-xs py-2">No events</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[480px]">
                    <thead>
                      <tr className="border-b border-[--color-border]/50">
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Title</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Type</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs">Status</th>
                        <th className="px-3 py-2 font-pixel text-[--color-warm-beige] text-xs text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calendarEvents.map((e: CalendarEvent) => (
                        <tr key={e.id} className="border-b border-[--color-border]/50 hover:bg-[--color-background]/30">
                          <td className="px-3 py-2 text-[--color-primary-text] text-sm">{e.title}</td>
                          <td className="px-3 py-2 text-[--color-primary-accent] text-xs font-pixel">{e.event_type ?? "—"}</td>
                          <td className="px-3 py-2 text-[--color-warm-beige] text-xs">{e.status}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {e.status !== "cancelled" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-[--color-warning] text-xs font-pixel"
                                  loading={panelActionBusy}
                                  onClick={() => void handleCalendarAction(e.id, "cancel")}
                                >
                                  Cancel
                                </Button>
                              )}
                              {isSuperAdmin && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-[--color-error] text-xs font-pixel"
                                  loading={panelActionBusy}
                                  onClick={() => void handleCalendarAction(e.id, "delete")}
                                >
                                  Delete
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Upload Modal */}
        <div
          className={`fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto p-4 sm:p-6 ${
            showUploadModal ? "" : "hidden"
          }`}
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowUploadModal(false)}
          />
          <Card
            variant="pixel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-modal-title"
            className="relative flex w-[90%] max-w-md flex-col overflow-hidden p-0 sm:max-w-lg max-h-[min(52rem,calc(100dvh-2rem))]"
          >
            <CardHeader className="shrink-0 pb-3">
              <CardTitle id="upload-modal-title" className="text-lg">
                Upload Study Resource
              </CardTitle>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 px-5 pb-2">
              <form encType="multipart/form-data" onSubmit={handleUploadSubmit}>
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
                      {RESOURCE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{RESOURCE_CATEGORY_LABELS[cat]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="academic_year" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                        Academic Year
                      </label>
                      <input
                        id="academic_year"
                        name="academic_year"
                        type="text"
                        placeholder="e.g. 2026-27"
                        className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="exam_session" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                        Exam Session
                      </label>
                      <input
                        id="exam_session"
                        name="exam_session"
                        type="text"
                        placeholder="e.g. End Semester"
                        className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="source" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                      Source
                    </label>
                    <input
                      id="source"
                      name="source"
                      type="text"
                      placeholder="e.g. Department of CS"
                      className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                    />
                  </div>
                  {isSuperAdmin && (
                    <div>
                      <label htmlFor="university_id" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                        University *
                      </label>
                      {universitiesLoading && (
                        <div className="px-4 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                          Loading universities…
                        </div>
                      )}
                      {!universitiesLoading && universitiesError && (
                        <div className="space-y-2">
                          <div className="px-4 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-mono">
                            {universitiesError}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => setUniversitiesRetry((r) => r + 1)}
                          >
                            Retry
                          </Button>
                        </div>
                      )}
                      {!universitiesLoading && !universitiesError && universities.length === 0 && (
                        <div className="px-4 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                          No active universities found.
                        </div>
                      )}
                      {!universitiesLoading && !universitiesError && universities.length > 0 && (
                        <select
                          id="university_id"
                          name="university_id"
                          required
                          value={selectedUniversityId}
                          disabled={uploading}
                          onChange={(e) => setSelectedUniversityId(e.target.value)}
                          className="w-full px-4 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] font-mono text-sm"
                        >
                          <option value="" disabled>
                            Select a university…
                          </option>
                          {universities.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" name="publish" value="true" className="h-4 w-4 accent-[--color-primary-accent]" />
                    <span className="font-mono text-xs text-[--color-warm-beige]">Publish immediately (status: approved)</span>
                  </label>
                  <div>
                    <label htmlFor="file" className="block font-pixel text-[--color-warm-beige] text-sm mb-2">
                      PDF File *
                    </label>
                    <input
                      id="file"
                      name="file"
                      type="file"
                      accept="application/pdf"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        if (f && f.type !== "application/pdf") {
                          setUploadError("Please select a valid PDF file.");
                          setSelectedFile(null);
                          // Reset the input so re-selecting the same file fires onChange
                          const inp = e.currentTarget as HTMLInputElement;
                          void (inp.value = "");
                        } else {
                          setUploadError(null);
                          setSelectedFile(f);
                        }
                      }}
                    />
                    {!selectedFile ? (
                      <label
                        htmlFor="file"
                        className="flex items-center justify-center gap-2 w-full px-4 py-3 border-2 border-dashed border-[--color-border] rounded-[4px] cursor-pointer text-[--color-muted-text] text-sm font-mono transition-colors hover:border-[--color-primary-accent]/60 hover:text-[--color-primary-accent]"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        Choose PDF…
                      </label>
                    ) : (
                      <div className="flex items-center justify-between gap-2 px-4 py-3 border border-[--color-border] rounded-[4px] bg-[--color-card-background]">
                        <span className="font-mono text-sm text-[--color-warm-beige] truncate flex-1 min-w-0" title={selectedFile.name}>
                          📄 {selectedFile.name}
                          <span className="text-[--color-muted-text] ml-2 text-xs">
                            ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFile(null);
                            const inp = document.getElementById("file") as HTMLInputElement;
                            if (inp) inp.value = "";
                          }}
                          className="shrink-0 px-2 py-1 text-xs font-pixel text-[--color-error] border border-[--color-error]/40 rounded-[4px] hover:bg-[--color-error]/20 transition-colors"
                          aria-label="Remove selected file"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                  {uploadError && (
                    <div className="px-4 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-pixel">
                      {uploadError}
                    </div>
                  )}
                  <div className="sticky bottom-0 z-10 -mx-5 mt-4 border-t border-[--color-border] bg-[--color-card-background] px-5 py-3 flex items-center justify-end gap-3">
                    <Button type="button" variant="outline" size="sm" className="min-h-[44px]" onClick={() => setShowUploadModal(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      loading={uploading}
                      className="min-h-[44px]"
                      disabled={
                        uploading ||
                        !selectedFile ||
                        (isSuperAdmin &&
                          (selectedUniversityId === "" ||
                            universitiesLoading ||
                            universitiesError !== null))
                      }
                    >
                      {uploading
                        ? "Uploading…"
                        : isSuperAdmin && selectedUniversityId === ""
                          ? "Select a University First"
                          : !selectedFile
                            ? "Select a PDF First"
                            : "Upload Resource"}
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
            <Card variant="pixel" className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-md p-0 sm:max-w-lg sm:p-0 max-h-[85vh] overflow-y-auto hover:!shadow-[--shadow-pixel] hover:!translate-x-0 hover:!translate-y-0">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Edit Resource</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pb-6">
                <form onSubmit={(e) => { e.preventDefault(); handleEditSubmit(); }}>
                  <div className="space-y-4">
                    {/* Title */}
                    <div>
                      <label htmlFor="edit-title" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Title *
                      </label>
                      <input
                        id="edit-title"
                        type="text"
                        value={editForm.title}
                        onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                        required
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                      />
                    </div>

                    {/* Description */}
                    <div>
                      <label htmlFor="edit-description" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Description
                      </label>
                      <textarea
                        id="edit-description"
                        value={editForm.description}
                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                        rows={3}
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent] resize-y"
                      />
                    </div>

                    {/* Category */}
                    <div>
                      <label htmlFor="edit-category" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Category *
                      </label>
                      <select
                        id="edit-category"
                        value={editForm.category}
                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                      >
                        {Object.entries(RESOURCE_CATEGORY_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Priority */}
                    <div>
                      <label htmlFor="edit-priority" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Priority *
                      </label>
                      <select
                        id="edit-priority"
                        value={editForm.priority}
                        onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                        ))}
                      </select>
                    </div>

                    {/* Status */}
                    <div>
                      <label htmlFor="edit-status" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Status *
                      </label>
                      <select
                        id="edit-status"
                        value={editForm.status}
                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                        ))}
                      </select>
                    </div>

                    {/* Academic Year */}
                    <div>
                      <label htmlFor="edit-academic-year" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Academic Year
                      </label>
                      <input
                        id="edit-academic-year"
                        type="text"
                        value={editForm.academic_year}
                        onChange={(e) => setEditForm({ ...editForm, academic_year: e.target.value })}
                        placeholder="e.g., 2024-2025"
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                      />
                    </div>

                    {/* Exam Session */}
                    <div>
                      <label htmlFor="edit-exam-session" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Exam Session
                      </label>
                      <input
                        id="edit-exam-session"
                        type="text"
                        value={editForm.exam_session}
                        onChange={(e) => setEditForm({ ...editForm, exam_session: e.target.value })}
                        placeholder="e.g., Winter 2024"
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                      />
                    </div>

                    {/* Source */}
                    <div>
                      <label htmlFor="edit-source" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Source
                      </label>
                      <input
                        id="edit-source"
                        type="text"
                        value={editForm.source}
                        onChange={(e) => setEditForm({ ...editForm, source: e.target.value })}
                        placeholder="e.g., Faculty upload, Library archive"
                        className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                      />
                    </div>

                    {/* University (super admin only) */}
                    {isSuperAdmin && (
                      <div>
                        <label htmlFor="edit-university" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                          University *
                        </label>
                        {universitiesLoading && (
                          <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                            Loading universities…
                          </div>
                        )}
                        {!universitiesLoading && universitiesError && (
                          <div className="space-y-2">
                            <div className="px-3 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-mono">
                              {universitiesError}
                            </div>
                            <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setUniversitiesRetry((r) => r + 1)}>
                              Retry
                            </Button>
                          </div>
                        )}
                        {!universitiesLoading && !universitiesError && universities.length === 0 && (
                          <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                            No active universities found.
                          </div>
                        )}
                        {!universitiesLoading && !universitiesError && universities.length > 0 && (
                          <select
                            id="edit-university"
                            value={editForm.university_id}
                            onChange={(e) => setEditForm({ ...editForm, university_id: e.target.value })}
                            className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                          >
                            <option value="" disabled>Select a university…</option>
                            {universities.map((u) => (
                              <option key={u.id} value={u.id}>{u.name}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}

                    {/* Program */}
                    <div>
                      <label htmlFor="edit-program" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Program
                      </label>
                      {programsLoading && (
                        <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                          Loading programs…
                        </div>
                      )}
                      {!programsLoading && programsError && (
                        <div className="px-3 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-mono">
                          {programsError}
                        </div>
                      )}
                      {!programsLoading && !programsError && programs.length === 0 && (
                        <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                          No programs found for selected university.
                        </div>
                      )}
                      {!programsLoading && !programsError && programs.length > 0 && (
                        <select
                          id="edit-program"
                          value={editForm.program_id}
                          onChange={(e) => setEditForm({ ...editForm, program_id: e.target.value })}
                          className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                        >
                          <option value="" disabled>Select a program…</option>
                          {programs.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Semester */}
                    <div>
                      <label htmlFor="edit-semester" className="block font-pixel text-[--color-warm-beige] text-xs sm:text-sm mb-1">
                        Semester
                      </label>
                      {semestersLoading && (
                        <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                          Loading semesters…
                        </div>
                      )}
                      {!semestersLoading && semestersError && (
                        <div className="px-3 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-mono">
                          {semestersError}
                        </div>
                      )}
                      {!semestersLoading && !semestersError && semesters.length === 0 && (
                        <div className="px-3 py-2 rounded-[4px] border border-[--color-border] bg-[--color-background] font-mono text-xs text-[--color-muted-text]">
                          No semesters found for selected university + program.
                        </div>
                      )}
                      {!semestersLoading && !semestersError && semesters.length > 0 && (
                        <select
                          id="edit-semester"
                          value={editForm.semester_id}
                          onChange={(e) => setEditForm({ ...editForm, semester_id: e.target.value })}
                          className="w-full px-3 py-2 bg-[--color-background] border border-[--color-border] rounded-[4px] text-[--color-warm-beige] font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[--color-primary-accent]"
                        >
                          <option value="" disabled>Select a semester…</option>
                          {semesters.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      )}
                    </div>

                    {updateError && (
                      <div className="px-4 py-2 rounded-[4px] bg-[--color-error]/20 border border-[--color-error]/40 text-[--color-error] text-xs font-pixel">
                        {updateError}
                      </div>
                    )}

                    <div className="flex justify-end gap-3 pt-4">
                      <Button type="button" variant="outline" size="sm" onClick={() => { setShowEditModal(false); setEditingResource(null); }}>
                        Cancel
                      </Button>
                      <Button type="submit" loading={updating} size="sm" disabled={updating}>
                        {updating ? "Saving…" : "Save Changes"}
                      </Button>
                    </div>
                  </div>
                </form>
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
          <Card variant="pixel" className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-md p-0 sm:max-w-lg sm:p-0 max-h-[85vh] overflow-y-auto hover:!shadow-[--shadow-pixel] hover:!translate-x-0 hover:!translate-y-0">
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
          Role: {role} {universityId ? `• University: ${universityId}` : ""}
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