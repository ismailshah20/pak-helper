"use client";

import { useState, useId, useRef, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar, ChevronLeft, ChevronRight,
  CheckCircle2, X, ChevronsLeft,
} from "lucide-react";
import { FormField } from "./FormField";

interface FormDatePickerProps {
  label: string;
  value: string; // ISO format: YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  success?: string;
  hint?: string;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  className?: string;
  showClear?: boolean;
  /** Enables floating-label animation (default: true) */
  floatLabel?: boolean;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const [y, m, d] = dateStr.split("-");
    return `${MONTHS[parseInt(m) - 1]} ${parseInt(d)}, ${y}`;
  } catch {
    return dateStr;
  }
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

function isToday(year: number, month: number, day: number): boolean {
  const today = new Date();
  return (
    today.getFullYear() === year &&
    today.getMonth() === month &&
    today.getDate() === day
  );
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseYearNavigation(value: string): number {
  try {
    if (value) {
      const d = new Date(value + "T12:00:00");
      return d.getFullYear();
    }
  } catch { /* noop */ }
  return new Date().getFullYear();
}

export function FormDatePicker({
  label, value, onChange, placeholder, required, error: externalError,
  success, hint, minDate, maxDate, disabled, className = "",
  showClear = true, floatLabel = true,
}: FormDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [yearPicker, setYearPicker] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const year = parseYearNavigation(value);
    const month = value
      ? (() => { try { return new Date(value + "T12:00:00").getMonth(); } catch { return new Date().getMonth(); } })()
      : new Date().getMonth();
    return { year, month };
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  const hasError = !!externalError;
  const hasValue = value.length > 0;
  const isFloating = floatLabel && (focused || hasValue || open);

  // Close on click outside
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setYearPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const calendarDays = useMemo(() => {
    const { year, month } = viewDate;
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    const days: (number | null)[] = [];

    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);
    while (days.length % 7 !== 0) days.push(null);

    return days;
  }, [viewDate]);

  const isDisabled = useCallback(
    (day: number): boolean => {
      const date = formatDate(viewDate.year, viewDate.month, day);
      if (minDate && date < minDate) return true;
      if (maxDate && date > maxDate) return true;
      return false;
    },
    [viewDate, minDate, maxDate],
  );

  const prevMonth = () => {
    setYearPicker(false);
    if (viewDate.month === 0) setViewDate({ year: viewDate.year - 1, month: 11 });
    else setViewDate({ ...viewDate, month: viewDate.month - 1 });
  };

  const nextMonth = () => {
    setYearPicker(false);
    if (viewDate.month === 11) setViewDate({ year: viewDate.year + 1, month: 0 });
    else setViewDate({ ...viewDate, month: viewDate.month + 1 });
  };

  const handleSelect = (day: number) => {
    if (isDisabled(day)) return;
    onChange(formatDate(viewDate.year, viewDate.month, day));
    setOpen(false);
    setYearPicker(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
  };

  const handleToday = () => {
    const today = new Date();
    onChange(formatDate(today.getFullYear(), today.getMonth(), today.getDate()));
    setOpen(false);
    setYearPicker(false);
  };

  // Year range around current view year
  const YEAR_RANGE = 12;
  const yearList = useMemo(() => {
    const start = viewDate.year - YEAR_RANGE;
    return Array.from({ length: YEAR_RANGE * 2 + 1 }, (_, i) => start + i);
  }, [viewDate.year]);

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
      <div ref={containerRef} className="relative">
        {/* ── Floating label ── */}
        {floatLabel && (
          <motion.label
            htmlFor={inputId}
            className="absolute left-10 pointer-events-none z-20 transition-all duration-200 select-none"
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

        {/* ── Trigger ── */}
        <button
          id={inputId}
          type="button"
          onClick={() => {
            if (!disabled) {
              setOpen(!open);
              setYearPicker(false);
            }
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={disabled}
          className={`w-full flex items-center gap-2 rounded-xl text-sm text-left outline-none transition-all ${
            disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
          } ${floatLabel ? "pt-5 pb-2" : "py-3"} pl-10 pr-3`}
        >
          {/* ── Calendar icon ── */}
          <motion.div
            className="absolute left-3 pointer-events-none z-10"
            animate={{
              color: hasError
                ? "#fb7185"
                : focused || open
                  ? "#14b8a6"
                  : hasValue
                    ? "#94a3b8"
                    : "#475569",
            }}
            transition={{ duration: 0.2 }}
          >
            <Calendar className="w-4 h-4" />
          </motion.div>

          {/* ── Value or placeholder ── */}
          <div className="flex-1 min-w-0">
            {value ? (
              <span className="text-white truncate text-sm">
                {formatDisplayDate(value)}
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

          {/* ── Clear ── */}
          {showClear && value && (
            <button
              type="button"
              onClick={handleClear}
              className="text-slate-500 hover:text-slate-300 transition-colors"
              tabIndex={-1}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </button>

        {/* ── Focus indicator ── */}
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

        {/* ── Calendar dropdown ── */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-700/50 bg-slate-900/95 backdrop-blur-2xl shadow-2xl shadow-black/50 p-4"
            >
              {/* ── Month/Year header ── */}
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={prevMonth}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setYearPicker(!yearPicker)}
                  className="text-sm font-bold text-white hover:text-teal-400 transition-colors flex items-center gap-1.5"
                >
                  {MONTHS[viewDate.month]} {viewDate.year}
                  <ChevronsLeft className="w-3 h-3 opacity-60" />
                </button>

                <button
                  type="button"
                  onClick={nextMonth}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* ── Year grid (toggle) ── */}
              <AnimatePresence>
                {yearPicker ? (
                  <motion.div
                    key="years"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-5 gap-1 mb-3 max-h-48 overflow-y-auto scrollbar-thin">
                      {yearList.map((y) => {
                        const isSelected = y === viewDate.year;
                        const isCurrent = y === new Date().getFullYear();
                        return (
                          <button
                            key={y}
                            type="button"
                            onClick={() => {
                              setViewDate((prev) => ({ ...prev, year: y }));
                              setYearPicker(false);
                            }}
                            className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                              isSelected
                                ? "bg-teal-500 text-white"
                                : isCurrent
                                  ? "text-teal-400 bg-teal-500/10 hover:bg-teal-500/20"
                                  : "text-slate-400 hover:bg-slate-800/60"
                            }`}
                          >
                            {y}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                ) : (
                  /* ── Day headers ── */
                  <motion.div key="calendar">
                    <div className="grid grid-cols-7 gap-0.5 mb-1">
                      {DAYS.map((day) => (
                        <div
                          key={day}
                          className="text-center text-[10px] font-bold text-slate-500 uppercase py-1"
                        >
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* ── Calendar grid ── */}
                    <div className="grid grid-cols-7 gap-0.5">
                      {calendarDays.map((day, i) => {
                        if (day === null)
                          return <div key={`e-${i}`} />;
                        const selected =
                          value ===
                          formatDate(viewDate.year, viewDate.month, day);
                        const disabled = isDisabled(day);
                        const today = isToday(
                          viewDate.year,
                          viewDate.month,
                          day,
                        );

                        return (
                          <motion.button
                            key={day}
                            type="button"
                            onClick={() => handleSelect(day)}
                            disabled={disabled}
                            whileTap={disabled ? {} : { scale: 0.85 }}
                            className={`relative w-full aspect-square flex items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                              disabled
                                ? "text-slate-700 cursor-not-allowed"
                                : selected
                                  ? "bg-teal-500 text-white shadow-sm shadow-teal-500/25"
                                  : today
                                    ? "text-teal-400 bg-teal-500/10 hover:bg-teal-500/20"
                                    : "text-slate-300 hover:bg-slate-800/60"
                            }`}
                          >
                            {day}
                            {today && !selected && (
                              <motion.div
                                layoutId="today-dot"
                                className="absolute bottom-1 w-1 h-1 rounded-full bg-teal-400"
                              />
                            )}
                            {selected && (
                              <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-teal-500 rounded-full flex items-center justify-center"
                              >
                                <CheckCircle2 className="w-2 h-2 text-white" />
                              </motion.div>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>

                    {/* ── Today button ── */}
                    <div className="mt-3 pt-3 border-t border-slate-700/30">
                      <button
                        type="button"
                        onClick={handleToday}
                        className="w-full text-[10px] font-bold text-teal-400 hover:text-teal-300 transition-colors py-1"
                      >
                        Today
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </FormField>
  );
}
