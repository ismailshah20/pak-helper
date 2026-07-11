"use client";

import { Suspense, useState, FormEvent } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Loader2, CheckCircle, AlertCircle, ArrowLeft, KeyRound, Lock } from "lucide-react";
import { FormPasswordInput } from "@/components/ui/FormPasswordInput";
import { BrainLoading } from "@/components/ui";

function FloatingOrb({ className = "" }: { className?: string }) {
  return (
    <div className={`absolute rounded-full blur-3xl pointer-events-none ${className}`}
      style={{ animation: `float ${3 + Math.random() * 2}s ease-in-out infinite`, animationDelay: `${Math.random() * 2}s` }}
    />
  );
}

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
    if (!token) { setError("Missing reset token. Please use the link from your email."); return; }
    if (!newPassword) { setError("Password is required"); return; }
    if (newPassword.length < 8) { setError("Password must be at least 8 characters"); return; }
    if (newPassword !== confirmPassword) { setError("Passwords do not match"); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) { setError(data.message || "Something went wrong."); return; }
      setSuccess(true);
      setTimeout(() => router.push("/login"), 2500);
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
        <FloatingOrb className="top-40 -left-40 w-[500px] h-[500px] bg-teal-500/5" />
        <div className="relative z-10 flex-1 flex items-center justify-center px-4">
          <div className="max-w-md text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7 text-amber-400" />
            </div>
            <h1 className="text-xl font-extrabold text-white">Invalid Reset Link</h1>
            <p className="text-xs text-slate-400">Please request a new password reset link.</p>
            <Link href="/forgot-password"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/25 transition-all active:scale-95"
            >
              Request New Link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      <FloatingOrb className="top-40 -left-40 w-[500px] h-[500px] bg-teal-500/5" />
      <FloatingOrb className="bottom-20 -right-40 w-[400px] h-[400px] bg-emerald-500/5" />
      <div className="fixed inset-0 pointer-events-none z-0 opacity-[0.015]"
        style={{ backgroundImage: `linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)`, backgroundSize: "48px 48px" }}
      />
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <div className="flex items-center justify-between mb-8">
            <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-teal-400 transition-colors group">
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />Back to Sign In
            </Link>
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/25">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-extrabold text-white tracking-tight">PakHelper</span>
            </Link>
          </div>

          <div className="relative rounded-2xl border border-slate-700/30 bg-slate-900/40 backdrop-blur-2xl p-6 sm:p-8 shadow-premium-lg overflow-hidden">
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-teal-500/5 rounded-full blur-[80px] pointer-events-none" />
            <div className="relative z-10">
              <div className="mb-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center mx-auto mb-3">
                  <KeyRound className="w-5 h-5 text-teal-400" />
                </div>
                <h1 className="text-xl font-extrabold text-white">Reset Your Password</h1>
                <p className="text-xs text-slate-400 mt-1.5">Enter your new password below.</p>
              </div>

              <AnimatePresence mode="wait">
                {error && (
                  <motion.div key="error" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                    className="flex items-center gap-2 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-400"
                  ><AlertCircle className="w-4 h-4 shrink-0" />{error}</motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {success ? (
                  <motion.div key="success" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-4">
                    <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
                      <CheckCircle className="w-7 h-7 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">Password Reset Successfully!</p>
                      <p className="text-xs text-slate-400 mt-1.5">You can now sign in with your new password. Redirecting...</p>
                    </div>
                    <Link href="/login"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/25 transition-all active:scale-95"
                    >Sign In Now</Link>
                  </motion.div>
                ) : (
                  <motion.form key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={handleSubmit} className="space-y-4">
                    <FormPasswordInput
                      label="New Password"
                      value={newPassword}
                      onChange={setNewPassword}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      showStrength
                    />
                    <FormPasswordInput
                      label="Confirm Password"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      placeholder="Re-enter your new password"
                      autoComplete="new-password"
                      showStrength={false}
                      error={confirmPassword && newPassword !== confirmPassword ? "Passwords do not match" : undefined}
                      success={confirmPassword && newPassword === confirmPassword ? "Passwords match" : undefined}
                    />
                    <button type="submit" disabled={loading}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-3 text-[15px] font-semibold text-white shadow-lg shadow-teal-600/25 hover:shadow-teal-500/40 transition-all duration-300 active:scale-[0.97] disabled:opacity-60 overflow-hidden group relative"
                    >
                      <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.1),transparent)] bg-[length:200%_100%] animate-shimmer opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      {loading ? <><Loader2 className="w-4 h-4 animate-spin relative z-10" /><span className="relative z-10">Resetting...</span></> : <span className="relative z-10">Reset Password</span>}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
          <p className="text-center text-xs text-slate-500 mt-6">Remember your password? <Link href="/login" className="text-teal-400 hover:text-teal-300 font-semibold underline underline-offset-2">Sign In</Link></p>
        </motion.div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background flex items-center justify-center"><BrainLoading label="Loading..." /></div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
