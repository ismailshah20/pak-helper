"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Zap,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

type TabMode = "login" | "signup";

// ─── Input Field ──────────────────────────────────────────────────────────────

function InputField({
  id,
  label,
  type,
  value,
  onChange,
  icon: Icon,
  placeholder,
  error,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  icon: typeof Mail;
  placeholder?: string;
  error?: string;
}) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword ? (show ? "text" : "password") : type;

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
          <Icon className="w-4 h-4 text-slate-500" />
        </div>
        <input
          id={id}
          type={inputType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={isPassword ? (id === "password" ? "current-password" : "new-password") : "on"}
          className={`
            w-full rounded-xl border bg-navy-950/60 py-2.5 pl-10 pr-10
            text-sm text-white placeholder:text-slate-600
            outline-none transition-all duration-200
            ${
              error
                ? "border-rose-500/50 focus:border-rose-400 focus:ring-1 focus:ring-rose-400/30"
                : "border-slate-700/80 focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30"
            }
          `}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
            tabIndex={-1}
          >
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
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

// ─── Tab Button ──────────────────────────────────────────────────────────────

function TabButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex-1 py-2.5 text-sm font-bold transition-all duration-300 ${
        active ? "text-teal-400" : "text-slate-500 hover:text-slate-300"
      }`}
    >
      {label}
      {active && (
        <motion.div
          layoutId="auth-tab"
          className="absolute bottom-0 left-1/4 right-1/4 h-0.5 rounded-full bg-gradient-to-r from-teal-500 to-emerald-400"
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      )}
    </button>
  );
}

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

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<TabMode>("login");

  // Signup fields
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  // Login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ── Validation ────────────────────────────────────────────────────────

  function validateSignup(): string | null {
    if (!signupEmail.trim()) return "Email is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim().toLowerCase()))
      return "Invalid email format";
    if (!signupPassword) return "Password is required";
    if (signupPassword.length < 8) return "Password must be at least 8 characters";
    return null;
  }

  function validateLogin(): string | null {
    if (!loginEmail.trim()) return "Email is required";
    if (!loginPassword) return "Password is required";
    return null;
  }

  // ── Submit ────────────────────────────────────────────────────────────

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (mode === "signup") {
      const validationError = validateSignup();
      if (validationError) {
        setError(validationError);
        return;
      }
    } else {
      const validationError = validateLogin();
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setLoading(true);

    try {
      const endpoint =
        mode === "signup" ? "/api/auth/signup" : "/api/auth/login";

      const body =
        mode === "signup"
          ? {
              email: signupEmail.trim().toLowerCase(),
              password: signupPassword,
              name: signupName.trim() || undefined,
            }
          : {
              email: loginEmail.trim().toLowerCase(),
              password: loginPassword,
            };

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

      setSuccess(
        mode === "signup"
          ? "Account created! Redirecting..."
          : "Welcome back! Redirecting...",
      );

      // Redirect to dashboard after a brief moment
      setTimeout(() => router.push("/dashboard"), 800);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  // ── Switch modes ──────────────────────────────────────────────────────

  function switchMode(m: TabMode) {
    setMode(m);
    setError("");
    setSuccess("");
  }

  // ── Render ────────────────────────────────────────────────────────────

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
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-teal-400 transition-colors group"
            >
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              Back to Home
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
            {/* Inner glow */}
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-teal-500/8 rounded-full blur-[80px] pointer-events-none" />

            <div className="relative z-10">
              {/* ── Tabs ────────────────────────────────────────────── */}
              <div className="flex rounded-xl border border-slate-800/60 bg-navy-950/40 p-0.5 mb-6">
                <TabButton
                  active={mode === "login"}
                  label="Sign In"
                  onClick={() => switchMode("login")}
                />
                <TabButton
                  active={mode === "signup"}
                  label="Create Account"
                  onClick={() => switchMode("signup")}
                />
              </div>

              {/* ── Success message ─────────────────────────────────── */}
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

              {/* ── Error message ───────────────────────────────────── */}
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

              {/* ── Form ─────────────────────────────────────────────── */}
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
                  {/* Name — signup only */}
                  {mode === "signup" && (
                    <InputField
                      id="signup-name"
                      label="Full Name"
                      type="text"
                      value={signupName}
                      onChange={setSignupName}
                      icon={User}
                      placeholder="Enter your full name"
                    />
                  )}

                  {/* Email */}
                  <InputField
                    id={mode === "login" ? "login-email" : "signup-email"}
                    label="Email Address"
                    type="email"
                    value={mode === "login" ? loginEmail : signupEmail}
                    onChange={(v) =>
                      mode === "login" ? setLoginEmail(v) : setSignupEmail(v)
                    }
                    icon={Mail}
                    placeholder="you@example.com"
                  />

                  {/* Password */}
                  <InputField
                    id={mode === "login" ? "login-password" : "signup-password"}
                    label="Password"
                    type="password"
                    value={mode === "login" ? loginPassword : signupPassword}
                    onChange={(v) =>
                      mode === "login" ? setLoginPassword(v) : setSignupPassword(v)
                    }
                    icon={Lock}
                    placeholder={
                      mode === "signup" ? "At least 8 characters" : "Enter your password"
                    }
                  />

                  {/* Forgot password link — login only */}
                  {mode === "login" && (
                    <div className="text-right -mt-2">
                      <Link
                        href="/forgot-password"
                        className="text-[11px] font-semibold text-slate-500 hover:text-teal-400 transition-colors underline underline-offset-2"
                      >
                        Forgot Password?
                      </Link>
                    </div>
                  )}

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full relative inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/25 hover:shadow-teal-500/40 hover:from-teal-500 hover:to-teal-400 transition-all duration-300 active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:shadow-none disabled:active:scale-100"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{mode === "signup" ? "Creating account..." : "Signing in..."}</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>{mode === "signup" ? "Create Account" : "Sign In"}</span>
                      </>
                    )}
                  </button>

                  {/* Divider + hint */}
                  {mode === "signup" && (
                    <p className="text-[10px] text-slate-600 text-center leading-relaxed">
                      By creating an account, you agree to our{" "}
                      <Link href="/terms" className="text-teal-400 hover:text-teal-300 underline underline-offset-2">
                        Terms of Service
                      </Link>{" "}
                      and{" "}
                      <Link href="/privacy" className="text-teal-400 hover:text-teal-300 underline underline-offset-2">
                        Privacy Policy
                      </Link>
                      .
                    </p>
                  )}
                </motion.form>
              </AnimatePresence>
            </div>
          </div>

          {/* ── Footer hint ──────────────────────────────────────────── */}
          <p className="text-center text-xs text-slate-600 mt-6">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-teal-500/60" />
              Powered by PakHelper AI
            </span>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
