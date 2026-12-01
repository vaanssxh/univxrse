"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ProfileForm, ProfileFormData } from "@/components/profile/ProfileForm";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { Card } from "@/components/ui/Card";

export default function ProfileEditPage() {
  const [profile, setProfile] = useState<{
    id: string;
    full_name: string | null;
    username: string | null;
    avatar_url: string | null;
    bio: string | null;
    created_at: string;
    updated_at: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supabase] = useState(() => createClient());
  const router = useRouter();
  const authSubscriptionRef = useRef<{ destroy: () => void } | null>(null);

  // Subscribe to auth state changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === "SIGNED_OUT") {
          // Immediately clear profile data and form state on sign-out
          setProfile(null);
          setError(null);
          // Redirect to homepage
          router.push("/");
        }
      }
    );
    authSubscriptionRef.current = { destroy: subscription.unsubscribe.bind(subscription) };
  }, [supabase, router]);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
          router.push(`/?next=/profile/edit`);
          return;
        }

        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        if (profileError) {
          // Development-only debug logging to distinguish error types
          if (process.env.NODE_ENV === "development") {
            console.error("[ProfileEditPage] Profile query error:", {
              code: profileError.code,
              message: profileError.message,
              details: profileError.details,
              hint: profileError.hint,
              userId: user.id,
            });
          }

          // Distinguish between "no rows found" vs other errors
          if (profileError.code === "PGRST116") {
            setError("Profile not found");
          } else {
            setError("Failed to load profile. Please try again.");
          }
          return;
        }

        setProfile(profileData);
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.error("[ProfileEditPage] Unexpected error:", err);
        }
        setError("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [supabase, router]);

  const handleEdit = () => {
    setEditing(true);
  };

  const handleSave = () => {
    setEditing(false);
  };

  const handleCancel = () => {
    setEditing(false);
  };

  // Clean up auth subscription on unmount
  useEffect(() => {
    return () => {
      if (authSubscriptionRef.current?.destroy) {
        authSubscriptionRef.current.destroy();
      }
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[--color-background] pt-16">
        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-2xl mx-auto">
            <Card variant="pixel" padding="lg">
              <div className="animate-spin w-8 h-8 border-4 border-[--color-primary-accent] border-t-transparent rounded-full mx-auto mb-4" aria-hidden="true" />
              <p className="text-[--color-muted-text]">Loading profile...</p>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-[--color-background] pt-16">
        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-2xl mx-auto">
            <Card variant="pixel" padding="lg">
              <svg className="w-12 h-12 text-[--color-error] mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <h2 className="font-pixel text-[--color-warm-beige] text-xl mb-2">Unable to Load Profile</h2>
              <p className="text-[--color-muted-text] mb-6">{error ?? "Profile not found"}</p>
              <Link href="/profile" className="inline-flex items-center gap-2 text-[--color-primary-accent] hover:underline">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to Profile
              </Link>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const formData: ProfileFormData = {
    full_name: profile.full_name ?? "",
    username: profile.username ?? "",
    bio: profile.bio ?? "",
  };

  return (
    <div className="min-h-screen bg-[--color-background] pt-16">
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-2">
            {editing ? "Edit Profile" : "Your Profile"}
          </h1>
          <p className="text-[--color-muted-text] text-lg">
            {editing
              ? "Update your public profile information."
              : "Manage your public profile and see your contributions."}
          </p>
        </div>

        {!editing ? (
          <ProfileCard
            profile={profile}
            isOwnProfile={true}
            onEdit={handleEdit}
          />
        ) : (
          <ProfileForm
            initialData={formData}
            avatarUrl={profile.avatar_url}
            onSuccess={handleSave}
            onCancel={handleCancel}
          />
        )}
      </main>
    </div>
  );
}