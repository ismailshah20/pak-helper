"use client";

import { useState, useId, useMemo } from "react";
import { motion } from "framer-motion";
import { type LucideIcon } from "lucide-react";
import { FormField } from "./FormField";

interface FormInputProps {
  label: string;
  type?: "text" | "email" | "url" | "tel" | "number";
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: LucideIcon;
  required?: boolean;
  error?: string;
  success?: string;
  hint?: string;
  autoComplete?: string;
  disabled?: boolean;
  validate?: (value: string) => string | undefined;
  className?: string;
  /** Enables floating-label animation (default: true) */
  floatLabel?: boolean;
}

// ── Shake animation keyframes ─────────────────────────────────────────────
const shakeVariants = {
  shake: {
    x: [0, -4, 4, -4, 4, -2, 2, 0],
    transition: { duration: 0.4 },
  },
  idle: { x: 0 },
};

export function FormInput({
  label, type = "text", value, onChange, placeholder, icon: Icon,
  required, error: externalError, success, hint, autoComplete,
  disabled, validate, className = "", floatLabel = true,
}: FormInputProps) {
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [internalError, setInternalError] = useState<string | undefined>();
  const [justErrored, setJustErrored] = useState(false);
  const inputId = useId();

  const displayError = externalError || (touched ? internalError : undefined);
  const hasError = !!displayError;
  const hasValue = value.length > 0;
  const isFloating = floatLabel && (focused || hasValue);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange(val);
    if (touched && validate) {
      setInternalError(validate(val));
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    setTouched(true);
    if (validate) {
      const err = validate(e.target.value);
      setInternalError(err);
      if (err && !internalError) {
        setJustErrored(true);
        setTimeout(() => setJustErrored(false), 500);
      }
    }
  };

  const iconColor = useMemo(() => {
    if (hasError) return "#fb7185";
    if (focused) return "#14b8a6";
    if (hasValue) return "#94a3b8";
    return "#475569";
  }, [hasError, focused, hasValue]);

  return (
    <FormField
      label={label}
      error={displayError}
      success={success}
      hint={hint}
      required={required}
      className={className}
      floatLabel={floatLabel}
      childFocused={focused}
      childHasValue={hasValue}
    >
      <motion.div
        className="relative flex items-center"
        variants={shakeVariants}
        animate={justErrored ? "shake" : "idle"}
      >
        {/* ── Floating label ── */}
        {floatLabel && (
          <motion.label
            htmlFor={inputId}
            className={`absolute left-0 pointer-events-none z-10 transition-all duration-200 select-none ${
              Icon ? "left-10" : "left-3.5"
            }`}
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

        {/* ── Left icon ── */}
        {Icon && (
          <div className="absolute left-3 flex items-center pointer-events-none z-10">
            <motion.div animate={{ color: iconColor }} transition={{ duration: 0.2 }}>
              <Icon className="w-4 h-4" />
            </motion.div>
          </div>
        )}

        {/* ── Input ── */}
        <input
          id={inputId}
          type={type}
          value={value}
          onChange={handleChange}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          placeholder={
            floatLabel
              ? undefined
              : placeholder || `Enter ${label.toLowerCase()}`
          }
          autoComplete={autoComplete}
          disabled={disabled}
          required={required}
          className={`w-full bg-transparent text-sm text-white placeholder:text-slate-600 outline-none transition-colors rounded-xl py-3 ${
            Icon ? "pl-10" : floatLabel ? "pl-3.5" : "pl-3.5"
          } pr-3.5 ${floatLabel ? "pt-5 pb-2" : ""}`}
        />

        {/* ── Focus indicator line at bottom ── */}
        <motion.div
          className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full"
          animate={{
            scaleX: focused ? 1 : 0,
            opacity: focused ? 1 : 0,
            backgroundColor: hasError ? "#fb7185" : "#14b8a6",
          }}
          transition={{ duration: 0.25 }}
          style={{ transformOrigin: "center" }}
        />
      </motion.div>
    </FormField>
  );
}
