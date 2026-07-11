"use client";

import { useState, useId, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { type LucideIcon } from "lucide-react";
import { FormField } from "./FormField";

interface FormTextareaProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: LucideIcon;
  required?: boolean;
  error?: string;
  success?: string;
  hint?: string;
  rows?: number;
  maxLength?: number;
  showCharCount?: boolean;
  showWordCount?: boolean;
  disabled?: boolean;
  autoResize?: boolean;
  className?: string;
  validate?: (value: string) => string | undefined;
  /** Enables floating-label animation (default: true) */
  floatLabel?: boolean;
}

const shakeVariants = {
  shake: {
    x: [0, -4, 4, -4, 4, -2, 2, 0],
    transition: { duration: 0.4 },
  },
  idle: { x: 0 },
};

export function FormTextarea({
  label, value, onChange, placeholder, icon: Icon, required, error: externalError,
  success, hint, rows = 3, maxLength, showCharCount = true, showWordCount = false,
  disabled, autoResize = true, className = "", validate, floatLabel = true,
}: FormTextareaProps) {
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [internalError, setInternalError] = useState<string | undefined>();
  const [justErrored, setJustErrored] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  const displayError = externalError || (touched ? internalError : undefined);
  const hasError = !!displayError;
  const hasValue = value.length > 0;
  const isFloating = floatLabel && (focused || hasValue);

  const charCount = value.length;
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const isNearLimit = maxLength ? charCount > maxLength * 0.85 : false;
  const isAtLimit = maxLength ? charCount >= maxLength : false;

  // Auto-resize
  useEffect(() => {
    if (autoResize && textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [value, autoResize]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    if (maxLength && val.length > maxLength) return;
    onChange(val);
    if (touched && validate) setInternalError(validate(val));
  };

  const handleBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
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
        className="relative"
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
              top: isFloating ? "0.375rem" : "1rem",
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
          <div className="absolute top-3 left-3 flex items-start pointer-events-none z-10">
            <motion.div
              animate={{ color: hasError ? "#fb7185" : focused ? "#14b8a6" : hasValue ? "#94a3b8" : "#475569" }}
              transition={{ duration: 0.2 }}
            >
              <Icon className="w-4 h-4" />
            </motion.div>
          </div>
        )}

        {/* ── Textarea ── */}
        <textarea
          ref={textareaRef}
          id={inputId}
          value={value}
          onChange={handleChange}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          placeholder={
            floatLabel
              ? focused && !hasValue
                ? placeholder || `Enter ${label.toLowerCase()}`
                : undefined
              : placeholder || `Enter ${label.toLowerCase()}`
          }
          disabled={disabled}
          required={required}
          rows={rows}
          className={`w-full bg-transparent text-sm text-white placeholder:text-slate-600 outline-none transition-colors rounded-xl resize-none ${
            Icon ? "pl-10" : "pl-3.5"
          } pr-3.5 ${floatLabel ? "pt-5 pb-2" : "py-3"}`}
          style={{ minHeight: `${rows * 1.5 + 1}rem` }}
        />

        {/* ── Focus indicator line ── */}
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

      {/* ── Character / Word count ── */}
      {(showCharCount || showWordCount) && (
        <div className="flex items-center justify-end gap-3 mt-1">
          {showWordCount && (
            <motion.span
              className="text-[10px] font-medium text-slate-500"
              animate={{ color: "#64748b" }}
            >
              {wordCount} word{wordCount !== 1 ? "s" : ""}
            </motion.span>
          )}
          {showCharCount && maxLength && (
            <motion.span
              animate={{
                color: isAtLimit ? "#fb7185" : isNearLimit ? "#f59e0b" : "#64748b",
              }}
              className="text-[10px] font-medium"
            >
              {charCount}/{maxLength}
            </motion.span>
          )}
        </div>
      )}
    </FormField>
  );
}
