"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { GoogleSignInButton } from "@/components/ui/GoogleSignInButton";
import { createClient } from "@/lib/supabase/client";
import { siteConfig } from "@/config/site";

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [session, setSession] = useState<{ user: { email?: string } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [supabase] = useState(() => createClient());

  useEffect(() => {
    // Initial session check
    const getInitialSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      setLoading(false);
    };
    getInitialSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    // Navigation will update via onAuthStateChange
    // Close mobile menu if open
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (loading) {
    return (
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-[200] transition-all duration-200",
          scrolled
            ? "bg-[--color-background]/95 backdrop-blur-sm border-b border-[--color-border] shadow-[--shadow-md]"
            : "bg-transparent"
        )}
        role="banner"
      >
        <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
          <div className="flex h-16 items-center justify-between">
            <Link
              href="/"
              className="flex items-center gap-2 font-pixel text-[--color-warm-beige] text-xl leading-none hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background] rounded-[2px]"
              aria-label="Univxrse Home"
            >
              <Image
                src="/logo.png"
                alt="Univxrse Logo"
                width={32}
                height={32}
                className="rounded-[4px]"
              />
              <span className="font-pixel text-[--color-warm-beige] text-xl leading-none hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background] rounded-[2px]">
                <span className="text-[--color-primary-accent]">UNIV</span>
                <span className="text-[--color-warm-beige]">XRSE</span>
              </span>
            </Link>
            <div className="hidden md:flex md:items-center md:gap-3">
              <div className="h-8 w-24 animate-pulse bg-[--color-card-background] rounded-[4px]" aria-hidden="true" />
              <div className="h-8 w-28 animate-pulse bg-[--color-card-background] rounded-[4px]" aria-hidden="true" />
              <div className="h-8 w-24 animate-pulse bg-[--color-card-background] rounded-[4px]" aria-hidden="true" />
            </div>
            <button
              type="button"
              className="md:hidden p-2 rounded-[4px] text-[--color-muted-text]"
              aria-label="Menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </nav>
      </header>
    );
  }

  const isSignedIn = !!session?.user;

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-[200] transition-all duration-200",
        scrolled
          ? "bg-[--color-background]/95 backdrop-blur-sm border-b border-[--color-border] shadow-[--shadow-md]"
          : "bg-transparent"
      )}
      role="banner"
    >
      <nav
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="flex items-center gap-2 font-pixel text-[--color-warm-beige] text-xl leading-none hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background] rounded-[2px]"
              aria-label="Univxrse Home"
            >
              <Image
                src="/logo.png"
                alt="Univxrse Logo"
                width={32}
                height={32}
                className="rounded-[4px]"
              />
              <span className="font-pixel text-[--color-warm-beige] text-xl leading-none hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background] rounded-[2px]">
                <span className="text-[--color-primary-accent]">UNIV</span>
                <span className="text-[--color-warm-beige]">XRSE</span>
              </span>
              <span className="hidden sm:inline-block w-px h-6 bg-[--color-border] mx-1" aria-hidden="true" />
              <span className="font-sans text-xs text-[--color-muted-text] uppercase tracking-widest">Student Ecosystem</span>
            </Link>

            <div className="hidden md:flex md:items-center md:gap-1">
              {siteConfig.navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-3 py-2 text-sm font-medium text-[--color-muted-text] hover:text-[--color-warm-beige] transition-colors rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="hidden md:flex md:items-center md:gap-3">
            <Link href="/modules">
              <Button variant="ghost" size="sm">
                Explore Modules
              </Button>
            </Link>
            {isSignedIn ? (
              <>
                <Link href="/modules">
                  <Button variant="secondary" size="sm">
                    Dashboard
                  </Button>
                </Link>
                <Link href="/profile">
                  <Button variant="secondary" size="sm">
                    Profile
                  </Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={handleSignOut}>
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <GoogleSignInButton variant="secondary" size="sm" redirectTo="/auth/callback?next=/modules" />
                <GoogleSignInButton variant="primary" size="sm" redirectTo="/auth/callback?next=/modules">
                  Get Started
                </GoogleSignInButton>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden p-2 rounded-[4px] text-[--color-muted-text] hover:text-[--color-warm-beige] hover:bg-[--color-card-background] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        <div
          id="mobile-menu"
          className={cn(
            "md:hidden overflow-hidden transition-all duration-200 ease-in-out border-t border-[--color-border] bg-[--color-background]",
            mobileMenuOpen ? "max-h-96 opacity-100 pb-4" : "max-h-0 opacity-0"
          )}
          role="navigation"
          aria-label="Mobile navigation"
        >
          <div className="pt-4 px-2 space-y-1">
            {siteConfig.navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block px-3 py-2.5 text-base font-medium text-[--color-muted-text] hover:text-[--color-warm-beige] hover:bg-[--color-card-background] rounded-[4px] transition-all"
                onClick={() => setMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Persistent mobile action bar — always visible below nav links */}
          <div className="mt-3 pt-3 border-t border-[--color-border] flex flex-col gap-2 px-2">
            {isSignedIn ? (
              <>
                <Link href="/modules" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="secondary" size="md" fullWidth>
                    Dashboard
                  </Button>
                </Link>
                <Link href="/profile" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="secondary" size="md" fullWidth>
                    Profile
                  </Button>
                </Link>
                <Button variant="ghost" size="md" fullWidth onClick={handleSignOut}>
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <GoogleSignInButton variant="secondary" size="md" fullWidth redirectTo="/auth/callback?next=/modules" className="w-full" />
                <GoogleSignInButton variant="primary" size="md" fullWidth redirectTo="/auth/callback?next=/modules" className="w-full">
                  Get Started
                </GoogleSignInButton>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}