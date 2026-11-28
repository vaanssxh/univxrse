"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Suspense } from "react";

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error") ?? "unknown_error";
  const errorDescription = searchParams.get("error_description");

  const errorMessages: Record<string, string> = {
    missing_code: "No authorization code received. Please try signing in again.",
    exchange_failed: "Failed to complete sign-in. Please try again.",
    access_denied: "Sign-in was cancelled or access was denied.",
    server_error: "An error occurred on the authentication server. Please try again later.",
    unknown_error: "An unexpected error occurred during sign-in.",
  };

  const message = errorMessages[error] ?? errorMessages.unknown_error;

  return (
    <main className="min-h-screen bg-[--color-background] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="text-[--color-error] font-pixel text-4xl sm:text-6xl mb-6">
          Auth Error
        </div>
        <h1 className="font-sans text-[--color-warm-beige] text-2xl sm:text-3xl mb-4">
          Sign-in Failed
        </h1>
        <p className="text-[--color-muted-text] mb-8 leading-relaxed">
          {message}
          {errorDescription && <span className="block mt-2 text-sm font-mono text-[--color-muted-text]/70">{errorDescription}</span>}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="primary" size="lg" onClick={() => window.history.back()}>
            Try Again
          </Button>
          <Link href="/">
            <Button variant="ghost" size="lg">
              Go Home
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function AuthErrorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[--color-background] flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-4 border-[--color-primary-accent] border-t-transparent" aria-label="Loading" /></div>}>
      <AuthErrorContent />
    </Suspense>
  );
}