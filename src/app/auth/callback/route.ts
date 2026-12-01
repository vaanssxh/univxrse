import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");

  // Handle OAuth errors from provider
  if (error) {
    console.error("OAuth error:", error, errorDescription);
    const errorUrl = new URL("/auth/error", request.url);
    errorUrl.searchParams.set("error", error);
    if (errorDescription) {
      errorUrl.searchParams.set("error_description", errorDescription);
    }
    return NextResponse.redirect(errorUrl);
  }

  if (!code) {
    // No code - redirect to home with error (no /auth/signin route exists yet)
    const homeUrl = new URL("/", request.url);
    homeUrl.searchParams.set("error", "missing_code");
    return NextResponse.redirect(homeUrl);
  }

  const supabase = await createClient();

  // Exchange the auth code for a session
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    console.error("Code exchange error:", exchangeError);
    const errorUrl = new URL("/auth/error", request.url);
    errorUrl.searchParams.set("error", "exchange_failed");
    errorUrl.searchParams.set("error_description", "Failed to complete sign-in. Please try again.");
    return NextResponse.redirect(errorUrl);
  }

  // Validate next param — allow /modules and sub-paths only
  const allowedPrefixes = ["/modules", "/profile", "/uniadmin", "/unistudy-resources", "/unitimetable", "/unicalendar"];
  if (!allowedPrefixes.some(p => next === p || next.startsWith(p + "/")) && next !== "/") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.redirect(new URL(next, request.url));
}