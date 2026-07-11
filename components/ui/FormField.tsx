"use client";

import { useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, CheckCircle2 } from "lucide-react";

interface FormFieldProps {
  label: string;
  error?: string;
  success?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
  /** Enables floating label mode – the label is rendered inside the
   *  child input area and floats up on focus/input. When this is true,
   *  the child component should render the label itself. */
  floatLabel?: boolean;
  /** If floatLabel is true, the child passes the focused state here
   *  so FormField can apply the correct top padding. */
  childFocused?: boolean;
  /** If floatLabel is true, the child passes has-value state here. */
  childHasValue?: boolean;
}

export function FormField({
  label, error, success, hint, required, children,
  className = "", floatLabel, childFocused, childHasValue,
}: FormFieldProps) {
  const hasError = !!error;
  const hasSuccess = !!success && !hasError;
  const isFloating = floatLabel && (childFocused || childHasValue);

  return (
    <div
      className={
        `transition-all duration-200 ${className}` +
        // When floatLabel is on, reserve space at the top for the
        // floating label that the child renders inside the input.
        (floatLabel ? " relative pt-5" : " space-y-1.5")
      }
    >
      {/* ── Non-floating label (original mode) ── */}
      {!floatLabel && (
        <label className="flex items-center gap-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">
          {label}
          {required && <span className="text-rose-400">*</span>}
        </label>
      )}

      {/* ── Input wrapper with animated glow border ── */}
      <div
        className={`relative rounded-xl border transition-all duration-300 ${
          hasError
            ? "border-rose-500/60 shadow-lg shadow-rose-500/10"
            : hasSuccess
              ? "border-emerald-500/60 shadow-lg shadow-emerald-500/10"
              : floatLabel && (childFocused || childHasValue)
                ? "border-teal-500/50 shadow-lg shadow-teal-500/8"
                : "border-slate-700/50 focus-within:border-teal-500/50 focus-within:shadow-lg focus-within:shadow-teal-500/8"
        }`}
      >
        {children}

        {/* ── Animated inner glow border ── */}
        <motion.div
          className="absolute inset-0 rounded-xl pointer-events-none"
          animate={{
            boxShadow: hasError
              ? "inset 0 0 0 1px rgba(244, 63, 94, 0.25), 0 0 20px rgba(244, 63, 94, 0.06)"
              : hasSuccess
                ? "inset 0 0 0 1px rgba(52, 211, 153, 0.25), 0 0 20px rgba(52, 211, 153, 0.06)"
                : floatLabel && isFloating
                  ? "inset 0 0 0 1px rgba(20, 184, 166, 0.2), 0 0 25px rgba(20, 184, 166, 0.06)"
                  : "inset 0 0 0 0px rgba(20, 184, 166, 0)",
          }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* ── Error / Success / Hint messages ── */}
      <AnimatePresence mode="wait">
        {hasError && (
          <motion.p
            key="error"
            initial={{ opacity: 0, y: -4, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -4, height: 0 }}
            className="flex items-center gap-1 text-[11px] text-rose-400 mt-1"
          >
            <AlertCircle className="w-3 h-3 shrink-0" />
            {error}
          </motion.p>
        )}
        {hasSuccess && (
          <motion.p
            key="success"
            initial={{ opacity: 0, y: -4, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -4, height: 0 }}
            className="flex items-center gap-1 text-[11px] text-emerald-400 mt-1"
          >
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            {success}
          </motion.p>
        )}
        {!hasError && !hasSuccess && hint && (
          <p className="text-[10px] text-slate-500 px-1 mt-0.5">{hint}</p>
        )}
      </AnimatePresence>
    </div>
  );
}
