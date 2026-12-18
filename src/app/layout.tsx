import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ServiceWorker } from "@/components/service-worker";
import { PREFS_BOOT_SCRIPT } from "@/lib/client/store";
import "./globals.css";

// Fonts are served from app/fonts (the exact latin woff2 files the live site
// served from Google Fonts, OFL licences beside them) instead of being fetched
// from Google at build time: from the Frankfurt build server Google sometimes
// answers with URLs next/font/google cannot parse, and the deploy fails (order
// o1272, as the website in o1271). CSS reaches them only through the --font-*
// variables; do not add `declarations: font-family` (see MenuWise), which
// breaks that.
const inter = localFont({
  src: [
    { path: "./fonts/inter-latin.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});
const interTight = localFont({
  src: [
    { path: "./fonts/inter-tight-latin.woff2", weight: "600", style: "normal" },
    { path: "./fonts/inter-tight-latin.woff2", weight: "700", style: "normal" },
    { path: "./fonts/inter-tight-latin.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-inter-tight",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "AI Tutor", template: "%s · AI Tutor" },
  description: "A tutor for every school subject that gives hints, not answers. Built by Statotech Systems on NVIDIA Nemotron models.",
  applicationName: "AI Tutor",
};

export const viewport: Viewport = {
  themeColor: "#143466", // --st-navy (meta tags cannot read CSS variables)
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${interTight.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 btn">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-10 py-6 sm:py-8 flex-1">
          {children}
        </main>
        <SiteFooter />
        <ServiceWorker />
      </body>
    </html>
  );
}
