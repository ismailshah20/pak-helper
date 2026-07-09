"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Briefcase, Search, MapPin, Clock, Filter, X,
  ExternalLink, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Download,
  Building2, DollarSign, Loader2, Trash2,
  CheckCircle, AlertCircle, Calendar, Hash, Mail, Phone,
  User, GraduationCap, Heart, Globe, ImageIcon, Tag,
} from "lucide-react";
import {
  Application,
  AppStatus,
} from "@/lib/auth";
import {
  fetchApplications,
  patchApplication,
  deleteApplication as deleteAppApi,
} from "@/lib/applications-api";
import { useAuthGuard } from "@/lib/use-auth-guard";

// ─── Status config ───────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<AppStatus, { label: string; color: string; icon: typeof CheckCircle }> = {
  Ready: {
    label: "Ready",
    color: "bg-slate-500/15 text-slate-400 border-slate-500/30",
    icon: CheckCircle,
  },
  Applied: {
    label: "Applied",
    color: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    icon: CheckCircle,
  },
  Interview: {
    label: "Interview",
    color: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: AlertCircle,
  },
  Rejected: {
    label: "Rejected",
    color: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    icon: X,
  },
  Hired: {
    label: "Hired! 🎉",
    color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: CheckCircle,
  },
};

const STATUS_OPTIONS: AppStatus[] = ["Ready", "Applied", "Interview", "Rejected", "Hired"];

// ─── Time helper ─────────────────────────────────────────────────────────────
function getTimeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} min pehle`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ghante pehle`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} din pehle`;
  const months = Math.floor(days / 30);
  return `${months} mahine pehle`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ─── Application Card ────────────────────────────────────────────────────────
function ApplicationCard({
  app,
  onStatusChange,
  onDelete,
}: {
  app: Application;
  onStatusChange: (id: string, status: AppStatus) => void;
  onDelete: (id: string) => void;
}) {
  const [showFields, setShowFields] = useState(false);
  const [showScreenshot, setShowScreenshot] = useState(false);
  const [screenshotError, setScreenshotError] = useState(false);
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const config = STATUS_CONFIG[app.status];
  const Icon = config.icon;

  const fieldLabels: Record<string, string> = {
    fullName: "Pura Naam",
    email: "Email",
    phone: "Phone",
    city: "Shehar",
    coverLetter: "Cover Letter",
    experience: "Experience",
    expectedSalary: "Expected Salary",
    availability: "Availability",
    skills: "Skills",
    linkedin: "LinkedIn/Portfolio",
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 250, damping: 22 }}
      className="rounded-xl border border-slate-800 bg-navy-900/60 p-4 sm:p-5 hover:border-teal-600/40 transition-all duration-300"
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Company initial */}
          <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-teal-600/30 to-emerald-600/20 border border-teal-500/20 flex items-center justify-center text-teal-400 font-bold text-sm">
            {app.company.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-sm sm:text-base text-white truncate group-hover:text-teal-300">
              {app.title}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <Building2 className="w-3 h-3" />
              {app.company}
              {app.location && (
                <>
                  <MapPin className="w-3 h-3 ml-1" />
                  {app.location}
                </>
              )}
            </p>
          </div>
        </div>

        {/* Status badge (clickable) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowStatusPicker(!showStatusPicker)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${config.color} hover:opacity-80`}
          >
            <Icon className="w-3 h-3" />
            {config.label}
            <ChevronDown className="w-2.5 h-2.5" />
          </button>

          <AnimatePresence>
            {showStatusPicker && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-10"
                  onClick={() => setShowStatusPicker(false)}
                />
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.95 }}
                  className="absolute right-0 top-full mt-1 z-20 bg-navy-950 border border-slate-700 rounded-xl p-1.5 shadow-2xl min-w-[140px]"
                >
                  {STATUS_OPTIONS.map((s) => {
                    const c = STATUS_CONFIG[s];
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          onStatusChange(app.id, s);
                          setShowStatusPicker(false);
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                          s === app.status
                            ? "bg-teal-500/10 text-teal-300"
                            : "text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        <c.icon className="w-3.5 h-3.5" />
                        {c.label}
                      </button>
                    );
                  })}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Metadata row: Date · Type · App ID · Salary */}
      <div className="flex items-center gap-3 mt-3 text-[11px] text-slate-500 flex-wrap">
        <span className="flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          {formatDate(app.appliedAt)}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {getTimeSince(app.appliedAt)}
        </span>
        {app.formType && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-teal-500/10 text-teal-400 border border-teal-500/30">
            <Tag className="w-2.5 h-2.5" />
            {app.formType}
          </span>
        )}
        {app.referenceNumber && (
          <span className="flex items-center gap-1 font-mono text-teal-400">
            <Hash className="w-3 h-3" />
            {app.referenceNumber}
          </span>
        )}
        {app.salary && (
          <span className="flex items-center gap-1 text-emerald-400 font-semibold">
            <DollarSign className="w-3 h-3" />
            {app.salary}
          </span>
        )}
      </div>

      {/* Job URL + Applied on Site toggle */}
      <div className="flex items-center justify-between gap-2 mt-3">
        {app.url ? (
          <a
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-400 hover:text-teal-300 transition-colors min-w-0"
          >
            <Globe className="w-3 h-3 shrink-0" />
            <span className="truncate">Open Job Site</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => {
            const newVal = !app.appliedOnSite;
            patchApplication(app.id, { appliedOnSite: newVal });
            // Force parent to refresh
            window.dispatchEvent(new Event("application-updated"));
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-bold border transition-all active:scale-95 ${
            app.appliedOnSite
              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
              : "bg-slate-800/60 text-slate-500 border-slate-700 hover:border-slate-600"
          }`}
        >
          {app.appliedOnSite ? (
            <><CheckCircle className="w-3 h-3" /> Applied on Site ✓</>
          ) : (
            <><ExternalLink className="w-3 h-3" /> Not Applied on Site</>
          )}
        </button>
      </div>

      {/* Screenshot thumbnail */}
      {app.screenshotPath && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowScreenshot(!showScreenshot)}
            className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-400 hover:text-teal-300 transition-colors"
          >
            <ImageIcon className="w-3 h-3" />
            {showScreenshot ? "Hide screenshot" : "View screenshot"}
            {showScreenshot ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <AnimatePresence>
            {showScreenshot && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: "easeInOut" }}
                className="overflow-hidden rounded-lg border border-slate-800 mt-2"
              >
                {screenshotError ? (
                  <div className="flex items-center justify-center h-24 text-xs text-slate-500 bg-navy-900">
                    <ImageIcon className="w-4 h-4 mr-1.5 text-slate-600" />
                    Screenshot unavailable
                  </div>
                ) : (
                  <img
                    src={`/api/screenshots?path=${encodeURIComponent(app.screenshotPath)}`}
                    alt="Application screenshot"
                    className="w-full object-contain max-h-64 bg-navy-900"
                    onError={() => setScreenshotError(true)}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Expand/collapse to show form fields */}
      <button
        type="button"
        onClick={() => setShowFields(!showFields)}
        className="flex items-center gap-1 mt-3 text-[11px] font-semibold text-teal-400 hover:text-teal-300 transition-colors"
      >
        {showFields ? "Chhupao" : "Form fields"}
        {showFields ? (
          <ChevronUp className="w-3 h-3" />
        ) : (
          <ChevronDown className="w-3 h-3" />
        )}
      </button>

      <AnimatePresence>
        {showFields && app.fields && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="mt-3 rounded-lg border border-slate-800 overflow-hidden">
              <div className="grid grid-cols-2 bg-slate-900/70 text-[10px] font-bold uppercase tracking-wide text-slate-400 px-3 py-2">
                <span>Field</span>
                <span>Value</span>
              </div>
              <div className="divide-y divide-slate-800">
                {Object.entries(app.fields).map(([key, value]) => {
                  if (!value) return null;
                  return (
                    <div key={key} className="grid grid-cols-2 items-center px-3 py-2 gap-2">
                      <span className="text-xs text-slate-300 font-medium">
                        {fieldLabels[key] || key}
                      </span>
                      {key === "coverLetter" || key === "skills" ? (
                        <p className="text-xs text-slate-400 line-clamp-2">{value}</p>
                      ) : (
                        <span className="text-xs text-slate-400 truncate">{value}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-800">
        <button
          type="button"
          onClick={() => onDelete(app.id)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-400 transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          Delete
        </button>
        <div className="flex items-center gap-2">
          {app.url && (
            <a
              href={app.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-teal-300 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              Job Link
            </a>
          )}
          <Link
            href={`/jobs/apply?title=${encodeURIComponent(app.title)}&company=${encodeURIComponent(app.company)}&location=${encodeURIComponent(app.location || "")}&salary=${encodeURIComponent(app.salary || "")}&url=${encodeURIComponent(app.url || "")}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-semibold transition-all active:scale-95"
          >
            <Heart className="w-3 h-3" />
            Apply Again
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Stats Bar ────────────────────────────────────────────────────────────────
function StatsBar({ apps }: { apps: Application[] }) {
  const stats = {
    total: apps.length,
    applied: apps.filter((a) => a.status === "Applied").length,
    interview: apps.filter((a) => a.status === "Interview").length,
    hired: apps.filter((a) => a.status === "Hired").length,
  };

  return (
    <div className="grid grid-cols-3 gap-3">
      {[
        { label: "Total", value: stats.total, color: "text-white" },
        { label: "Active", value: stats.applied + stats.interview, color: "text-teal-400" },
        { label: "Hired", value: stats.hired, color: "text-emerald-400" },
      ].map((s) => (
        <div
          key={s.label}
          className="rounded-xl border border-slate-800 bg-navy-900/60 p-3 sm:p-4 text-center"
        >
          <motion.p
            key={s.value}
            initial={{ scale: 1.3 }}
            animate={{ scale: 1 }}
            className={`text-2xl sm:text-3xl font-extrabold ${s.color} tabular-nums`}
          >
            {s.value}
          </motion.p>
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mt-1">
            {s.label}
          </p>
        </div>
      ))}
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────
function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center text-center py-20 rounded-2xl border border-dashed border-slate-800 bg-navy-900/40"
    >
      <div className="w-16 h-16 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center mb-4">
        <Briefcase className="h-7 w-7 text-teal-400" />
      </div>
      <p className="text-slate-300 text-base font-semibold">Abhi koi application nahi hai</p>
      <p className="text-xs text-slate-500 mt-1 max-w-sm">
        Jobs dhundo aur apply karo — sab applications yahan save hojayengi.
      </p>
      <Link
        href="/jobs"
        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors"
      >
        <Briefcase className="w-3.5 h-3.5" />
        Jobs Dhundo
      </Link>
    </motion.div>
  );
}

// ─── Pagination ──────────────────────────────────────────────────────────────
const PAGE_SIZE = 10;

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

  // Show up to 5 visible page buttons with ellipsis
  const pages: (number | "...")[] = [];
  const allPages = Array.from({ length: totalPages }, (_, i) => i + 1);
  for (const p of allPages) {
    if (totalPages <= 5) {
      pages.push(p);
    } else if (p === 1 || p === totalPages) {
      pages.push(p);
    } else if (Math.abs(p - page) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== "...") {
      pages.push("...");
    }
  }

  return (
    <div className="flex items-center justify-center gap-1.5 pt-4">
      <button
        type="button"
        onClick={() => setPage(Math.max(1, page - 1))}
        disabled={page === 1}
        className="flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {pages.map((p, i) =>
        p === "..." ? (
          <span key={`ellipsis-${i}`} className="w-9 h-9 flex items-center justify-center text-xs text-slate-600">
            ...
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => setPage(p)}
            className={`flex items-center justify-center w-9 h-9 rounded-lg text-xs font-bold transition-all ${
              p === page
                ? "bg-teal-600 text-white shadow-lg shadow-teal-600/30"
                : "border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            {p}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => setPage(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        className="flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═════════════════════════════════════════════════════════════════════════════
export default function ApplicationsPage() {
  const { isChecking } = useAuthGuard();
  const [applications, setApplications] = useState<Application[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AppStatus | "All">("All");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [isLoaded, setIsLoaded] = useState(false);

  // Reset to page 1 when search or filter changes
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  // Load applications: API first, localStorage fallback
  useEffect(() => {
    async function loadApps() {
      const apps = await fetchApplications();
      setApplications(apps);
      setIsLoaded(true);
    }
    loadApps();

    // Listen for Applied on Site toggle updates
    const handleUpdate = () => {
      fetchApplications().then(setApplications);
    };
    window.addEventListener("application-updated", handleUpdate);
    return () => window.removeEventListener("application-updated", handleUpdate);
  }, []);

  const refreshApps = async () => {
    const apps = await fetchApplications();
    setApplications(apps);
  };

  // ── Handle status change ─────────────────────────────────────────────────
  const handleStatusChange = async (id: string, status: AppStatus) => {
    await patchApplication(id, { status });
    refreshApps();
  };

  // ── Handle delete ────────────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    await deleteAppApi(id);
    refreshApps();
  };

  // ── Filter + Search + Sort ───────────────────────────────────────────────
  const filtered = useMemo(() => {
    let result = [...applications];

    // Status filter
    if (statusFilter !== "All") {
      result = result.filter((a) => a.status === statusFilter);
    }

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.company.toLowerCase().includes(q) ||
          a.location?.toLowerCase().includes(q) ||
          a.formType?.toLowerCase().includes(q) ||
          a.referenceNumber?.toLowerCase().includes(q)
      );
    }

    // Sort
    if (sortOrder === "newest") {
      result.sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());
    } else {
      result.sort((a, b) => new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime());
    }

    return result;
  }, [applications, statusFilter, search, sortOrder]);

  const hasActiveFilters = statusFilter !== "All" || search.trim() !== "";

  // Pagination computed values
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pagedApps = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (isChecking) {
    return (
      <div className="min-h-dvh bg-navy-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-teal-400 animate-spin" />
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="min-h-dvh bg-navy-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-teal-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-navy-950 bg-[#0a1022]">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-20 border-b border-slate-800/70 bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-lg sm:text-xl font-extrabold text-white tracking-tight"
            >
              Applications <span aria-hidden>📋</span>
            </Link>
            <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20">
              {applications.length} Total
            </span>
          </div>
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg transition-colors"
          >
            <Briefcase className="w-3.5 h-3.5" />
            Jobs Dhundo
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        {/* ── Stats ─────────────────────────────────────────────────────── */}
        <StatsBar apps={applications} />

        {/* ── Search + Filters ──────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5">
            <Search className="h-4 w-4 text-slate-500 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, company, or city..."
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-slate-500 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as AppStatus | "All")}
            className="rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5 text-sm text-white outline-none focus:border-teal-500 transition-colors"
          >
            <option value="All" className="bg-navy-950">All Status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s} className="bg-navy-950">
                {STATUS_CONFIG[s].label}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
            className="rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5 text-sm text-white outline-none focus:border-teal-500 transition-colors"
          >
            <option value="newest" className="bg-navy-950">Newest First</option>
            <option value="oldest" className="bg-navy-950">Oldest First</option>
          </select>
        </div>

        {/* ── Results ───────────────────────────────────────────────────── */}
        {hasActiveFilters && (
          <p className="text-xs text-slate-500">
            {filtered.length} application{filtered.length !== 1 ? "s" : ""} found
          </p>
        )}

        {filtered.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {pagedApps.map((app) => (
                <ApplicationCard
                  key={app.id}
                  app={app}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                />
              ))}
            </AnimatePresence>

            {/* Pagination */}
            <Pagination page={page} totalPages={totalPages} setPage={setPage} />
          </div>
        )}
      </main>
    </div>
  );
}
