"use client";

import { useEffect } from "react";
import { Card } from "@/components/ui/Card";

export default function TermsPage() {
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
              Terms of Service
            </h2>
            <p className="text-[--color-muted-text] text-lg mb-8">
              Last updated: November 2026
            </p>

            <div className="space-y-6 text-left">
              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Acceptance of Terms
              </h3>
              <p className="text-[--color-muted-text] mb-4">
                By accessing or using Univxrse, you agree to be bound by these Terms
                of Service. If you disagree with any part of these terms, you may
                not access the service.
              </p>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Use of the Service
              </h3>
              <ul className="list-disc list-inside text-[--color-muted-text] space-y-2">
                <li>
                  You must be a student or affiliate of a participating university
                </li>
                <li>
                  You must be at least 13 years of age to use the service
                </li>
                <li>
                  You are responsible for maintaining the security of your account
                </li>
                <li>
                  You may not use the service for any illegal or unauthorized purpose
                </li>
              </ul>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                User Generated Content
              </h3>
              <ul className="list-disc list-inside text-[--color-muted-text] space-y-2">
                <li>
                  You retain ownership of content you submit to Univxrse
                </li>
                <li>
                  By submitting content, you grant us a license to display and
                  distribute it across the platform
                </li>
                <li>
                  You are responsible for the accuracy and appropriateness of your
                  content
                </li>
              </ul>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Intellectual Property
              </h3>
              <p className="text-[--color-muted-text] mb-4">
                Univxrse and its original content, features, and functionality are
                owned by Univxrse and are protected by international copyright,
                trademark, patent, trade secret and other intellectual property
                laws.
              </p>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Termination
              </h3>
              <ul className="list-disc list-inside text-[--color-muted-text] space-y-2">
                <li>
                  We may terminate or suspend your account at our discretion, without
                  prior notice, for conduct that we believe violates these Terms or
                  is harmful to other users or the service
                </li>
                <li>
                  Upon termination, your right to use the Service will immediately
                  cease
                </li>
              </ul>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Limitation of Liability
              </h3>
              <p className="text-[--color-muted-text] mb-4">
                To the maximum extent permitted by law, Univxrse and its directors,
                employees, affiliates, partners, licensors, and suppliers shall not
                be liable for any indirect, incidental, special, consequential or
                punitive damages, including without limitation loss of profits,
                data, or other intangible losses, resulting from your use of the
                Service or inability to use the Service.
              </p>

              <h3 className="font-pixel text-[--color-warm-beige] text-base mb-3">
                Changes to These Terms
              </h3>
              <p className="text-[--color-muted-text]">
                We may modify these Terms of Service from time to time. We will
                notify users of any changes by posting the new Terms on this page.
                Your continued use of the Service after any such changes constitutes
                your acceptance of the new Terms.
              </p>
            </div>

            <div className="mt-8 pt-8 border-t border-[--color-border] text-center">
              <p className="text-[--color-muted-text] text-sm">
                Contact us at <a href="mailto:legal@univxrse.com" className="link-base">
                  legal@univxrse.com
                </a> with any questions.
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}