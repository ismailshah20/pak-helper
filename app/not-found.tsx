import Link from "next/link";
import { Sparkles, Home, LayoutDashboard } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-background flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      <div className="absolute top-1/4 -left-40 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-40 w-[400px] h-[400px] bg-success/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed inset-0 pointer-events-none z-0 opacity-[0.015]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)`,
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md">
        <Link href="/" className="flex items-center gap-2.5 mb-10 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary-hover flex items-center justify-center shadow-lg shadow-primary/25">
            <Sparkles className="h-4 w-4 text-white transition-transform group-hover:scale-110 duration-300" />
          </div>
          <span className="text-lg font-extrabold text-white tracking-tight">PakHelper</span>
        </Link>

        <div className="relative mb-8">
          <div className="text-[120px] sm:text-[160px] font-extrabold leading-none tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-primary/40 to-blue-500/10 select-none">
            404
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center backdrop-blur-sm">
              <span className="text-4xl">🔍</span>
            </div>
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-white mb-2">
          This Page Wasn&apos;t Found 😕
        </h1>
        <p className="text-caption text-[#94A3B8] mb-8 leading-relaxed max-w-sm">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="btn-primary">
            <Home className="w-4 h-4" />
            Home Page
          </Link>
          <Link href="/dashboard" className="btn-secondary">
            <LayoutDashboard className="w-4 h-4" />
            Dashboard
          </Link>
        </div>

        <div className="mt-10 pt-8 border-t border-[rgba(255,255,255,0.06)] w-full max-w-xs">
          <p className="text-[11px] text-[#475569] font-semibold mb-3 uppercase tracking-wider">Try searching instead</p>
          <div className="flex flex-wrap justify-center gap-2">
            {[
              { href: "/jobs", label: "Jobs" },
              { href: "/chat", label: "AI Chat" },
              { href: "/cv", label: "CV Builder" },
              { href: "/applications", label: "Applications" },
            ].map((link) => (
              <Link key={link.href} href={link.href} className="text-xs font-medium text-primary hover:text-blue-300 underline underline-offset-2 transition-colors">
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
