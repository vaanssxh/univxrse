import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans, JetBrains_Mono, Press_Start_2P, VT323 } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const pressStart2P = Press_Start_2P({
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
  weight: ["400"],
});

const vt323 = VT323({
  subsets: ["latin"],
  variable: "--font-pixel-fallback",
  display: "swap",
  weight: ["400"],
});

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

// metadataBase for resolving social open graph / twitter images
// Uses env var with localhost fallback for development
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Univxrse — Student Ecosystem",
    template: "%s | Univxrse",
  },
  description: "Univxrse — A modern, multi-university student ecosystem. UniHome, UniVault, UniCalendar, and more.",
  keywords: ["university", "student", "ecosystem", "education", "campus", "JG University", "Ahmedabad"],
  authors: [{ name: "Univxrse Team" }],
  creator: "Univxrse",
  publisher: "Univxrse",
  robots: "index, follow",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://univxrse.com",
    siteName: "Univxrse",
    title: "Univxrse — Student Ecosystem",
    description: "A modern, multi-university student ecosystem for JG University and beyond.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Univxrse — Student Ecosystem",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Univxrse — Student Ecosystem",
    description: "A modern, multi-university student ecosystem.",
    images: ["/og-image.png"],
  },
  verification: {
    google: "google-site-verification-code",
  },
};

export const viewport: Viewport = {
  themeColor: "#F5EBDD",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${dmSans.variable} ${jetbrainsMono.variable} ${pressStart2P.variable} ${vt323.variable} ${bricolageGrotesque.variable} h-full antialiased`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full flex flex-col">
        <Header />
        {/* Header is `fixed` (out of flow). Reserving its 64px height here — one
            source of truth for header clearance — is what page containers rely on,
            instead of each page padding itself or negative-margin/z-index hacks. */}
        <main className="flex-1 pt-16">{children}</main>
        <Footer />
      </body>
    </html>
  );
}