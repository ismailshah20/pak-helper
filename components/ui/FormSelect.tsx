"use client";

import { useState, useId, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, ChevronDown, Search, X,
  type LucideIcon,
} from "lucide-react";
import { FormField } from "./FormField";

interface SelectOption {
  value: string;
  label: string;
  icon?: LucideIcon;
  description?: string;
}

interface FormSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  icon?: LucideIcon;
  required?: boolean;
  error?: string;
  success?: string;
  hint?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  emptyMessage?: string;
  /** Enables floating-label animation (default: true) */
  floatLabel?: boolean;
}

export function FormSelect({
  label, value, onChange, options, placeholder, icon: Icon, required,
  error: externalError, success, hint, searchable = false,
  disabled, className = "", emptyMessage = "No options found",
  floatLabel = true,
}: FormSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  const hasError = !!externalError;
  const hasValue = value.length > 0;
  const isFloating = floatLabel && (focused || hasValue || open);

  const selectedOption = options.find((o) => o.value === value);

  const filteredOptions = useMemo(() => {
    if (!searchable || !search) return options;
    const q = search.toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q)),
    );
  }, [options, search, searchable]);

  // ── Highlight matching text in search results ──
  const highlightMatch = (text: string) => {
    if (!search || !searchable) return text;
    const idx = text.toLowerCase().indexOf(search.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="bg-teal-500/20 text-teal-200 rounded-sm px-0.5">
          {text.slice(idx, idx + search.length)}
        </mark>
        {text.slice(idx + search.length)}
      </>
    );
  };

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close on Escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    if (open) document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open]);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!open) {
        if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
          e.preventDefault();
          setOpen(true);
          return;
        }
      }
      if (open) {
        const currentIndex = filteredOptions.findIndex((o) => o.value === value);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          const nextIndex = Math.min(currentIndex + 1, filteredOptions.length - 1);
          if (nextIndex >= 0) onChange(filteredOptions[nextIndex].value);
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          const prevIndex = Math.max(currentIndex - 1, 0);
          if (prevIndex >= 0) onChange(filteredOptions[prevIndex].value);
        }
        if (e.key === "Enter") {
          e.preventDefault();
          setOpen(false);
        }
      }
    },
    [open, filteredOptions, value, onChange],
  );

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setOpen(false);
    setSearch("");
  };

  // Scroll selected into view
  useEffect(() => {
    if (open && listRef.current) {
      const selected = listRef.current.querySelector(`[data-value="${value}"]`);
      if (selected) selected.scrollIntoView({ block: "nearest" });
    }
  }, [open, value]);

  return (
    <FormField
      label={label}
      error={externalError}
      success={success}
      hint={hint}
      required={required}
      className={className}
      floatLabel={floatLabel}
      childFocused={focused || open}
      childHasValue={hasValue}
    >
      <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
        {/* ── Floating label ── */}
        {floatLabel && (
          <motion.label
            htmlFor={inputId}
            className={`absolute left-0 pointer-events-none z-20 transition-all duration-200 select-none ${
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
              opacity: focused || hasValue || open ? 1 : 0.7,
            }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {label}
            {required && <span className="text-rose-400 ml-0.5">*</span>}
          </motion.label>
        )}

        {/* ── Trigger button ── */}
        <button
          id={inputId}
          type="button"
          onClick={() => {
            if (!disabled) {
              setOpen(!open);
              if (!open && searchable)
                setTimeout(() => inputRef.current?.focus(), 50);
            }
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={disabled}
          className={`w-full flex items-center gap-2 rounded-xl text-sm text-left outline-none transition-all ${
            disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
          } ${floatLabel ? "pt-5 pb-2" : "py-3"} ${
            Icon ? "pl-10" : floatLabel ? "pl-3.5" : "pl-3.5"
          } pr-3`}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          {/* ── Left icon ── */}
          {Icon && (
            <motion.div
              className="absolute left-3 pointer-events-none z-10"
              animate={{
                color: hasError ? "#fb7185" : focused || open ? "#14b8a6" : hasValue ? "#94a3b8" : "#475569",
              }}
              transition={{ duration: 0.2 }}
            >
              <Icon className="w-4 h-4" />
            </motion.div>
          )}

          {/* ── Selected option icon ── */}
          {selectedOption?.icon && !Icon && (
            <selectedOption.icon className="w-4 h-4 text-teal-400 shrink-0" />
          )}

          {/* ── Value or placeholder ── */}
          <div className="flex-1 min-w-0">
            {selectedOption ? (
              <span className="text-white truncate text-sm">
                {selectedOption.label}
              </span>
            ) : (
              <span
                className={`text-sm transition-opacity ${
                  floatLabel && (focused || hasValue || open)
                    ? "opacity-0"
                    : "text-slate-500"
                }`}
              >
                {placeholder || `Select ${label.toLowerCase()}`}
              </span>
            )}
          </div>

          {/* ── Clear button ── */}
          {value && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setSearch("");
              }}
              className="text-slate-500 hover:text-slate-300 transition-colors"
              tabIndex={-1}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* ── Chevron ── */}
          <motion.div
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
          >
            <ChevronDown className="w-4 h-4 text-slate-500" />
          </motion.div>
        </button>

        {/* ── Focus indicator line ── */}
        <motion.div
          className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full pointer-events-none"
          animate={{
            scaleX: focused || open ? 1 : 0,
            opacity: focused || open ? 1 : 0,
            backgroundColor: hasError ? "#fb7185" : "#14b8a6",
          }}
          transition={{ duration: 0.25 }}
          style={{ transformOrigin: "center" }}
        />

        {/* ── Dropdown ── */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-700/50 bg-slate-900/95 backdrop-blur-2xl shadow-2xl shadow-black/50 overflow-hidden"
            >
              {/* ── Search ── */}
              {searchable && (
                <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-700/30">
                  <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search..."
                    className="w-full bg-transparent text-xs text-white placeholder:text-slate-600 outline-none"
                    autoFocus
                  />
                  {search && (
                    <button
                      onClick={() => setSearch("")}
                      className="text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* ── Options list ── */}
              <div
                ref={listRef}
                role="listbox"
                className="max-h-56 overflow-y-auto py-1 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent"
              >
                {filteredOptions.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    {emptyMessage}
                  </div>
                ) : (
                  filteredOptions.map((option) => {
                    const isSelected = option.value === value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-value={option.value}
                        onClick={() => handleSelect(option.value)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm text-left transition-all ${
                          isSelected
                            ? "bg-teal-500/10 text-teal-300"
                            : "text-slate-300 hover:bg-slate-800/60"
                        }`}
                      >
                        {option.icon && (
                          <option.icon
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? "text-teal-400" : "text-slate-500"
                            }`}
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="truncate font-medium block">
                            {searchable && search
                              ? highlightMatch(option.label)
                              : option.label}
                          </span>
                          {option.description && (
                            <p className="text-[10px] text-slate-500 truncate mt-0.5">
                              {searchable && search
                                ? highlightMatch(option.description)
                                : option.description}
                            </p>
                          )}
                        </div>
                        {isSelected && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{
                              type: "spring",
                              stiffness: 500,
                              damping: 25,
                            }}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                          </motion.div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </FormField>
  );
}
