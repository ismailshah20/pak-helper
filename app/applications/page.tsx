"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Briefcase, Search, MapPin, Clock, Filter, X,
  ExternalLink, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Download,
  Building2, DollarSign, Trash2,
  CheckCircle, AlertCircle, Calendar, Hash, Mail, Phone,
  User, GraduationCap, Heart, Globe, ImageIcon, Tag,
  Sparkles,
} from "lucide-react";
import { Application, AppStatus } from "@/lib/auth";
import { fetchApplications, patchApplication, deleteApplication as deleteAppApi } from "@/lib/applications-api";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { DataTable, EmptyState, PageLoader } from "@/components/ui";

const STATUS_CONFIG: Record<AppStatus, { label: string; color: string; icon: typeof CheckCircle }> = {
  Ready: { label: "Ready", color: "bg-[#475569]/15 text-[#94A3B8] border-[#475569]/30", icon: CheckCircle },
  Applied: { label: "Applied", color: "bg-primary/15 text-primary border-primary/30", icon: CheckCircle },
  Interview: { label: "Interview", color: "bg-warning/15 text-warning border-warning/30", icon: AlertCircle },
  Rejected: { label: "Rejected", color: "bg-danger/15 text-danger border-danger/30", icon: X },
  Hired: { label: "Hired! 🎉", color: "bg-success/15 text-success border-success/30", icon: CheckCircle },
};

const STATUS_OPTIONS: AppStatus[] = ["Ready", "Applied", "Interview", "Rejected", "Hired"];

function getTimeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} days ago`;
  return `${Math.floor(days / 30)} months ago`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}

function ApplicationCard({ app, onStatusChange, onDelete }: {
  app: Application; onStatusChange: (id: string, status: AppStatus) => void; onDelete: (id: string) => void;
}) {
  const [showFields, setShowFields] = useState(false);
  const [showScreenshot, setScreenshotError] = useState(false);
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const config = STATUS_CONFIG[app.status];
  const Icon = config.icon;

  const fieldLabels: Record<string, string> = {
    fullName: "Full Name", email: "Email", phone: "Phone", city: "City",
    coverLetter: "Cover Letter", experience: "Experience", expectedSalary: "Expected Salary",
    availability: "Availability", skills: "Skills", linkedin: "LinkedIn/Portfolio",
  };

  return (
    <motion.div layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 250, damping: 22 }}
      className="rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/40 backdrop-blur-xl p-4 sm:p-5 hover:border-primary/40 transition-all duration-300"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-primary/30 to-blue-600/20 border border-primary/20 flex items-center justify-center text-primary font-bold text-sm">
            {app.company.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-sm sm:text-base text-white truncate">{app.title}</h3>
            <p className="text-xs text-[#94A3B8] mt-0.5 flex items-center gap-1.5 flex-wrap">
              <Building2 className="w-3 h-3" />{app.company}
              {app.location && <><MapPin className="w-3 h-3 ml-1" />{app.location}</>}
            </p>
          </div>
        </div>
        <div className="relative shrink-0">
          <button type="button" onClick={() => setShowStatusPicker(!showStatusPicker)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${config.color} hover:opacity-80`}>
            <Icon className="w-3 h-3" />{config.label}<ChevronDown className="w-2.5 h-2.5" />
          </button>
          <AnimatePresence>
            {showStatusPicker && (
              <><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-10" onClick={() => setShowStatusPicker(false)} />
                <motion.div initial={{ opacity: 0, y: -4, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.95 }}
                  className="absolute right-0 top-full mt-1 z-20 bg-surface border border-[rgba(255,255,255,0.08)] rounded-xl p-1.5 shadow-2xl min-w-[140px]">
                  {STATUS_OPTIONS.map((s) => {
                    const c = STATUS_CONFIG[s];
                    return (
                      <button key={s} type="button" onClick={() => { onStatusChange(app.id, s); setShowStatusPicker(false); }}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${s === app.status ? "bg-primary/10 text-primary" : "text-[#94A3B8] hover:bg-white/5"}`}>
                        <c.icon className="w-3.5 h-3.5" />{c.label}
                      </button>
                    );
                  })}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="flex items-center gap-3 mt-3 text-[11px] text-[#64748B] flex-wrap">
        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{formatDate(app.appliedAt)}</span>
        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{getTimeSince(app.appliedAt)}</span>
        {app.formType && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-primary/10 text-primary border border-primary/30"><Tag className="w-2.5 h-2.5" />{app.formType}</span>}
        {app.referenceNumber && <span className="flex items-center gap-1 font-mono text-primary"><Hash className="w-3 h-3" />{app.referenceNumber}</span>}
        {app.salary && <span className="flex items-center gap-1 text-success font-semibold"><DollarSign className="w-3 h-3" />{app.salary}</span>}
      </div>

      {app.fields && Object.keys(app.fields).length > 0 && (
        <><button type="button" onClick={() => setShowFields(!showFields)} className="flex items-center gap-1 mt-3 text-[11px] font-semibold text-primary hover:text-blue-300 transition-colors">
          {showFields ? "Hide" : "View"} fields {showFields ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
          <AnimatePresence>
            {showFields && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">                  <div className="mt-3">
                    <DataTable
                      data={Object.entries(app.fields).filter(([, v]) => v).map(([key, value]) => ({ key, label: fieldLabels[key] || key, value }))}
                      columns={[
                        { key: "label", header: "Field", width: "w-1/3", textClass: "text-xs text-slate-200 font-medium" },
                        { key: "value", header: "Value", textClass: "text-xs text-slate-400 truncate" },
                      ]}
                      keyExtractor={(f) => f.key}
                      className="rounded-lg border border-white/[0.06]"
                      compact
                    />
                  </div>
              </motion.div>
            )}
          </AnimatePresence></>
      )}

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-[rgba(255,255,255,0.06)]">
        <button type="button" onClick={() => onDelete(app.id)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569] hover:text-danger transition-colors">
          <Trash2 className="w-3 h-3" />Delete
        </button>
        <div className="flex items-center gap-2">
          {app.url && (
            <a href={app.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#94A3B8] hover:text-primary transition-colors">
              <ExternalLink className="w-3 h-3" />Job Link
            </a>
          )}
          <Link href={`/jobs/apply?title=${encodeURIComponent(app.title)}&company=${encodeURIComponent(app.company)}&location=${encodeURIComponent(app.location || "")}&salary=${encodeURIComponent(app.salary || "")}&url=${encodeURIComponent(app.url || "")}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-[11px] font-semibold transition-all active:scale-95">
            <Sparkles className="w-3 h-3" />Apply Again
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

function StatsBar({ apps }: { apps: Application[] }) {
  const stats = { total: apps.length, applied: apps.filter((a) => a.status === "Applied" || a.status === "Interview").length, hired: apps.filter((a) => a.status === "Hired").length };
  return (
    <div className="grid grid-cols-3 gap-3">
      {[
        { label: "Total", value: stats.total, color: "text-white" },
        { label: "Active", value: stats.applied, color: "text-primary" },
        { label: "Hired", value: stats.hired, color: "text-success" },
      ].map((s) => (
        <div key={s.label} className="rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/40 backdrop-blur-xl p-3 sm:p-4 text-center">
          <p className={`text-2xl sm:text-3xl font-extrabold ${s.color} tabular-nums`}>{s.value}</p>
          <p className="text-[10px] font-semibold text-[#94A3B8] uppercase tracking-wider mt-1">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

const PAGE_SIZE = 10;

export default function ApplicationsPage() {
  const { isChecking } = useAuthGuard();
  const [applications, setApplications] = useState<Application[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AppStatus | "All">("All");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => { setPage(1); }, [search, statusFilter]);
  useEffect(() => {
    async function loadApps() { const apps = await fetchApplications(); setApplications(apps); setIsLoaded(true); }
    loadApps();
    const handleUpdate = () => { fetchApplications().then(setApplications); };
    window.addEventListener("application-updated", handleUpdate);
    return () => window.removeEventListener("application-updated", handleUpdate);
  }, []);

  const refreshApps = async () => { const apps = await fetchApplications(); setApplications(apps); };
  const handleStatusChange = async (id: string, status: AppStatus) => { await patchApplication(id, { status }); refreshApps(); };
  const handleDelete = async (id: string) => { await deleteAppApi(id); refreshApps(); };

  const filtered = useMemo(() => {
    let result = [...applications];
    if (statusFilter !== "All") result = result.filter((a) => a.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((a) => a.title.toLowerCase().includes(q) || a.company.toLowerCase().includes(q) || a.location?.toLowerCase().includes(q));
    }
    result.sort((a, b) => sortOrder === "newest" ? new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime() : new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime());
    return result;
  }, [applications, statusFilter, search, sortOrder]);

  const hasActiveFilters = statusFilter !== "All" || search.trim() !== "";
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pagedApps = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (isChecking || !isLoaded) {
    return <PageLoader title="Loading applications..." />;
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-[rgba(255,255,255,0.06)] bg-background/90 backdrop-blur-xl">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-lg sm:text-xl font-extrabold text-white tracking-tight"><Sparkles className="w-5 h-5 text-primary inline mr-2" />Applications</span>
            <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">{applications.length} Total</span>
          </div>
          <Link href="/jobs" className="btn-primary text-xs py-2 px-4"><Briefcase className="w-3.5 h-3.5" />Find Jobs</Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        <StatsBar apps={applications} />

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 rounded-xl border border-[rgba(255,255,255,0.08)] bg-surface px-3 py-2.5">
            <Search className="h-4 w-4 text-[#475569] shrink-0" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title, company, or city..."
              className="w-full bg-transparent text-sm text-white placeholder:text-[#475569] outline-none" />
            {search && <button onClick={() => setSearch("")} className="text-[#475569] hover:text-white transition-colors"><X className="w-4 h-4" /></button>}
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as AppStatus | "All")}
            className="rounded-xl border border-[rgba(255,255,255,0.08)] bg-surface px-3 py-2.5 text-sm text-white outline-none focus:border-primary/50 transition-colors">
            <option value="All" className="bg-surface">All Status</option>
            {STATUS_OPTIONS.map((s) => (<option key={s} value={s} className="bg-surface">{STATUS_CONFIG[s].label}</option>))}
          </select>
          <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
            className="rounded-xl border border-[rgba(255,255,255,0.08)] bg-surface px-3 py-2.5 text-sm text-white outline-none focus:border-primary/50 transition-colors">
            <option value="newest" className="bg-surface">Newest First</option>
            <option value="oldest" className="bg-surface">Oldest First</option>
          </select>
        </div>

        {hasActiveFilters && <p className="text-xs text-[#64748B]">{filtered.length} application{filtered.length !== 1 ? "s" : ""} found</p>}

        {filtered.length === 0 ? (
          <EmptyState
            variant="applications"
            title={applications.length === 0 ? "No applications yet" : "No matching applications"}
            description={applications.length === 0 ? "Find jobs and apply — all applications will be saved here." : "Try adjusting your filters or search terms."}
            hint={applications.length === 0 ? undefined : `${applications.length} total applications`}
            action={applications.length === 0 ? { label: "Find Jobs", href: "/jobs", icon: Briefcase } : undefined}
          />
        ) : (
          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {pagedApps.map((app) => (<ApplicationCard key={app.id} app={app} onStatusChange={handleStatusChange} onDelete={handleDelete} />))}
            </AnimatePresence>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-1.5 pt-4">
                <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}
                  className="flex items-center justify-center w-9 h-9 rounded-lg border border-[rgba(255,255,255,0.08)] text-[#94A3B8] hover:text-white hover:bg-white/5 transition-all disabled:opacity-30">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button key={p} onClick={() => setPage(p)}
                    className={`flex items-center justify-center w-9 h-9 rounded-lg text-xs font-bold transition-all ${p === page ? "bg-primary text-white shadow-lg shadow-primary/30" : "border border-[rgba(255,255,255,0.08)] text-[#94A3B8] hover:text-white hover:bg-white/5"}`}>
                    {p}
                  </button>
                ))}
                <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}
                  className="flex items-center justify-center w-9 h-9 rounded-lg border border-[rgba(255,255,255,0.08)] text-[#94A3B8] hover:text-white hover:bg-white/5 transition-all disabled:opacity-30">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
