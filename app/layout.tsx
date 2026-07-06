import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pakhelper.vercel.app"),
  title: "PakHelper AI — Jobs, Forms, CV — Pakistan",
  description: "Jobs dhundo, forms bharo, CV banao — sab AI se",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "PakHelper AI — Jobs, Forms, CV — Pakistan",
    description: "Jobs dhundo, forms bharo, CV banao — sab AI se",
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
    title: "PakHelper AI — Jobs, Forms, CV — Pakistan",
    description: "Jobs dhundo, forms bharo, CV banao — sab AI se",
    images: ["/icon-512.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0D9488",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col bg-navy text-slate-100 transition-colors duration-300 selection:bg-teal-500/30 selection:text-white`}
      >
        {/* Subtle dot pattern overlay */}
        <div
          className="fixed inset-0 pointer-events-none z-0 opacity-[0.025]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.4) 1px, transparent 0)`,
            backgroundSize: "32px 32px",
          }}
        />
        {children}
      </body>
    </html>
  );
}
