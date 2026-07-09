"use client";

import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import CVBuilder from "@/components/CVBuilder";
import { useAuthGuard } from "@/lib/use-auth-guard";

export default function CVPage() {
  const { isChecking } = useAuthGuard();

  if (isChecking) {
    return (
      <div className="min-h-dvh bg-navy-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-teal-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-navy-950 bg-[#0a1022]">
      <header className="sticky top-0 z-10 border-b border-slate-800/70 bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3">
          <Link
            href="/"
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-800/70 transition-colors text-slate-300 hover:text-white"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
              CV Banao <span aria-hidden>📄</span>
            </h1>
            <p className="text-xs text-slate-400">4 steps mein professional CV banao</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <CVBuilder />
      </main>
    </div>
  );
}
