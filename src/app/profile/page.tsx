"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { ProfileCard } from "@/components/profile/ProfileCard";

export interface ProfileData {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [supabase] = useState(() => createClient());
  const router = useRouter();

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
          router.push(`/?next=/profile`);
          return;
        }

        // Development-only debug logging for RLS/Permission errors
        if (process.env.NODE_ENV === "development") {
          console.log("[ProfilePage] Attempting to fetch profile for user:", user.id);
          console.log("[ProfilePage] Profile table structure expected columns: id, full_name, username, avatar_url, bio, created_at, updated_at");
        }

        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        // Store development debug info for later display
        if (process.env.NODE_ENV === "development") {
          console.log("[ProfilePage] Profile fetch attempt:", {
            userId: user.id,
            hasProfileData: !!profileData,
            profileError: profileError ? {
              code: profileError.code,
              message: profileError.message,
              hint: profileError.hint,
              details: profileError.details,
            } : null,
          });
        }

        if (profileError) {
          // Development-only debug logging to distinguish error types
          if (process.env.NODE_ENV === "development") {
            console.error("[ProfilePage] Profile query error:", {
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
          console.error("[ProfilePage] Unexpected error:", err);
        }
        setError("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [supabase, router]);

  const handleEdit = () => {
    router.push("/profile/edit");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[--color-background] pt-16">
        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-2xl mx-auto">
            <div className="animate-spin w-8 h-8 border-4 border-[--color-primary-accent] border-t-transparent rounded-full mx-auto mb-4" aria-hidden="true" />
            <p className="text-[--color-muted-text]">Loading profile...</p>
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
            <p className="text-[--color-error]">{error ?? "Profile not found"}</p>
            <Link href="/" className="inline-flex items-center gap-2 text-[--color-primary-accent] hover:underline mt-4">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to Home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[--color-background] pt-16">
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-2">
            Your Profile
          </h1>
          <p className="text-[--color-muted-text] text-lg">
            Manage your public profile and see your contributions.
          </p>
        </div>

        <ProfileCard
          profile={profile}
          isOwnProfile={true}
          onEdit={handleEdit}
        />
      </main>
    </div>
  );
}