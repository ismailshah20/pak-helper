"use client";

import { useState, useId, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye, EyeOff, Lock, Shield,
} from "lucide-react";
import { FormField } from "./FormField";

interface FormPasswordInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  success?: string;
  hint?: string;
  showStrength?: boolean;
  autoComplete?: string;
  disabled?: boolean;
  className?: string;
  /** Enables floating-label animation (default: true) */
  floatLabel?: boolean;
}

// ── Password strength engine ──────────────────────────────────────────────
const CRITERIA = [
  { key: "min8", label: "8+ chars", test: (p: string) => p.length >= 8 },
  { key: "upper", label: "Uppercase", test: (p: string) => /[A-Z]/.test(p) },
  { key: "lower", label: "Lowercase", test: (p: string) => /[a-z]/.test(p) },
  { key: "number", label: "Number", test: (p: string) => /[0-9]/.test(p) },
  { key: "symbol", label: "Symbol", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
] as const;

interface StrengthResult {
  score: number;
  label: string;
  color: string;
  bg: string;
  segments: number; // 0-5 filled segments
}

function getPasswordStrength(password: string): StrengthResult {
  if (!password) return { score: 0, label: "", color: "bg-slate-700", bg: "", segments: 0 };

  const metCount = CRITERIA.filter((c) => c.test(password)).length;
  // Bonus for length >= 12
  const lengthBonus = password.length >= 12 ? 1 : 0;
  const effectiveMet = Math.min(5, metCount + lengthBonus);

  const score = Math.round((effectiveMet / 5) * 100);

  if (score < 30)
    return {
      score, label: "Weak", color: "bg-rose-500",
      bg: "bg-rose-500/10 text-rose-400 border-rose-500/30", segments: 1,
    };
  if (score < 50)
    return {
      score, label: "Fair", color: "bg-orange-500",
      bg: "bg-orange-500/10 text-orange-400 border-orange-500/30", segments: 2,
    };
  if (score < 70)
    return {
      score, label: "Good", color: "bg-amber-500",
      bg: "bg-amber-500/10 text-amber-400 border-amber-500/30", segments: 3,
    };
  if (score < 90)
    return {
      score, label: "Strong", color: "bg-emerald-500",
      bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30", segments: 4,
    };
  return {
    score: 100, label: "Very Strong", color: "bg-emerald-400",
    bg: "bg-emerald-400/10 text-emerald-400 border-emerald-500/30", segments: 5,
  };
}

// ── Animated strength bar ─────────────────────────────────────────────────
function PasswordStrengthBar({ password }: { password: string }) {
  const strength = getPasswordStrength(password);
  if (!password) return null;

  const SEGMENTS = 5;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4, height: 0 }}
      animate={{ opacity: 1, y: 0, height: "auto" }}
      exit={{ opacity: 0, y: -4, height: 0 }}
      className="space-y-2 mt-2"
    >
      {/* ── Segment bar ── */}
      <div className="flex gap-1">
        {Array.from({ length: SEGMENTS }).map((_, i) => {
          const filled = i < strength.segments;
          const colors = [
            "bg-rose-500",
            "bg-orange-500",
            "bg-amber-500",
            "bg-emerald-500",
            "bg-emerald-400",
          ];
          return (
            <motion.div
              key={i}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1, backgroundColor: filled ? colors[i] : "rgb(51 65 85 / 0.5)" }}
              transition={{ delay: i * 0.04, duration: 0.3 }}
              className="h-1.5 flex-1 rounded-full"
              style={{ transformOrigin: "left" }}
            />
          );
        })}
      </div>

      {/* ── Label + criteria checklist ── */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <Shield
            className={`w-3.5 h-3.5 ${
              strength.segments <= 2
                ? "text-rose-400"
                : strength.segments <= 3
                  ? "text-amber-400"
                  : "text-emerald-400"
            }`}
          />
          <span
            className={`text-[11px] font-bold ${
              strength.segments <= 2
                ? "text-rose-400"
                : strength.segments <= 3
                  ? "text-amber-400"
                  : "text-emerald-400"
            }`}
          >
            {strength.label}
          </span>
        </div>

        <ul className="flex flex-wrap gap-x-2 gap-y-0.5 justify-end">
          {CRITERIA.map((c) => {
            const met = c.test(password);
            return (
              <li
                key={c.key}
                className={`text-[9px] font-semibold transition-colors duration-300 ${
                  met ? "text-emerald-400" : "text-slate-600"
                }`}
              >
                {met ? "✓" : "○"} {c.label}
              </li>
            );
          })}
        </ul>
      </div>
    </motion.div>
  );
}

// ── Shake animation ───────────────────────────────────────────────────────
const shakeVariants = {
  shake: {
    x: [0, -4, 4, -4, 4, -2, 2, 0],
    transition: { duration: 0.4 },
  },
  idle: { x: 0 },
};

// ── Component ─────────────────────────────────────────────────────────────
export function FormPasswordInput({
  label, value, onChange, placeholder, required, error: externalError,
  success, hint, showStrength = true, autoComplete, disabled,
  className = "", floatLabel = true,
}: FormPasswordInputProps) {
  const [show, setShow] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [justErrored, setJustErrored] = useState(false);
  const inputId = useId();

  const hasError = !!externalError;
  const hasValue = value.length > 0;
  const isFloating = floatLabel && (focused || hasValue);
  const strengthVisible = showStrength && hasValue && (focused || touched);

  const handleBlur = () => {
    setFocused(false);
    setTouched(true);
  };

  return (
    <FormField
      label={label}
      error={externalError}
      success={success}
      hint={hint}
      required={required}
      className={className}
      floatLabel={floatLabel}
      childFocused={focused}
      childHasValue={hasValue}
    >
      <div className="relative">
        <motion.div
          className="relative flex items-center"
          variants={shakeVariants}
          animate={justErrored ? "shake" : "idle"}
        >
          {/* ── Floating label ── */}
          {floatLabel && (
            <motion.label
              htmlFor={inputId}
              className="absolute left-10 pointer-events-none z-10 transition-all duration-200 select-none"
              animate={{
                top: isFloating ? "0.375rem" : "50%",
                y: isFloating ? 0 : "-50%",
                fontSize: isFloating ? "0.625rem" : "0.8125rem",
                color: hasError
                  ? "#fb7185"
                  : isFloating
                    ? "#14b8a6"
                    : focused
                      ? "#94a3b8"
                      : "#64748b",
                opacity: focused || hasValue ? 1 : 0.7,
              }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              {label}
              {required && <span className="text-rose-400 ml-0.5">*</span>}
            </motion.label>
          )}

          {/* ── Lock icon ── */}
          <div className="absolute left-3 flex items-center pointer-events-none z-10">
            <motion.div
              animate={{
                color: hasError
                  ? "#fb7185"
                  : focused
                    ? "#14b8a6"
                    : hasValue
                      ? "#94a3b8"
                      : "#475569",
              }}
              transition={{ duration: 0.2 }}
            >
              <Lock className="w-4 h-4" />
            </motion.div>
          </div>

          {/* ── Input ── */}
          <input
            id={inputId}
            type={show ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={handleBlur}
            placeholder={
              floatLabel
                ? undefined
                : placeholder || `Enter ${label.toLowerCase()}`
            }
            autoComplete={autoComplete || "new-password"}
            disabled={disabled}
            required={required}
            className={`w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none transition-colors rounded-xl ${
              floatLabel ? "pt-5 pb-2" : "py-3"
            } pl-10 pr-11`}
          />

          {/* ── Toggle visibility ── */}
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute right-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors z-10"
            tabIndex={-1}
          >
            <motion.div
              key={show ? "eye-off" : "eye"}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </motion.div>
          </button>

          {/* ── Focus indicator line ── */}
          <motion.div
            className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full pointer-events-none"
            animate={{
              scaleX: focused ? 1 : 0,
              opacity: focused ? 1 : 0,
              backgroundColor: hasError ? "#fb7185" : "#14b8a6",
            }}
            transition={{ duration: 0.25 }}
            style={{ transformOrigin: "center" }}
          />
        </motion.div>

        {/* ── Password Strength ── */}
        <AnimatePresence>
          {strengthVisible && (
            <PasswordStrengthBar password={value} />
          )}
        </AnimatePresence>
      </div>
    </FormField>
  );
}
