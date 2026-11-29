"use client";

import { useEffect } from "react";
import { Card } from "@/components/ui/Card";

export default function PrivacyPage() {
  useEffect(() => {
    // Redirect if not signed in (optional — uncomment if you want auth gating)
    // const { data: { session } } = await supabase.auth.getSession();
    // if (!session) redirect("/");
  }, []);

  return (
    <div className="min-h-screen bg-[--color-background] pt-16">
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-3xl mx-auto">
          <Card variant="pixel" padding="lg" className="text-center">
            <h2 className="font-pixel text-[--color-warm-beige] text-3xl sm:text-4xl md:text-5xl leading-tight mb-4">
              Privacy Policy
            </h2>
            <p className="text-[--color-muted-text] text-lg mb-8">
              Last updated: November 2026
            </p>

            <div className="space-y-6 text-left">
              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Information We Collect
              </h3>
              <ul className="list-disc list-inside text-[--color-muted-text] space-y-2">
                <li>
                  Personal information (name, email) when you sign in via Google OAuth
                </li>
                <li>
                  Profile data you choose to provide (bio, avatar, username)
                </li>
                <li>
                  University and program information for module matching
                </li>
              </ul>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                How We Use Your Information
              </h3>
              <ul className="list-disc list-inside text-[--color-muted-text] space-y-2">
                <li>
                  To personalize your experience across the Univxrse ecosystem
                </li>
                <li>
                  To match you with relevant modules and opportunities
                </li>
                <li>
                  To enable university-specific features and connections
                </li>
              </ul>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Data Sharing And Disclosure
              </h3>
              <ul className="list-disc list-inside text-[--color-muted-text] space-y-2">
                <li>
                  We do not sell your personal data to third parties
                </li>
                <li>
                  We may share information with Supabase for authentication purposes
                </li>
                <li>
                  We may disclose data if required by law or to protect rights
                </li>
              </ul>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Your Rights
              </h3>
              <ul className="list-disc list-inside text-[--color-muted-text] space-y-2">
                <li>
                  You may request access to your data
                </li>
                <li>
                  You may request correction of inaccurate information
                </li>
                <li>
                  You may request deletion of your account
                </li>
              </ul>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Cookies
              </h3>
              <p className="text-[--color-muted-text] mb-4">
                We use essential cookies for authentication and session management.
                Analytics cookies are used to understand how the site is used and
                improve the experience.
              </p>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Changes to This Policy
              </h3>
              <p className="text-[--color-muted-text]">
                We may update this Privacy Policy from time to time. We will notify
                users of significant changes by posting the new policy on this page.
              </p>
            </div>

            <div className="mt-8 pt-8 border-t border-[--color-border] text-center">
              <p className="text-[--color-muted-text] text-sm">
                Contact us at <a href="mailto:privacy@univxrse.com" className="link-base">
                  privacy@univxrse.com
                </a> with any questions.
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}