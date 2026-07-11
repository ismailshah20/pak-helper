"use client";

import { Component, type ReactNode } from "react";
import Link from "next/link";
import { logger } from "@/lib/logger";
import { Sparkles, RotateCcw, RefreshCw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode | ((error: Error, reset: () => void) => ReactNode);
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error("[ErrorBoundary] Caught an error:", error);
    logger.error("[ErrorBoundary] Component stack:", errorInfo.componentStack);
  }

  handleReset = () => this.setState({ hasError: false, error: null });
  handleReload = () => { if (typeof window !== "undefined") window.location.reload(); };

  render() {
    if (this.state.hasError) {
      const error = this.state.error;
      if (this.props.fallback) {
        if (typeof this.props.fallback === "function") return this.props.fallback(error!, this.handleReset);
        return this.props.fallback;
      }

      return (
        <div className="min-h-dvh bg-background flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
          <div className="absolute top-1/3 -left-40 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute bottom-1/3 -right-40 w-[400px] h-[400px] bg-success/5 rounded-full blur-[120px] pointer-events-none" />
          <div className="fixed inset-0 pointer-events-none z-0 opacity-[0.015]"
            style={{ backgroundImage: `linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)`, backgroundSize: "48px 48px" }}
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-md">
            <div className="w-20 h-20 rounded-xl bg-danger/15 border border-danger/30 flex items-center justify-center mb-6">
              <span className="text-4xl">⚡</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">Something Went Wrong! 😬</h1>
            <p className="text-caption text-[#94A3B8] mb-2 leading-relaxed">This section couldn&apos;t load. Don&apos;t worry — everything else is fine!</p>
            <p className="text-xs text-[#64748B] mb-8 font-mono bg-card/40 border border-[rgba(255,255,255,0.08)] rounded-xl px-4 py-2.5 max-w-sm w-full truncate">
              {error?.message || "Unknown error"}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={this.handleReset} className="btn-primary">
                <RotateCcw className="w-4 h-4" />Try Again
              </button>
              <button type="button" onClick={this.handleReload} className="btn-secondary">
                <RefreshCw className="w-4 h-4" />Reload Page
              </button>
            </div>

            <div className="flex items-center gap-4 mt-8 text-xs text-[#64748B]">
              <Link href="/" className="text-primary hover:text-blue-300 font-semibold underline underline-offset-2">Home Page</Link>
              <span className="text-[rgba(255,255,255,0.08)]">·</span>
              <Link href="/dashboard" className="text-primary hover:text-blue-300 font-semibold underline underline-offset-2">Dashboard</Link>
              <span className="text-[rgba(255,255,255,0.08)]">·</span>
              <Link href="/chat" className="text-primary hover:text-blue-300 font-semibold underline underline-offset-2">Chat</Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
