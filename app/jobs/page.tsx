"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Search,
  MapPin,
  Loader2,
  ExternalLink,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  X,
  Trash2,
  Tag,
  Briefcase,
  Crown,
  Heart,
  SlidersHorizontal,
  DollarSign,
  GraduationCap,
  Building2,
  Filter,
  WifiOff,
  Clock,
} from "lucide-react";
import type { ScrapedJob } from "@/lib/jobScraper";
import JobAlertBanner from "@/components/JobAlertBanner";
import {
  getAlerts,
  saveAlert,
  deleteAlert,
  requestNotificationPermission,
  startJobAlertPolling,
  JobAlert,
} from "@/lib/notifications";
import { getSavedJobs, saveJob as saveJobToLS, removeJob } from "@/lib/auth";

// ─── Constants ───────────────────────────────────────────────────────────────
const NOTIFY_OPTIONS: JobAlert["notifyVia"][] = ["Browser", "Email", "Both"];
const JOB_TYPES = ["Full-time", "Part-time", "Remote", "Internship"];

const FILTERS = ["Full-time", "Part-time", "Remote", "Internship"] as const;
type FilterType = (typeof FILTERS)[number];

const PAGE_SIZE = 9;

const CATEGORIES = [
  "All",
  "Engineering",
  "Marketing",
  "Design",
  "Sales",
  "Data Science",
  "Support",
  "HR",
  "Finance",
];

const SALARY_RANGES = [
  { label: "Any Salary", value: "" },
  { label: "Rs. 0 – 50,000", value: "0-50000" },
  { label: "Rs. 50,000 – 100,000", value: "50000-100000" },
  { label: "Rs. 100,000 – 200,000", value: "100000-200000" },
  { label: "Rs. 200,000+", value: "200000+" },
];

const EXPERIENCE_LEVELS = [
  { label: "Any Experience", value: "" },
  { label: "0-1 years (Fresher)", value: "0-1" },
  { label: "1-3 years", value: "1-3" },
  { label: "2-4 years", value: "2-4" },
  { label: "3-5+ years", value: "3-5" },
];

const CITY_FILTERS = [
  { label: "Karachi", value: "karachi" },
  { label: "Lahore", value: "lahore" },
  { label: "Islamabad", value: "islamabad" },
  { label: "Remote", value: "remote" },
];

const SOURCE_COLORS: Record<string, string> = {
  "Rozee.pk": "bg-orange-500/15 text-orange-400 border-orange-500/30",
  "LinkedIn": "bg-blue-500/15 text-blue-400 border-blue-500/30",
  "Indeed": "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "??";
}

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
  return jobExp?.toLowerCase().includes(filterValue.toLowerCase()) ?? false;
}

// ─── Skeleton Card ───────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="rounded-xl border border-slate-800 bg-navy-900/60 p-5 animate-pulse">
      <div className="flex items-start gap-3 mb-4">
        <div className="h-12 w-12 rounded-xl bg-slate-800 shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded bg-slate-800" />
          <div className="h-3 w-1/2 rounded bg-slate-800" />
        </div>
      </div>
      <div className="space-y-2 mb-4">
        <div className="flex gap-2">
          <div className="h-5 w-20 rounded-full bg-slate-800" />
          <div className="h-5 w-24 rounded-full bg-slate-800" />
        </div>
        <div className="h-3 w-2/3 rounded bg-slate-800" />
        <div className="h-3 w-1/3 rounded bg-slate-800" />
      </div>
      <div className="flex items-center justify-between pt-3 border-t border-slate-800">
        <div className="h-6 w-20 rounded bg-slate-800" />
        <div className="h-9 w-28 rounded-lg bg-slate-800" />
      </div>
    </div>
  );
}

// ─── AI Match Score Badge ────────────────────────────────────────────────────
function AiMatchBadge({ score = 85 }: { score?: number }) {
  const color =
    score >= 90
      ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
      : score >= 75
      ? "text-teal-400 border-teal-500/30 bg-teal-500/10"
      : "text-amber-400 border-amber-500/30 bg-amber-500/10";

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${color}`}
      title="AI Match Score"
    >
      <Sparkles className="w-3 h-3" />
      {score}% Match
    </span>
  );
}

// ─── Save Button with Heart Animation ────────────────────────────────────────
function SaveButton({
  saved,
  onToggle,
}: {
  saved: boolean;
  onToggle: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      whileTap={{ scale: 0.75 }}
      className={`w-8 h-8 flex items-center justify-center rounded-full transition-all ${
        saved
          ? "bg-rose-500/20 text-rose-400"
          : "bg-slate-800/60 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
      }`}
      aria-label={saved ? "Unsave job" : "Save job"}
    >
      <motion.div
        key={saved ? "saved" : "unsaved"}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 15 }}
      >
        {saved ? (
          <Heart className="w-4 h-4 fill-rose-400" />
        ) : (
          <Heart className="w-4 h-4" />
        )}
      </motion.div>
    </motion.button>
  );
}

// ─── Source Badge ────────────────────────────────────────────────────────────
function SourceBadge({ source }: { source?: string }) {
  if (!source) return null;
  const colorClass = SOURCE_COLORS[source] || "bg-slate-500/15 text-slate-400 border-slate-500/30";
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${colorClass}`}
    >
      <Building2 className="w-2.5 h-2.5" />
      {source}
    </span>
  );
}

// ─── Pagination ──────────────────────────────────────────────────────────────
function Pagination({
  page,
  totalPages,
  setPage,
}: {
  page: number;
  totalPages: number;
  setPage: (p: number) => void;
}) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  const visiblePages = pages.filter((p) => {
    if (totalPages <= 5) return true;
    if (p === 1 || p === totalPages) return true;
    if (Math.abs(p - page) <= 1) return true;
    return false;
  });

  return (
    <div className="flex items-center justify-center gap-1.5 pt-6">
      <motion.button
        whileTap={{ scale: 0.9 }}
        type="button"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
        className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-700 text-slate-300 disabled:opacity-30 hover:bg-slate-800 transition-colors"
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" />
      </motion.button>

      <AnimatePresence mode="popLayout">
        {visiblePages.map((p, idx) => {
          const showEllipsisBefore =
            idx > 0 && p - visiblePages[idx - 1] > 1;
          return (
            <div key={p} className="flex items-center gap-1.5">
              {showEllipsisBefore && (
                <span className="text-slate-600 text-sm px-1">...</span>
              )}
              <motion.button
                layout
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                type="button"
                onClick={() => setPage(p)}
                className={`min-w-[36px] h-9 flex items-center justify-center rounded-lg text-sm font-semibold transition-all ${
                  p === page
                    ? "bg-teal-600 text-white shadow-lg shadow-teal-600/30"
                    : "border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {p}
              </motion.button>
            </div>
          );
        })}
      </AnimatePresence>

      <motion.button
        whileTap={{ scale: 0.9 }}
        type="button"
        disabled={page === totalPages}
        onClick={() => setPage(page + 1)}
        className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-700 text-slate-300 disabled:opacity-30 hover:bg-slate-800 transition-colors"
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" />
      </motion.button>
    </div>
  );
}

// ─── Filter Sidebar ──────────────────────────────────────────────────────────
function FilterSidebar({
  selectedCities,
  onCityToggle,
  selectedCategory,
  onCategoryChange,
  selectedSalary,
  onSalaryChange,
  selectedExperience,
  onExperienceChange,
  activeFilters,
  onFilterToggle,
  onClearAll,
  hasActiveFilters,
}: {
  selectedCities: string[];
  onCityToggle: (city: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  selectedSalary: string;
  onSalaryChange: (sal: string) => void;
  selectedExperience: string;
  onExperienceChange: (exp: string) => void;
  activeFilters: FilterType[];
  onFilterToggle: (f: FilterType) => void;
  onClearAll: () => void;
  hasActiveFilters: boolean;
}) {
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-white font-bold text-sm">
          <Filter className="w-4 h-4 text-teal-400" />
          Filters
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-[11px] font-semibold text-teal-400 hover:text-teal-300 transition-colors"
          >
            Clear All
          </button>
        )}
      </div>

      {/* City */}
      <div className="space-y-2.5">
        <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <MapPin className="w-3 h-3" />
          City
        </h4>
        <div className="space-y-1.5">
          {CITY_FILTERS.map((city) => {
            const checked = selectedCities.includes(city.value);
            return (
              <label
                key={city.value}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-all ${
                  checked
                    ? "bg-teal-500/10 border border-teal-500/20"
                    : "hover:bg-slate-800/50 border border-transparent"
                }`}
              >
                <div
                  className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
                    checked
                      ? "bg-teal-600 border-teal-600"
                      : "border-slate-600 bg-transparent"
                  }`}
                >
                  {checked && (
                    <motion.svg
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="w-3 h-3 text-white"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </motion.svg>
                  )}
                </div>
                <span
                  className={`text-xs font-medium ${
                    checked ? "text-teal-300" : "text-slate-300"
                  }`}
                >
                  {city.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-slate-800/60" />

      {/* Category */}
      <div className="space-y-2.5">
        <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <Tag className="w-3 h-3" />
          Category
        </h4>
        <select
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-navy-950 px-3 py-2.5 text-xs text-white outline-none focus:border-teal-500 transition-colors"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c} className="bg-navy-950">
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Divider */}
      <div className="h-px bg-slate-800/60" />

      {/* Job Type */}
      <div className="space-y-2.5">
        <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <Briefcase className="w-3 h-3" />
          Job Type
        </h4>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => {
            const active = activeFilters.includes(f);
            return (
              <button
                key={f}
                type="button"
                onClick={() => onFilterToggle(f)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-bold border transition-all ${
                  active
                    ? "bg-teal-600 border-teal-600 text-white shadow-sm"
                    : "border-slate-700 text-slate-400 hover:border-teal-600/60 hover:text-white bg-transparent"
                }`}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-slate-800/60" />

      {/* Salary Range */}
      <div className="space-y-2.5">
        <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <DollarSign className="w-3 h-3" />
          Salary
        </h4>
        <div className="space-y-1">
          {SALARY_RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => onSalaryChange(r.value)}
              className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                selectedSalary === r.value
                  ? "bg-teal-500/10 text-teal-300 border border-teal-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-slate-800/60" />

      {/* Experience */}
      <div className="space-y-2.5">
        <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <GraduationCap className="w-3 h-3" />
          Experience
        </h4>
        <div className="space-y-1">
          {EXPERIENCE_LEVELS.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => onExperienceChange(r.value)}
              className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                selectedExperience === r.value
                  ? "bg-teal-500/10 text-teal-300 border border-teal-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Results Summary ─────────────────────────────────────────────────────────
function ResultsSummary({
  total,
  showing,
  hasFilters,
}: {
  total: number;
  showing: number;
  hasFilters: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-xs text-slate-500">
      <p>
        {hasFilters ? "Filtered " : ""}
        <span className="text-slate-300 font-semibold">{showing}</span> of{" "}
        <span className="text-slate-300 font-semibold">{total}</span> jobs dikh
        rahe hain
      </p>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═════════════════════════════════════════════════════════════════════════════
export default function JobsPage() {
  const router = useRouter();

  // ── Search state ─────────────────────────────────────────────────────────
  const [jobTitle, setJobTitle] = useState("");
  const [city, setCity] = useState("");
  const [activeFilters, setActiveFilters] = useState<FilterType[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedSalary, setSelectedSalary] = useState("");
  const [selectedExperience, setSelectedExperience] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // ── Data state ──────────────────────────────────────────────────────────
  const [jobs, setJobs] = useState<ScrapedJob[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [page, setPage] = useState(1);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());

  // ── Job alerts modal state ──────────────────────────────────────────────
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alerts, setAlerts] = useState<JobAlert[]>([]);
  const [keywords, setKeywords] = useState("");
  const [alertCity, setAlertCity] = useState("");
  const [alertJobType, setAlertJobType] = useState(JOB_TYPES[0]);
  const [notifyVia, setNotifyVia] = useState<JobAlert["notifyVia"]>("Browser");

  // ── Load saved jobs on mount ────────────────────────────────────────────
  useEffect(() => {
    const saved = getSavedJobs();
    setSavedJobIds(new Set(saved.map((j) => j.id)));
  }, []);

  useEffect(() => {
    setAlerts(getAlerts());
    const stopPolling = startJobAlertPolling();
    return stopPolling;
  }, []);

  const refreshAlerts = () => setAlerts(getAlerts());

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keywords) return;

    if (notifyVia !== "Email") {
      await requestNotificationPermission();
    }

    saveAlert({
      id: crypto.randomUUID(),
      keywords,
      city: alertCity,
      jobType: alertJobType,
      notifyVia,
      createdAt: new Date().toISOString(),
    });

    refreshAlerts();
    setKeywords("");
    setAlertCity("");
    setNotifyVia("Browser");
  };

  const handleDeleteAlert = (id: string) => {
    deleteAlert(id);
    refreshAlerts();
  };

  // ── Search ──────────────────────────────────────────────────────────────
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
    } catch (err) {
      console.error(err);
      setJobs([]);
    } finally {
      setIsLoading(false);
    }
  }, [jobTitle, city]);

  // ── Filter toggles ──────────────────────────────────────────────────────
  const toggleFilter = (f: FilterType) => {
    setActiveFilters((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
    );
    setPage(1);
  };

  const toggleCity = (cityVal: string) => {
    setSelectedCities((prev) =>
      prev.includes(cityVal)
        ? prev.filter((c) => c !== cityVal)
        : [...prev, cityVal]
    );
    setPage(1);
  };

  const clearAllFilters = () => {
    setActiveFilters([]);
    setSelectedCities([]);
    setSelectedCategory("All");
    setSelectedSalary("");
    setSelectedExperience("");
    setPage(1);
  };

  // ── Filtered jobs ───────────────────────────────────────────────────────
  const filteredJobs = useMemo(() => {
    let result = [...jobs];

    // Job type filter
    if (activeFilters.length > 0) {
      result = result.filter((j) =>
        activeFilters.some((f) => j.type?.toLowerCase().includes(f.toLowerCase()))
      );
    }

    // City filter (sidebar checkboxes)
    if (selectedCities.length > 0) {
      result = result.filter((j) =>
        selectedCities.some((c) => j.location.toLowerCase().includes(c))
      );
    }

    // Category filter
    if (selectedCategory && selectedCategory !== "All") {
      result = result.filter(
        (j) =>
          j.category?.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    // Salary filter
    if (selectedSalary) {
      result = result.filter((j) => matchesSalary(j.salary, selectedSalary));
    }

    // Experience filter
    if (selectedExperience) {
      result = result.filter((j) =>
        matchesExperience(j.experience, selectedExperience)
      );
    }

    return result;
  }, [jobs, activeFilters, selectedCities, selectedCategory, selectedSalary, selectedExperience]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const pagedJobs = filteredJobs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── Save job handler ────────────────────────────────────────────────────
  const handleSaveJob = (job: ScrapedJob) => {
    const isSaved = savedJobIds.has(job.id);
    if (isSaved) {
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
      setSavedJobIds((prev) => {
        const next = new Set(prev);
        next.add(job.id);
        return next;
      });
    }
  };

  const handleAiApply = (job: ScrapedJob) => {
    // Store full job data in sessionStorage so the apply page can show requirements
    if (typeof window !== "undefined") {
      sessionStorage.setItem("pakhelper_selected_job", JSON.stringify(job));
    }
    const params = new URLSearchParams({
      title: job.title,
      company: job.company,
      location: job.location || '',
      salary: job.salary || '',
      url: job.url || '',
    });
    router.push(`/jobs/apply?${params.toString()}`);
  };

  const hasActiveFilters =
    activeFilters.length > 0 ||
    selectedCities.length > 0 ||
    selectedCategory !== "All" ||
    !!selectedSalary ||
    !!selectedExperience;

  return (
    <div className="min-h-dvh bg-navy-950 bg-[#0a1022]">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-20 border-b border-slate-800/70 bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xl sm:text-2xl font-extrabold text-white tracking-tight"
            >
              Jobs Dhundo <span aria-hidden>🇵🇰</span>
            </Link>
            <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20">
              Beta v2
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMobileFilters(true)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-800/70 transition-colors text-slate-300 hover:text-white relative"
              aria-label="Open filters"
            >
              <SlidersHorizontal className="w-5 h-5" />
              {hasActiveFilters && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-teal-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowAlertModal(true)}
              aria-label="Job alerts"
              className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-800/70 transition-colors text-slate-300 hover:text-white"
            >
              <Bell className="w-5 h-5" />
              {alerts.length > 0 && (
                <span className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full bg-teal-400" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* ── Job alert banner ─────────────────────────────────────────── */}
        <JobAlertBanner onAlertCreated={refreshAlerts} />

        {/* ── Search bar ───────────────────────────────────────────────── */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex flex-col sm:flex-row gap-3 p-3 rounded-2xl border border-slate-800 bg-navy-900/60"
        >
          <div className="flex-1 flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5">
            <Search className="h-4 w-4 text-slate-500 shrink-0" />
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job title (e.g. Software Engineer)"
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
            />
          </div>
          <div className="sm:w-48 flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5">
            <MapPin className="h-4 w-4 text-slate-500 shrink-0" />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City (e.g. Lahore)"
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 active:scale-95"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Dhundo
          </button>
        </form>

        {/* ── Main content: sidebar + results ──────────────────────────── */}
        <div className="flex gap-6">
          {/* ── Desktop Filter Sidebar ─────────────────────────────────── */}
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-24 rounded-2xl border border-slate-800 bg-navy-900/60 p-5 max-h-[calc(100vh-8rem)] overflow-y-auto scrollbar-none">
              <FilterSidebar
                selectedCities={selectedCities}
                onCityToggle={toggleCity}
                selectedCategory={selectedCategory}
                onCategoryChange={(c) => {
                  setSelectedCategory(c);
                  setPage(1);
                }}
                selectedSalary={selectedSalary}
                onSalaryChange={(s) => {
                  setSelectedSalary(s);
                  setPage(1);
                }}
                selectedExperience={selectedExperience}
                onExperienceChange={(e) => {
                  setSelectedExperience(e);
                  setPage(1);
                }}
                activeFilters={activeFilters}
                onFilterToggle={toggleFilter}
                onClearAll={clearAllFilters}
                hasActiveFilters={hasActiveFilters}
              />
            </div>
          </aside>

          {/* ── Results Area ───────────────────────────────────────────── */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* Results summary */}
            {!isLoading && hasSearched && pagedJobs.length > 0 && (
              <ResultsSummary
                total={filteredJobs.length}
                showing={pagedJobs.length}
                hasFilters={hasActiveFilters}
              />
            )}

            {/* Loading state */}
            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <SkeletonCard />
                  </motion.div>
                ))}
              </div>
            ) : pagedJobs.length === 0 ? (
              /* ── Empty state ─────────────────────────────────────────── */
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col items-center justify-center text-center py-20 rounded-2xl border border-dashed border-slate-800 bg-navy-900/40"
              >
                {isOffline ? (
                  <>
                    <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-4">
                      <WifiOff className="h-7 w-7 text-amber-400" />
                    </div>
                    <p className="text-slate-300 text-sm sm:text-base font-semibold">
                    Internet check karo.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Dobara connect hokar try karo.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center mb-4">
                      <Search className="h-7 w-7 text-teal-400" />
                    </div>
                    <p className="text-slate-300 text-sm sm:text-base font-semibold">
                      {!hasSearched
                        ? "Search shuru karo"
                        : "Koi job nahi mili — try karo different keywords"}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      {hasSearched
                        ? "Ziyada keywords try karo ya filters ko hatao. Naye jobs roz aate hain!"
                        : "Upar search bar mein apni desired job title daalo."}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        Filters Clear Karo
                      </button>
                    )}
                  </>
                )}
              </motion.div>
            ) : (
              /* ── Job Cards Grid ──────────────────────────────────────── */
              <>
                <motion.div
                  layout
                  className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                >
                  <AnimatePresence mode="popLayout">
                    {pagedJobs.map((job, idx) => {
                      const isSaved = savedJobIds.has(job.id);
                      return (
                        <motion.div
                          key={`${job.id}-${page}`}
                          layout
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -20 }}
                          transition={{
                            type: "spring",
                            stiffness: 250,
                            damping: 22,
                            delay: idx * 0.03,
                          }}
                          className="group relative rounded-xl border border-slate-800 bg-navy-900/60 p-5 flex flex-col justify-between hover:border-teal-600/50 transition-all duration-300 hover:shadow-lg hover:shadow-teal-500/5 hover:bg-navy-900/80"
                        >
                          {/* Top section */}
                          <div className="space-y-3">
                            {/* Company logo + title row */}
                            <div className="flex items-start gap-3">
                              {/* Company logo placeholder */}
                              <div className="h-12 w-12 shrink-0 rounded-xl bg-gradient-to-br from-teal-600/30 to-emerald-600/20 border border-teal-500/20 flex items-center justify-center text-teal-400 font-bold text-sm shadow-sm">
                                {initials(job.company)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-bold text-sm sm:text-base text-white leading-snug truncate group-hover:text-teal-300 transition-colors">
                                    {job.title}
                                  </h3>
                                  <SaveButton
                                    saved={isSaved}
                                    onToggle={() => handleSaveJob(job)}
                                  />
                                </div>
                                <p className="text-xs text-slate-400 truncate mt-0.5">
                                  {job.company}
                                </p>
                              </div>
                            </div>

                            {/* Badges row */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {/* Location badge */}
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800/80 text-slate-300 border border-slate-700/50">
                                <MapPin className="w-2.5 h-2.5 text-slate-500" />
                                {job.location || "Pakistan"}
                              </span>

                              {/* AI Match Score */}
                              <AiMatchBadge score={85} />

                              {/* Source badge */}
                              <SourceBadge source={job.source} />
                            </div>

                            {/* Salary + Type */}
                            <div className="flex items-center justify-between">
                              <span className="text-emerald-400 font-bold text-sm">
                                {job.salary || "Talab nahi batai"}
                              </span>
                              {job.type && (
                                <span className="text-[10px] font-bold uppercase tracking-wide bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                                  {job.type}
                                </span>
                              )}
                            </div>

                            {/* Experience + Posted */}
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              {job.experience && (
                                <span className="flex items-center gap-1">
                                  <GraduationCap className="w-3 h-3" />
                                  {job.experience}
                                </span>
                              )}
                              {job.postedAt && (
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {job.postedAt}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Bottom actions */}
                          <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col gap-2">
                            <button
                              type="button"
                              onClick={() => handleAiApply(job)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 px-3 py-2 text-xs font-semibold text-white transition-all active:scale-95 hover:shadow-lg hover:shadow-teal-600/25"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Apply with AI
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof window !== "undefined") {
                                  sessionStorage.setItem("pakhelper_selected_job", JSON.stringify(job));
                                }
                                const params = new URLSearchParams({
                                  title: job.title,
                                  company: job.company,
                                  location: job.location || '',
                                  salary: job.salary || '',
                                  url: job.url || '',
                                });
                                router.push(`/jobs/apply?${params.toString()}`);
                              }}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:text-white"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Apply Karo
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>

                {/* ── Pagination ───────────────────────────────────────── */}
                <Pagination page={page} totalPages={totalPages} setPage={setPage} />
              </>
            )}
          </div>
        </div>
      </main>

      {/* ── Mobile Filter Drawer ────────────────────────────────────────── */}
      <AnimatePresence>
        {showMobileFilters && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setShowMobileFilters(false)}
              className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="fixed top-0 right-0 z-40 h-full w-80 max-w-[85vw] bg-navy-950 border-l border-slate-800 shadow-2xl flex flex-col lg:hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-teal-400" />
                  Filters
                </h3>
                <button
                  type="button"
                  onClick={() => setShowMobileFilters(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                  aria-label="Close filters"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-5 scrollbar-none">
                <FilterSidebar
                  selectedCities={selectedCities}
                  onCityToggle={(city) => {
                    toggleCity(city);
                  }}
                  selectedCategory={selectedCategory}
                  onCategoryChange={(c) => {
                    setSelectedCategory(c);
                    setPage(1);
                  }}
                  selectedSalary={selectedSalary}
                  onSalaryChange={(s) => {
                    setSelectedSalary(s);
                    setPage(1);
                  }}
                  selectedExperience={selectedExperience}
                  onExperienceChange={(e) => {
                    setSelectedExperience(e);
                    setPage(1);
                  }}
                  activeFilters={activeFilters}
                  onFilterToggle={toggleFilter}
                  onClearAll={clearAllFilters}
                  hasActiveFilters={hasActiveFilters}
                />
              </div>
              <div className="px-5 py-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowMobileFilters(false)}
                  className="w-full rounded-xl bg-teal-600 hover:bg-teal-500 py-3 text-sm font-bold text-white transition-colors active:scale-95"
                >
                  Results Dekho ({filteredJobs.length})
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Alert Settings Modal ────────────────────────────────────────── */}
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
              <div className="relative w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-800 bg-navy-950 p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Bell className="h-5 w-5 text-teal-400" />
                    Alert Settings
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAlertModal(false)}
                    aria-label="Close"
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* New alert form */}
                <form onSubmit={handleCreateAlert} className="space-y-4">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-300">
                      <Tag className="h-3.5 w-3.5 text-teal-400" />
                      Keywords (comma separated)
                    </label>
                    <input
                      type="text"
                      value={keywords}
                      onChange={(e) => setKeywords(e.target.value)}
                      placeholder="e.g. React Developer, Frontend"
                      required
                      className="w-full rounded-lg border border-slate-700 bg-navy-900 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-300">
                        <MapPin className="h-3.5 w-3.5 text-teal-400" />
                        City
                      </label>
                      <input
                        type="text"
                        value={alertCity}
                        onChange={(e) => setAlertCity(e.target.value)}
                        placeholder="e.g. Lahore"
                        className="w-full rounded-lg border border-slate-700 bg-navy-900 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-300">
                        <Briefcase className="h-3.5 w-3.5 text-teal-400" />
                        Job Type
                      </label>
                      <select
                        value={alertJobType}
                        onChange={(e) => setAlertJobType(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-teal-500"
                      >
                        {JOB_TYPES.map((t) => (
                          <option key={t} value={t} className="bg-navy-900">
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">
                      Notification
                    </label>
                    <div className="flex gap-2">
                      {NOTIFY_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setNotifyVia(opt)}
                          className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                            notifyVia === opt
                              ? "border-teal-500 bg-teal-600/20 text-teal-300"
                              : "border-slate-700 text-slate-400 hover:border-slate-600"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {(notifyVia === "Email" || notifyVia === "Both") && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-400">
                        <Crown className="h-3.5 w-3.5" />
                        Email alerts ke liye Pro plan chahiye —{" "}
                        <Link href="/pricing" className="underline hover:text-amber-300">
                          Upgrade karo
                        </Link>
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-teal-600 hover:bg-teal-500 py-2.5 text-sm font-semibold text-white transition-colors active:scale-95"
                  >
                    Alert Banao
                  </button>
                </form>

                {/* Meri Alerts list */}
                <div className="mt-6 pt-5 border-t border-slate-800">
                  <h3 className="text-sm font-bold text-white mb-3">Meri Alerts</h3>
                  {alerts.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Abhi koi alert nahi banaya gaya.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {alerts.map((a) => (
                        <li
                          key={a.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-navy-900/60 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {a.keywords || a.category}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {a.city || "Pakistan"} · {a.jobType || "Koi bhi type"} ·{" "}
                              {a.notifyVia}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteAlert(a.id)}
                            aria-label="Delete alert"
                            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:bg-red-500/15 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
