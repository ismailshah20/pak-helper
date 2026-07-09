"use client";

import { Suspense, useState, FormEvent } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  KeyRound,
} from "lucide-react";

// ─── Floating Orb ────────────────────────────────────────────────────────────

function FloatingOrb({ className = "" }: { className?: string }) {
  return (
    <div
      className={`absolute rounded-full blur-3xl pointer-events-none ${className}`}
      style={{
        animation: `float ${3 + Math.random() * 2}s ease-in-out infinite`,
        animationDelay: `${Math.random() * 2}s`,
      }}
    />
  );
}

// ─── Password Input ──────────────────────────────────────────────────────────

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-slate-300 uppercase tracking-wider"
      >
        {label}
      </label>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Lock className="w-4 h-4 text-slate-500" />
        </div>
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="new-password"
          className={`w-full rounded-xl border bg-navy-950/60 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-600 outline-none transition-all duration-200 ${
            error
              ? "border-rose-500/50 focus:border-rose-400 focus:ring-1 focus:ring-rose-400/30"
              : "border-slate-700/80 focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30"
          }`}
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
          tabIndex={-1}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-1 text-[11px] text-rose-400"
        >
          <AlertCircle className="w-3 h-3" />
          {error}
        </motion.p>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// INNER COMPONENT (needs Suspense for useSearchParams)
// ═══════════════════════════════════════════════════════════════════════════════

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Missing reset token. Please use the link from your email.");
      return;
    }

    if (!newPassword) {
      setError("Password is required");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }

      setSuccess(true);

      // Redirect to login after a brief moment
      setTimeout(() => router.push("/login"), 2500);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  // ── Token missing state ──────────────────────────────────────────────
  if (!token) {
    return (
      <div className="min-h-screen bg-navy flex flex-col relative overflow-hidden">
        <FloatingOrb className="top-40 -left-40 w-[500px] h-[500px] bg-teal-500/5" />
        <div className="relative z-10 flex-1 flex items-center justify-center px-4">
          <div className="max-w-md text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7 text-amber-400" />
            </div>
            <h1 className="text-xl font-extrabold text-white">Invalid Reset Link</h1>
            <p className="text-xs text-slate-400">
              This reset link is missing the required token. Please request a new
              password reset link.
            </p>
            <Link
              href="/forgot-password"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold px-6 py-2.5 transition-all active:scale-95"
            >
              Request New Link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy flex flex-col relative overflow-hidden">
      {/* Background orbs */}
      <FloatingOrb className="top-40 -left-40 w-[500px] h-[500px] bg-teal-500/5" />
      <FloatingOrb className="bottom-20 -right-40 w-[400px] h-[400px] bg-emerald-500/5" />

      {/* Dot pattern overlay */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-[0.025]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.4) 1px, transparent 0)`,
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          {/* ── Logo / Back link ──────────────────────────────────────── */}
          <div className="flex items-center justify-between mb-8">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-teal-400 transition-colors group"
            >
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              Back to Sign In
            </Link>
            <Link href="/" className="flex items-center gap-2 group">
              <Sparkles className="h-5 w-5 text-teal-400 transition-transform group-hover:scale-110 group-hover:rotate-12 duration-300" />
              <span className="text-base font-extrabold text-white tracking-tight">
                PakHelper
              </span>
            </Link>
          </div>

          {/* ── Card ──────────────────────────────────────────────────── */}
          <div className="relative rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-6 sm:p-8 shadow-2xl overflow-hidden">
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-teal-500/8 rounded-full blur-[80px] pointer-events-none" />

            <div className="relative z-10">
              {/* ── Heading ──────────────────────────────────────────── */}
              <div className="mb-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center mx-auto mb-3">
                  <KeyRound className="w-5 h-5 text-teal-400" />
                </div>
                <h1 className="text-xl font-extrabold text-white">
                  Reset Your Password
                </h1>
                <p className="text-xs text-slate-400 mt-1.5">
                  Enter your new password below.
                </p>
              </div>

              {/* ── Error message ─────────────────────────────────────── */}
              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    key="error"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-center gap-2 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-400"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── Success state ─────────────────────────────────────── */}
              <AnimatePresence mode="wait">
                {success ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center space-y-4"
                  >
                    <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
                      <CheckCircle className="w-7 h-7 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">
                        Password Reset Successfully!
                      </p>
                      <p className="text-xs text-slate-400 mt-1.5">
                        You can now sign in with your new password. Redirecting...
                      </p>
                    </div>
                    <Link
                      href="/login"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold px-6 py-2.5 transition-all active:scale-95"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Sign In Now
                    </Link>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onSubmit={handleSubmit}
                    className="space-y-4"
                  >
                    <PasswordInput
                      id="new-password"
                      label="New Password"
                      value={newPassword}
                      onChange={setNewPassword}
                      placeholder="At least 8 characters"
                    />

                    <PasswordInput
                      id="confirm-password"
                      label="Confirm Password"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      placeholder="Re-enter your new password"
                    />

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/25 hover:shadow-teal-500/40 hover:from-teal-500 hover:to-teal-400 transition-all duration-300 active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Resetting...</span>
                        </>
                      ) : (
                        <span>Reset Password</span>
                      )}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ── Footer hint ──────────────────────────────────────────── */}
          <p className="text-center text-xs text-slate-600 mt-6">
            Remember your password?{" "}
            <Link
              href="/login"
              className="text-teal-400 hover:text-teal-300 font-semibold underline underline-offset-2 transition-colors"
            >
              Sign In
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEFAULT EXPORT (Suspense boundary for useSearchParams)
// ═══════════════════════════════════════════════════════════════════════════════

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-navy">
          <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
