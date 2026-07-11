"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell, Search, MapPin, Loader2, Sparkles,
  ChevronLeft, ChevronRight, X, Tag, Briefcase, Crown,
  SlidersHorizontal, DollarSign, Filter,
  WifiOff, Clock, GraduationCap,
  ChevronDown, ChevronUp, Sliders,
  ChevronsLeft, ChevronsRight,
  ArrowLeft, TrendingUp, ShieldCheck,
} from "lucide-react";
import type { ScrapedJob } from "@/lib/jobScraper";
import JobAlertBanner from "@/components/JobAlertBanner";
import JobCardModern from "@/components/JobCardModern";
import { EmptyState } from "@/components/ui";
import { getAlerts, saveAlert, requestNotificationPermission, startJobAlertPolling, JobAlert } from "@/lib/notifications";
import { getSavedJobs, saveJob as saveJobToLS, removeJob } from "@/lib/auth";
// ─── Constants ──────────────────────────────────────────────────────────────

const JOB_TYPES = ["Full-time", "Part-time", "Remote", "Internship", "Contract"] as const;
type FilterType = (typeof JOB_TYPES)[number];

const PAGE_SIZE = 12;

const CATEGORIES = [
  { label: "All", icon: Briefcase },
  { label: "Engineering", icon: Briefcase },
  { label: "Marketing", icon: TrendingUp },
  { label: "Design", icon: Sparkles },
  { label: "Sales", icon: Crown },
  { label: "Data Science", icon: TrendingUp },
  { label: "Support", icon: ShieldCheck },
  { label: "HR", icon: Crown },
  { label: "Finance", icon: DollarSign },
];

const SALARY_RANGES = [
  { label: "Any Salary", value: "" },
  { label: "Rs. 0 – 50,000", value: "0-50000" },
  { label: "Rs. 50,000 – 100,000", value: "50000-100000" },
  { label: "Rs. 100,000 – 200,000", value: "100000-200000" },
  { label: "Rs. 200,000+", value: "200000+" },
];

const CITY_OPTIONS = [
  { label: "Karachi", value: "karachi", emoji: "🌊" },
  { label: "Lahore", value: "lahore", emoji: "🌳" },
  { label: "Islamabad", value: "islamabad", emoji: "🏔️" },
  { label: "Rawalpindi", value: "rawalpindi", emoji: "🏙️" },
  { label: "Faisalabad", value: "faisalabad", emoji: "🏭" },
  { label: "Remote", value: "remote", emoji: "🌐" },
];

const EXPERIENCE_LEVELS = [
  { label: "Any Experience", value: "" },
  { label: "Fresh / Entry", value: "0-1" },
  { label: "Junior (1-2 yrs)", value: "1-2" },
  { label: "Mid (2-4 yrs)", value: "2-4" },
  { label: "Senior (3-5 yrs)", value: "3-5" },
  { label: "Lead (5+ yrs)", value: "5+" },
];

// ─── Helpers ────────────────────────────────────────────────────────────────

function parseSalaryNum(salary?: string): number {
  if (!salary) return 0;
  const nums = salary.match(/\d[\d,]*/g);
  if (!nums) return 0;
  return parseInt(nums[0].replace(/,/g, ""), 10) || 0;
}

function matchesSalary(jobSalary: string | undefined, filterValue: string): boolean {
  if (!filterValue) return true;
  const jobSalNum = parseSalaryNum(jobSalary);
  if (filterValue === "200000+") return jobSalNum >= 200000;
  const [min, max] = filterValue.split("-").map(Number);
  return jobSalNum >= min && jobSalNum <= max;
}

function matchesExperience(jobExp: string | undefined, filterValue: string): boolean {
  if (!filterValue) return true;
  if (!jobExp) return false;
  const jobNums = jobExp.match(/\d+/g);
  if (!jobNums) return false;
  const jobYears = parseInt(jobNums[0], 10);
  if (filterValue === "0-1") return jobYears <= 1;
  if (filterValue === "1-2") return jobYears >= 1 && jobYears <= 2;
  if (filterValue === "2-4") return jobYears >= 2 && jobYears <= 4;
  if (filterValue === "3-5") return jobYears >= 3 && jobYears <= 5;
  if (filterValue === "5+") return jobYears >= 5;
  return true;
}

// ─── Skeleton Loader ────────────────────────────────────────────────────────

function JobCardSkeleton() {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 space-y-4 overflow-hidden relative">
      {/* Shimmer overlay */}
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/[0.03] to-transparent" />
      
      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-xl bg-white/[0.05] shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="h-4 w-3/4 rounded-lg bg-white/[0.05]" />
          <div className="h-3.5 w-1/2 rounded-lg bg-white/[0.04]" />
        </div>
        <div className="w-9 h-9 rounded-lg bg-white/[0.04]" />
      </div>
      <div className="flex gap-1.5">
        <div className="h-6 w-16 rounded-full bg-white/[0.05]" />
        <div className="h-6 w-20 rounded-full bg-white/[0.05]" />
        <div className="h-6 w-14 rounded-full bg-white/[0.05]" />
      </div>
      <div className="flex items-center justify-between pt-1">
        <div className="h-4 w-28 rounded-lg bg-white/[0.05]" />
        <div className="h-4 w-12 rounded-lg bg-white/[0.05]" />
      </div>
      <div className="pt-4 border-t border-white/[0.06] flex items-center gap-2">
        <div className="h-6 w-24 rounded-lg bg-white/[0.05]" />
        <div className="flex-1" />
        <div className="h-8 w-20 rounded-lg bg-white/[0.05]" />
      </div>
    </div>
  );
}

// ─── Filter Sidebar ─────────────────────────────────────────────────────────

function FilterSidebar({
  activeFilters, setActiveFilters,
  selectedCities, setSelectedCities,
  selectedCategory, setSelectedCategory,
  selectedSalary, setSelectedSalary,
  selectedExperience, setSelectedExperience,
  hasActiveFilters, clearFilters,
  resultCount,
  hideHeader,
}: {
  activeFilters: FilterType[];
  setActiveFilters: React.Dispatch<React.SetStateAction<FilterType[]>>;
  selectedCities: string[];
  setSelectedCities: React.Dispatch<React.SetStateAction<string[]>>;
  selectedCategory: string;
  setSelectedCategory: React.Dispatch<React.SetStateAction<string>>;
  selectedSalary: string;
  setSelectedSalary: React.Dispatch<React.SetStateAction<string>>;
  selectedExperience: string;
  setSelectedExperience: React.Dispatch<React.SetStateAction<string>>;
  hasActiveFilters: boolean;
  clearFilters: () => void;
  resultCount: number;
  hideHeader?: boolean;
}) {
  const [showSalary, setShowSalary] = useState(true);
  const [showExperience, setShowExperience] = useState(true);
  const [showCities, setShowCities] = useState(true);
  const [showCategories, setShowCategories] = useState(true);
  const [showJobType, setShowJobType] = useState(true);

  return (
    <div className="sticky top-24 rounded-2xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-xl p-5 max-h-[calc(100vh-8rem)] overflow-y-auto scrollbar-none space-y-5 shadow-[0_4px_24px_rgba(0,0,0,0.2)]">
      {!hideHeader && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-bold text-white">Filters</span>
            <span className="text-[10px] font-semibold text-slate-500 bg-white/[0.05] px-1.5 py-0.5 rounded-full">{resultCount}</span>
          </div>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors">
              Clear all
            </button>
          )}
        </div>
      )}

      {/* ── Cities ──────────────────────────────────────────────────── */}
      <div className="space-y-2.5">
        <button
          onClick={() => setShowCities(!showCities)}
          className="flex items-center justify-between w-full text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 group"
        >
          <span className="flex items-center gap-1.5"><MapPin className="w-3 h-3" />Location</span>
          <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${showCities ? "" : "-rotate-90"}`} />
        </button>
        <AnimatePresence initial={false}>
          {showCities && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden space-y-1"
            >
              {CITY_OPTIONS.map((c) => {
                const checked = selectedCities.includes(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() =>
                      setSelectedCities((prev) =>
                        prev.includes(c.value)
                          ? prev.filter((x) => x !== c.value)
                          : [...prev, c.value]
                      )
                    }
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                      checked
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                    }`}
                  >
                    <span className="text-sm">{c.emoji}</span>
                    <span className="flex-1 text-left">{c.label}</span>
                    {checked && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center"
                      >
                        <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </motion.div>
                    )}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="h-px bg-white/[0.06]" />

      {/* ── Categories ───────────────────────────────────────────────── */}
      <div className="space-y-2.5">
        <button
          onClick={() => setShowCategories(!showCategories)}
          className="flex items-center justify-between w-full text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 group"
        >
          <span className="flex items-center gap-1.5"><Tag className="w-3 h-3" />Category</span>
          <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${showCategories ? "" : "-rotate-90"}`} />
        </button>
        <AnimatePresence initial={false}>
          {showCategories && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden space-y-1"
            >
              {CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.label;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => setSelectedCategory(cat.label)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{cat.label}</span>
                    {isActive && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400"
                      />
                    )}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="h-px bg-white/[0.06]" />

      {/* ── Job Type ─────────────────────────────────────────────────── */}
      <div className="space-y-2.5">
        <button
          onClick={() => setShowJobType(!showJobType)}
          className="flex items-center justify-between w-full text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 group"
        >
          <span className="flex items-center gap-1.5"><Briefcase className="w-3 h-3" />Job Type</span>
          <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${showJobType ? "" : "-rotate-90"}`} />
        </button>
        <AnimatePresence initial={false}>
          {showJobType && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap gap-1.5">
                {JOB_TYPES.map((f) => {
                  const active = activeFilters.includes(f);
                  return (
                    <motion.button
                      key={f}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() =>
                        setActiveFilters((prev) =>
                          prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
                        )
                      }
                      className={`px-3 py-1.5 rounded-full text-[10px] font-bold border transition-all duration-200 ${
                        active
                          ? "bg-emerald-500 border-emerald-500 text-white shadow-lg shadow-emerald-500/20"
                          : "border-white/[0.08] text-slate-400 hover:text-white hover:border-emerald-500/40 bg-transparent"
                      }`}
                    >
                      {f}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="h-px bg-white/[0.06]" />

      {/* ── Salary ───────────────────────────────────────────────────── */}
      <div className="space-y-2.5">
        <button
          onClick={() => setShowSalary(!showSalary)}
          className="flex items-center justify-between w-full text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 group"
        >
          <span className="flex items-center gap-1.5"><DollarSign className="w-3 h-3" />Salary</span>
          <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${showSalary ? "" : "-rotate-90"}`} />
        </button>
        <AnimatePresence initial={false}>
          {showSalary && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden space-y-1"
            >
              {SALARY_RANGES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setSelectedSalary(r.value)}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    selectedSalary === r.value
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="h-px bg-white/[0.06]" />

      {/* ── Experience ───────────────────────────────────────────────── */}
      <div className="space-y-2.5">
        <button
          onClick={() => setShowExperience(!showExperience)}
          className="flex items-center justify-between w-full text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 group"
        >
          <span className="flex items-center gap-1.5"><GraduationCap className="w-3 h-3" />Experience</span>
          <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${showExperience ? "" : "-rotate-90"}`} />
        </button>
        <AnimatePresence initial={false}>
          {showExperience && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden space-y-1"
            >
              {EXPERIENCE_LEVELS.map((exp) => (
                <button
                  key={exp.value}
                  type="button"
                  onClick={() => setSelectedExperience(exp.value)}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    selectedExperience === exp.value
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  {exp.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Pagination ────────────────────────────────────────────────────────────

function Pagination({ page, totalPages, setPage }: { page: number; totalPages: number; setPage: (p: number) => void }) {
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const delta = 1; // pages to show around current

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= page - delta && i <= page + delta)) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== "...") {
        pages.push("...");
      }
    }
    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center justify-center gap-1.5 pt-8 pb-4"
    >
      {/* First page */}
      <button
        type="button"
        disabled={page === 1}
        onClick={() => setPage(1)}
        className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 disabled:opacity-20 hover:text-white hover:bg-white/[0.06] transition-all duration-200"
      >
        <ChevronsLeft className="w-4 h-4" />
      </button>

      {/* Previous */}
      <button
        type="button"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
        className="w-9 h-9 flex items-center justify-center rounded-lg border border-white/[0.06] text-slate-400 disabled:opacity-30 hover:text-white hover:bg-white/[0.06] transition-all duration-200"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {/* Page numbers */}
      <div className="flex items-center gap-1">
        {getPageNumbers().map((p, i) =>
          typeof p === "string" ? (
            <span key={`ellipsis-${i}`} className="w-8 text-center text-[10px] text-slate-600 font-bold tracking-widest">
              •••
            </span>
          ) : (
            <motion.button
              key={p}
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setPage(p)}
              className={`relative min-w-[36px] h-9 flex items-center justify-center rounded-lg text-sm font-semibold transition-all duration-200 ${
                p === page
                  ? "text-white"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              {p === page && (
                <motion.div
                  layoutId="pagination-active"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-lg bg-emerald-600 shadow-lg shadow-emerald-600/30"
                />
              )}
              <span className="relative z-10">{p}</span>
            </motion.button>
          )
        )}
      </div>

      {/* Next */}
      <button
        type="button"
        disabled={page === totalPages}
        onClick={() => setPage(page + 1)}
        className="w-9 h-9 flex items-center justify-center rounded-lg border border-white/[0.06] text-slate-400 disabled:opacity-30 hover:text-white hover:bg-white/[0.06] transition-all duration-200"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Last page */}
      <button
        type="button"
        disabled={page === totalPages}
        onClick={() => setPage(totalPages)}
        className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 disabled:opacity-20 hover:text-white hover:bg-white/[0.06] transition-all duration-200"
      >
        <ChevronsRight className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN JOBS PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function JobsPage() {
  const router = useRouter();
  const [jobTitle, setJobTitle] = useState("");
  const [city, setCity] = useState("");
  const [activeFilters, setActiveFilters] = useState<FilterType[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedSalary, setSelectedSalary] = useState("");
  const [selectedExperience, setSelectedExperience] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [jobs, setJobs] = useState<ScrapedJob[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [page, setPage] = useState(1);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alerts, setAlerts] = useState<JobAlert[]>([]);
  const [keywords, setKeywords] = useState("");
  const [alertCity, setAlertCity] = useState("");
  const [alertJobType, setAlertJobType] = useState("Full-time");
  const [notifyVia, setNotifyVia] = useState<JobAlert["notifyVia"]>("Browser");

  // Load saved jobs and alerts
  useEffect(() => {
    const saved = getSavedJobs();
    setSavedJobIds(new Set(saved.map((j) => j.id)));
  }, []);

  useEffect(() => {
    setAlerts(getAlerts());
    const stopPolling = startJobAlertPolling();
    return stopPolling;
  }, []);

  const runSearch = useCallback(async () => {
    setIsLoading(true);
    setHasSearched(true);
    setIsOffline(false);
    setPage(1);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOffline(true);
      setJobs([]);
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: jobTitle || "jobs", city }),
      });
      if (!res.ok) throw new Error("api_error");
      const data = await res.json();
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
    } catch {
      setJobs([]);
    } finally {
      setIsLoading(false);
    }
  }, [jobTitle, city]);

  const filteredJobs = useMemo(() => {
    let result = [...jobs];

    if (activeFilters.length > 0) {
      result = result.filter((j) =>
        activeFilters.some((f) => j.type?.toLowerCase().includes(f.toLowerCase()))
      );
    }

    if (selectedCities.length > 0) {
      result = result.filter((j) =>
        selectedCities.some((c) => j.location.toLowerCase().includes(c))
      );
    }

    if (selectedCategory && selectedCategory !== "All") {
      result = result.filter((j) => j.category?.toLowerCase() === selectedCategory.toLowerCase());
    }

    if (selectedSalary) {
      result = result.filter((j) => matchesSalary(j.salary, selectedSalary));
    }

    if (selectedExperience) {
      result = result.filter((j) => matchesExperience(j.experience, selectedExperience));
    }

    return result;
  }, [jobs, activeFilters, selectedCities, selectedCategory, selectedSalary, selectedExperience]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const pagedJobs = filteredJobs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const hasActiveFilters =
    activeFilters.length > 0 ||
    selectedCities.length > 0 ||
    selectedCategory !== "All" ||
    !!selectedSalary ||
    !!selectedExperience;

  const clearFilters = () => {
    setActiveFilters([]);
    setSelectedCities([]);
    setSelectedCategory("All");
    setSelectedSalary("");
    setSelectedExperience("");
    setPage(1);
  };

  const handleAiApply = (job: ScrapedJob) => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("pakhelper_selected_job", JSON.stringify(job));
    }
    const params = new URLSearchParams({
      title: job.title,
      company: job.company,
      location: job.location || "",
      salary: job.salary || "",
      url: job.url || "",
    });
    router.push(`/jobs/apply?${params.toString()}`);
  };

  const handleSaveJob = (job: ScrapedJob) => {
    if (savedJobIds.has(job.id)) {
      removeJob(job.id);
      setSavedJobIds((prev) => {
        const next = new Set(prev);
        next.delete(job.id);
        return next;
      });
    } else {
      saveJobToLS({
        id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        url: job.url,
        savedAt: new Date().toISOString(),
      });
      setSavedJobIds((prev) => new Set(prev).add(job.id));
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-dvh bg-[#0B1220]">
      {/* ═══════════════════════════════════════════════════════════════════
           HEADER
           ═══════════════════════════════════════════════════════════════ */}
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#0B1220]/80 backdrop-blur-2xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors text-slate-400 hover:text-white"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/25">
                  <Briefcase className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-white tracking-tight leading-none">Jobs</h1>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">Find your next opportunity</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Mobile filter toggle */}
              <button
                type="button"
                onClick={() => setShowMobileFilters(true)}
                className="lg:hidden relative w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors text-slate-400 hover:text-white"
              >
                <SlidersHorizontal className="w-5 h-5" />
                {hasActiveFilters && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-400"
                  />
                )}
              </button>

              {/* Alert button */}
              <button
                type="button"
                onClick={() => setShowAlertModal(true)}
                className="relative w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors text-slate-400 hover:text-white"
              >
                <Bell className="w-5 h-5" />
                {alerts.length > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full bg-emerald-400"
                  />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ═══════════════════════════════════════════════════════════════════
           MAIN CONTENT
           ═══════════════════════════════════════════════════════════════ */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* ── LinkedIn Premium Style Search ─────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative"
        >
          {/* Alert Banner */}
          <JobAlertBanner />

          {/* Search Form */}
          <form
            onSubmit={(e) => { e.preventDefault(); runSearch(); }}
            className="relative mt-6 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.01] backdrop-blur-2xl p-1 shadow-[0_4px_30px_rgba(0,0,0,0.3)]"
          >
            {/* Gradient accent line */}
            <div className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent" />

            <div className="flex flex-col sm:flex-row gap-0 sm:gap-0">
              {/* Job Title Input */}
              <div className="flex-1 flex items-center gap-3 px-4 py-3.5 sm:py-3 rounded-t-2xl sm:rounded-l-2xl sm:rounded-tr-none border-b sm:border-b-0 sm:border-r border-white/[0.06] group focus-within:bg-white/[0.02] transition-colors">
                <Search className="h-5 w-5 text-emerald-400/60 group-focus-within:text-emerald-400 transition-colors shrink-0" />
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Job title, keyword, or company"
                  className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none font-medium"
                />
                {/* Quick suggestions */}
                {!jobTitle && (
                  <div className="hidden sm:flex items-center gap-1.5 text-[9px] text-slate-600 shrink-0">
                    <button type="button" onClick={() => setJobTitle("Frontend Developer")} className="px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08] hover:text-slate-300 transition-colors">Frontend</button>
                    <button type="button" onClick={() => setJobTitle("React Developer")} className="px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08] hover:text-slate-300 transition-colors">React</button>
                    <button type="button" onClick={() => setJobTitle("Python Developer")} className="px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08] hover:text-slate-300 transition-colors">Python</button>
                  </div>
                )}
              </div>

              {/* City Input */}
              <div className="sm:w-52 flex items-center gap-3 px-4 py-3.5 sm:py-3 border-b sm:border-b-0 sm:border-r border-white/[0.06] group focus-within:bg-white/[0.02] transition-colors">
                <MapPin className="h-5 w-5 text-emerald-400/60 group-focus-within:text-emerald-400 transition-colors shrink-0" />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none font-medium"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="relative inline-flex items-center justify-center gap-2.5 px-8 py-3.5 sm:py-3 rounded-b-2xl sm:rounded-r-2xl sm:rounded-bl-none bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-sm font-bold transition-all duration-300 disabled:opacity-50 active:scale-[0.98] overflow-hidden group/search"
              >
                {/* Shimmer */}
                <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.1),transparent)] bg-[length:200%_100%] animate-shimmer opacity-0 group-hover/search:opacity-100 transition-opacity duration-500" />
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                ) : (
                  <>
                    <Search className="w-4 h-4 relative z-10" />
                    <span className="relative z-10">Search</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>

        {/* ── Content Area: Sidebar + Results ───────────────────────── */}
        <div className="flex gap-6">
          {/* Desktop Filters Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0">
            <FilterSidebar
              activeFilters={activeFilters}
              setActiveFilters={setActiveFilters}
              selectedCities={selectedCities}
              setSelectedCities={setSelectedCities}
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
              selectedSalary={selectedSalary}
              setSelectedSalary={setSelectedSalary}
              selectedExperience={selectedExperience}
              setSelectedExperience={setSelectedExperience}
              hasActiveFilters={hasActiveFilters}
              clearFilters={clearFilters}
              resultCount={filteredJobs.length}
            />
          </aside>

          {/* Results Area */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* Results header */}
            {!isLoading && hasSearched && pagedJobs.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">
                    <span className="text-white font-semibold">{filteredJobs.length}</span> jobs found
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-500">
                    Page {page} of {totalPages}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <Clock className="w-3 h-3" />
                  Sorted by relevance
                </div>
              </motion.div>
            )}

            {/* ── Loading Skeletons ─────────────────────────────────── */}
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <JobCardSkeleton key={i} />
                ))}
              </div>
            ) : pagedJobs.length === 0 ? (
              <div className="py-8">
                {isOffline ? (
                  <EmptyState
                    variant="offline"
                    title="You're offline"
                    description="Connect to the internet and try again."
                    action={{ label: "Try Again", onClick: runSearch, icon: Search }}
                  />
                ) : !hasSearched ? (
                  <EmptyState
                    variant="search"
                    title="Ready to find your next role?"
                    description="Enter a job title and location above to start searching."
                    hint="You can try &quot;Software Engineer&quot; or &quot;React Developer&quot; in cities like Lahore or Karachi"
                  />
                ) : (
                  <EmptyState
                    variant="jobs"
                    title="No jobs match your filters"
                    description={hasActiveFilters ? "Try adjusting your filters or search keywords." : "Try different keywords or expand your search."}
                    action={hasActiveFilters ? { label: "Clear Filters", onClick: clearFilters, icon: Filter } : undefined}
                  />
                )}
              </div>
            ) : (
              /* ── Job Cards Grid ─────────────────────────────────────── */
              <>
                <motion.div layout className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <AnimatePresence mode="popLayout">
                    {pagedJobs.map((job, idx) => (
                      <JobCardModern
                        key={job.id}
                        job={job}
                        isSaved={savedJobIds.has(job.id)}
                        onSave={handleSaveJob}
                        onApply={handleAiApply}
                        index={idx}
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>

                {/* ── Pagination ─────────────────────────────────────────── */}
                <Pagination page={page} totalPages={totalPages} setPage={setPage} />
              </>
            )}
          </div>
        </div>
      </main>

      {/* ═══════════════════════════════════════════════════════════════════
           MOBILE FILTERS DRAWER
           ═══════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showMobileFilters && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMobileFilters(false)}
              className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="fixed top-0 right-0 z-40 h-full w-80 max-w-[85vw] bg-[#0B1220]/95 backdrop-blur-2xl border-l border-white/[0.08] shadow-2xl flex flex-col lg:hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-emerald-400" />
                  Filters
                </h3>
                <button
                  onClick={() => setShowMobileFilters(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/[0.04] text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 scrollbar-none">
                <FilterSidebar
                  activeFilters={activeFilters}
                  setActiveFilters={setActiveFilters}
                  selectedCities={selectedCities}
                  setSelectedCities={setSelectedCities}
                  selectedCategory={selectedCategory}
                  setSelectedCategory={setSelectedCategory}
                  selectedSalary={selectedSalary}
                  setSelectedSalary={setSelectedSalary}
                  selectedExperience={selectedExperience}
                  setSelectedExperience={setSelectedExperience}
                  hasActiveFilters={hasActiveFilters}
                  clearFilters={clearFilters}
                  resultCount={filteredJobs.length}
                  hideHeader
                />
              </div>

              <div className="px-5 py-4 border-t border-white/[0.06]">
                <button
                  onClick={() => setShowMobileFilters(false)}
                  className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 py-3 text-sm font-bold text-white transition-all active:scale-[0.98]"
                >
                  View {filteredJobs.length} Jobs
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════════════════════════
           JOB ALERT MODAL
           ═══════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showAlertModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAlertModal(false)}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            >
              <div className="relative w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-white/[0.08] bg-[#0B1220]/95 backdrop-blur-2xl p-6 shadow-2xl">
                {/* Decorative gradient */}
                <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-40 h-40 bg-emerald-500/10 rounded-full blur-[80px] pointer-events-none" />

                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                        <Bell className="h-5 w-5 text-emerald-400" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">Job Alert</h2>
                        <p className="text-[10px] text-slate-500">Get notified about new jobs</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowAlertModal(false)}
                      className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-white/[0.04] text-slate-400 hover:text-white transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!keywords) return;
                      if (notifyVia !== "Email") requestNotificationPermission();
                      saveAlert({
                        id: crypto.randomUUID(),
                        keywords,
                        city: alertCity,
                        jobType: alertJobType,
                        notifyVia,
                        createdAt: new Date().toISOString(),
                      });
                      setKeywords("");
                      setAlertCity("");
                      setNotifyVia("Browser");
                      setShowAlertModal(false);
                    }}
                    className="space-y-4"
                  >
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                        <Tag className="h-3.5 w-3.5 text-emerald-400" />
                        Keywords
                      </label>
                      <input
                        type="text"
                        value={keywords}
                        onChange={(e) => setKeywords(e.target.value)}
                        placeholder="e.g. React Developer, Frontend"
                        required
                        className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/50 focus:bg-white/[0.06] transition-all"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                          <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                          City
                        </label>
                        <input
                          type="text"
                          value={alertCity}
                          onChange={(e) => setAlertCity(e.target.value)}
                          placeholder="e.g. Lahore"
                          className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/50 focus:bg-white/[0.06] transition-all"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                          <Briefcase className="h-3.5 w-3.5 text-emerald-400" />
                          Job Type
                        </label>
                        <select
                          value={alertJobType}
                          onChange={(e) => setAlertJobType(e.target.value)}
                          className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500/50 transition-all"
                        >
                          {JOB_TYPES.map((t) => (
                            <option key={t} value={t} className="bg-[#0B1220]">{t}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">Notify via</label>
                      <div className="flex gap-2">
                        {(["Browser", "Email", "Both"] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setNotifyVia(opt)}
                            className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 ${
                              notifyVia === opt
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                                : "border-white/[0.08] text-slate-400 hover:text-white hover:border-white/[0.15]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 py-3 text-sm font-bold text-white transition-all active:scale-[0.98] shadow-lg shadow-emerald-600/20"
                    >
                      Create Alert
                    </button>
                  </form>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
