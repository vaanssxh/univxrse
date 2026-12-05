"use client";

import { useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";

// Environment-specific OAuth origins (must match Supabase Auth → Redirect URLs).
const LOCAL_ORIGIN = "http://localhost:3000";
const PRODUCTION_ORIGIN = "https://univxrse.vercel.app";

/**
 * Resolve the absolute origin to send to the Supabase OAuth callback.
 *
 * - Production host → production origin.
 * - localhost / 127.0.0.1 → local origin (never production).
 * - Other origins are only honored when explicitly configured via
 *   NEXT_PUBLIC_DEV_ORIGINS (comma-separated), which mirrors
 *   `allowedDevOrigins` in next.config.ts. Unverified origins fall back
 *   to the local origin — a misconfiguration must never redirect
 *   sign-ins to the production domain.
 */
function resolveOAuthBaseOrigin(): string {
  if (typeof window === "undefined") return PRODUCTION_ORIGIN;

  const host = window.location.hostname;
  if (host === "univxrse.vercel.app") {
    return PRODUCTION_ORIGIN;
  }
  if (host === "localhost" || host === "127.0.0.1") {
    return LOCAL_ORIGIN;
  }

  const configured = (process.env.NEXT_PUBLIC_DEV_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  const currentOrigin = window.location.origin;
  if (configured.length > 0 && configured.includes(currentOrigin)) {
    return currentOrigin;
  }
  // LAN/unconfigured origins: fall back to local, never production.
  return LOCAL_ORIGIN;
}

const googleIcon = (
  <svg
    className="w-5 h-5"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fill="currentColor"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="currentColor"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="currentColor"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="currentColor"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export function GoogleSignInButton({
  variant = "primary",
  size = "md",
  className,
  redirectTo,
  fullWidth = false,
  children,
}: {
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  redirectTo?: string;
  fullWidth?: boolean;
  children?: ReactNode;
}) {
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    setLoading(true);

    const supabase = createClient();
    const origin = resolveOAuthBaseOrigin();
    // Always construct an absolute redirect URL
    const redirectUrl = redirectTo
      ? `${origin}${redirectTo}`
      : `${origin}/auth/callback`;

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectUrl,
      },
    });

    if (oauthError) {
      setLoading(false);
      return;
    }
    // Note: On success, the browser will redirect to Google OAuth.
    // The loading state will reset when the user returns (or if they don't).
  };

  const defaultChildren = (
    <>
      {loading ? "Signing in..." : "Continue with Google"}
    </>
  );

  return (
    <Button
      variant={variant}
      size={size}
      loading={loading}
      disabled={loading}
      className={className}
      onClick={handleSignIn}
      fullWidth={fullWidth}
      leftIcon={children ? undefined : googleIcon}
    >
      {children ?? defaultChildren}
    </Button>
  );
}