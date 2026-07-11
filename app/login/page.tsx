"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, Mail, User, Loader2,
  CheckCircle, AlertCircle, ArrowLeft, Zap, LogIn, UserPlus,
} from "lucide-react";
import { FormInput } from "@/components/ui/FormInput";
import { FormPasswordInput } from "@/components/ui/FormPasswordInput";
import { Button } from "@/components/ui/Button";

type TabMode = "login" | "signup";

function TabButton({ active, label, icon: Icon, onClick }: {
  active: boolean; label: string; icon: typeof LogIn; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold transition-all duration-300 ${
        active ? "text-teal-400" : "text-slate-500 hover:text-slate-300"
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
      {active && (
        <motion.div
          layoutId="auth-tab"
          className="absolute bottom-0 left-1/4 right-1/4 h-0.5 rounded-full bg-gradient-to-r from-teal-400 to-blue-400"
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      )}
    </button>
  );
}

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

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<TabMode>("login");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function validateSignup(): string | null {
    if (!signupEmail.trim()) return "Email is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim().toLowerCase())) return "Invalid email format";
    if (!signupPassword) return "Password is required";
    if (signupPassword.length < 8) return "Password must be at least 8 characters";
    return null;
  }

  function validateLogin(): string | null {
    if (!loginEmail.trim()) return "Email is required";
    if (!loginPassword) return "Password is required";
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (mode === "signup") {
      const validationError = validateSignup();
      if (validationError) { setError(validationError); return; }
    } else {
      const validationError = validateLogin();
      if (validationError) { setError(validationError); return; }
    }

    setLoading(true);
    try {
      const endpoint = mode === "signup" ? "/api/auth/signup" : "/api/auth/login";
      const body = mode === "signup"
        ? { email: signupEmail.trim().toLowerCase(), password: signupPassword, name: signupName.trim() || undefined }
        : { email: loginEmail.trim().toLowerCase(), password: loginPassword };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }

      setSuccess(mode === "signup" ? "Account created! Redirecting..." : "Welcome back! Redirecting...");
      setTimeout(() => router.push("/dashboard"), 800);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function switchMode(m: TabMode) {
    setMode(m);
    setError("");
    setSuccess("");
  }

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      <FloatingOrb className="top-40 -left-40 w-[500px] h-[500px] bg-teal-500/5" />
      <FloatingOrb className="bottom-20 -right-40 w-[400px] h-[400px] bg-emerald-500/5" />

      <div className="fixed inset-0 pointer-events-none z-0 opacity-[0.015]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)`,
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          {/* Top bar */}
          <div className="flex items-center justify-between mb-8">
            <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-teal-400 transition-colors group">
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              Back to Home
            </Link>
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/25">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-extrabold text-white tracking-tight">PakHelper</span>
            </Link>
          </div>

          {/* Main card */}
          <div className="relative rounded-2xl border border-slate-700/30 bg-slate-900/40 backdrop-blur-2xl p-6 sm:p-8 shadow-premium-lg overflow-hidden">
            {/* Glow */}
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-teal-500/5 rounded-full blur-[80px] pointer-events-none" />

            <div className="relative z-10">
              {/* Tabs */}
              <div className="flex rounded-xl border border-slate-700/30 bg-slate-800/40 p-0.5 mb-6">
                <TabButton active={mode === "login"} label="Sign In" icon={LogIn} onClick={() => switchMode("login")} />
                <TabButton active={mode === "signup"} label="Create Account" icon={UserPlus} onClick={() => switchMode("signup")} />
              </div>

              <AnimatePresence mode="wait">
                {success && (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-center gap-2 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-400"
                  >
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    {success}
                  </motion.div>
                )}
              </AnimatePresence>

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

              <AnimatePresence mode="wait">
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, x: mode === "login" ? -12 : 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: mode === "login" ? 12 : -12 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  {mode === "signup" && (
                    <FormInput
                      label="Full Name"
                      type="text"
                      value={signupName}
                      onChange={setSignupName}
                      icon={User}
                      placeholder="Enter your full name"
                      autoComplete="name"
                    />
                  )}
                  <FormInput
                    label="Email Address"
                    type="email"
                    value={mode === "login" ? loginEmail : signupEmail}
                    onChange={(v) => mode === "login" ? setLoginEmail(v) : setSignupEmail(v)}
                    icon={Mail}
                    placeholder="you@example.com"
                    autoComplete="email"
                    validate={(v) => v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Invalid email format" : undefined}
                  />
                  <FormPasswordInput
                    label="Password"
                    value={mode === "login" ? loginPassword : signupPassword}
                    onChange={(v) => mode === "login" ? setLoginPassword(v) : setSignupPassword(v)}
                    placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    showStrength={mode === "signup"}
                    hint={mode === "signup" ? "Use 8+ characters with letters, numbers & symbols" : undefined}
                  />

                  {mode === "login" && (
                    <div className="text-right -mt-2">
                      <Link href="/forgot-password" className="text-[11px] font-semibold text-slate-500 hover:text-teal-400 transition-colors underline underline-offset-2">
                        Forgot Password?
                      </Link>
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="gradient"
                    size="xl"
                    icon={Zap}
                    loading={loading}
                    fullWidth
                  >
                    {mode === "signup" ? "Create Account" : "Sign In"}
                  </Button>

                  {mode === "signup" && (
                    <p className="text-[10px] text-slate-500 text-center leading-relaxed">
                      By creating an account, you agree to our{" "}
                      <Link href="/terms" className="text-teal-400 hover:text-teal-300 underline underline-offset-2">Terms of Service</Link>{" "}
                      and{" "}
                      <Link href="/privacy" className="text-teal-400 hover:text-teal-300 underline underline-offset-2">Privacy Policy</Link>.
                    </p>
                  )}
                </motion.form>
              </AnimatePresence>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 mt-6">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-teal-400/60" />
              Powered by PakHelper AI
            </span>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
