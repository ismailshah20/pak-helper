import type { Metadata, Viewport } from "next";
import ErrorBoundary from "@/components/ErrorBoundary";
import FloatingAIButton from "@/components/FloatingAIButton";
import MobileBottomNav from "@/components/MobileBottomNav";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { CursorEffect } from "@/components/CursorEffect";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://pakhelper.vercel.app"),
  title: "PakHelper AI — Premium AI Assistant for Pakistan",
  description: "Jobs, Forms, CV, Admissions — AI-powered assistant for Pakistan. CNIC renewal, job applications, university forms, and more.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "PakHelper AI — Premium AI Assistant",
    description: "Jobs, Forms, CV, Admissions — AI-powered assistant for Pakistan.",
    siteName: "PakHelper AI",
    locale: "en_PK",
    type: "website",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "PakHelper AI",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PakHelper AI — Premium AI Assistant",
    description: "Jobs, Forms, CV, Admissions — AI-powered assistant for Pakistan.",
    images: ["/icon-512.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#7C3AED",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen flex flex-col bg-background text-white transition-colors duration-300 selection:bg-primary/30 selection:text-white">
        {/* Premium animated background system */}
        <AnimatedBackground />

        {/* Custom cursor */}
        <CursorEffect />
        <ErrorBoundary>
          <ToastProvider>
            {/* Main content with safe area spacing */}
            <div className="main-content min-h-screen">
              {children}
            </div>

            {/* Mobile bottom navigation (hidden on desktop) */}
            <MobileBottomNav />

            {/* Floating AI assistant button */}
            <FloatingAIButton />
          </ToastProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
