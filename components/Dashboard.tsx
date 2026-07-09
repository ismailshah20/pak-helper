"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageCircle, FileText, Briefcase, Download,
  Zap, ArrowRight, Clock,
  UserCircle, Mail, MapPin,
  TrendingUp, ChevronRight, Search,
  Building2, ExternalLink, Loader2,
  CheckCircle, AlertCircle, XCircle,
  Play,
  Terminal, Activity,
  ChevronDown, ChevronUp,
  Trash2,
  LayoutDashboard,
  ListTodo, AlertTriangle,
  Globe, Bot,
  X,
} from "lucide-react";
import {
  getProfile,
  Application,
} from "@/lib/auth";
import {
  fetchApplications,
} from "@/lib/applications-api";
import { useAuthGuard } from "@/lib/use-auth-guard";
import {
  getRunningTasks, getCompletedTasks, getFailedTasks,
  getBrowserLogs, getAILogs,
  seedSampleData, clearLogs, clearTasks,
  Task, LogEntry, TaskCategory,
} from "@/lib/logs";
import {
  XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Area, AreaChart,
} from "recharts";

// ─── Types ───────────────────────────────────────────────────────────────────

interface StatCard {
  label: string;
  value: number;
  icon: typeof MessageCircle;
  color: string;
  bgGradient: string;
}

type DashboardTab = "overview" | "applications" | "tasks" | "logs";

const TABS: { id: DashboardTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "applications", label: "Applications", icon: FileText },
  { id: "tasks", label: "Tasks", icon: ListTodo },
  { id: "logs", label: "Logs", icon: Terminal },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Subah Bakher";
  if (hour < 17) return "Salam";
  return "Sham Bakher";
}

function getTimeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Abhi";
  if (mins < 60) return `${mins} min pehle`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ghante pehle`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} din pehle`;
  const months = Math.floor(days / 30);
  return `${months} mahine pehle`;
}

const CATEGORY_CONFIG: Record<TaskCategory, { label: string; color: string; icon: typeof Zap }> = {
  browser: { label: "Browser", color: "text-blue-400 bg-blue-500/10 border-blue-500/20", icon: Globe },
  ai: { label: "AI", color: "text-purple-400 bg-purple-500/10 border-purple-500/20", icon: Bot },
  form: { label: "Form", color: "text-amber-400 bg-amber-500/10 border-amber-500/20", icon: FileText },
  job: { label: "Job", color: "text-teal-400 bg-teal-500/10 border-teal-500/20", icon: Briefcase },
  chat: { label: "Chat", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20", icon: MessageCircle },
  cv: { label: "CV", color: "text-violet-400 bg-violet-500/10 border-violet-500/20", icon: Download },
  university: { label: "University", color: "text-sky-400 bg-sky-500/10 border-sky-500/20", icon: Building2 },
  scrape: { label: "Scrape", color: "text-orange-400 bg-orange-500/10 border-orange-500/20", icon: Search },
  search: { label: "Search", color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20", icon: Activity },
};

const WEEKLY_DATA = [
  { day: "Mon", tasks: 4, apps: 1, ai: 3 },
  { day: "Tue", tasks: 7, apps: 0, ai: 5 },
  { day: "Wed", tasks: 3, apps: 2, ai: 4 },
  { day: "Thu", tasks: 8, apps: 1, ai: 6 },
  { day: "Fri", tasks: 5, apps: 3, ai: 2 },
  { day: "Sat", tasks: 2, apps: 0, ai: 1 },
  { day: "Sun", tasks: 6, apps: 1, ai: 4 },
];

// ─── Progress Ring ───────────────────────────────────────────────────────────

function ProgressRing({ percent, size = 120, strokeWidth = 8 }: { percent: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(30, 41, 59, 0.6)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#progressGradient)"
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: "easeOut" }}
        />
        <defs>
          <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0D9488" />
            <stop offset="100%" stopColor="#14B8A6" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.4, type: "spring" }}
          className="text-2xl font-extrabold text-white"
        >
          {percent}%
        </motion.span>
        <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">
          Complete
        </span>
      </div>
    </div>
  );
}

// ─── Stat Card ───────────────────────────────────────────────────────────────

function StatCard({ stat, index }: { stat: StatCard; index: number }) {
  const Icon = stat.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08 * index, duration: 0.4, ease: "easeOut" }}
      className="group relative rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 shadow-lg hover:shadow-xl transition-all duration-500 overflow-hidden"
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${stat.bgGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

      <div className="relative z-10 flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{stat.label}</p>
          <motion.p
            key={stat.value}
            initial={{ scale: 1.2 }}
            animate={{ scale: 1 }}
            className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums"
          >
            {stat.value}
          </motion.p>
        </div>
        <div className={`p-3 rounded-xl ${stat.color} shrink-0 group-hover:scale-110 transition-transform duration-300`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>

      <div className="absolute -bottom-10 -right-10 w-24 h-24 bg-teal-500/5 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    </motion.div>
  );
}

// ─── Tab Bar ─────────────────────────────────────────────────────────────────

function TabBar({ activeTab, setActiveTab }: { activeTab: DashboardTab; setActiveTab: (t: DashboardTab) => void }) {
  return (
    <div className="flex items-center gap-1.5 border border-slate-800/80 rounded-xl p-1 bg-navy-900/60 overflow-x-auto scrollbar-none">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              isActive
                ? "bg-teal-600 text-white shadow-lg shadow-teal-600/25"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ─── Application Mini Card ───────────────────────────────────────────────────

function ApplicationMiniCard({ app }: { app: Application }) {
  const statusColors: Record<string, string> = {
    Ready: "bg-slate-500/15 text-slate-400 border-slate-500/30",
    Applied: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    Interview: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    Rejected: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    Hired: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3 rounded-xl border border-slate-800/60 bg-navy-900/40 p-3 hover:border-teal-600/30 transition-all duration-300 group"
    >
      <div className="w-9 h-9 shrink-0 rounded-lg bg-gradient-to-br from-teal-600/30 to-emerald-600/20 border border-teal-500/20 flex items-center justify-center text-teal-400 font-bold text-xs">
        {app.company.slice(0, 2).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-white truncate group-hover:text-teal-300 transition-colors">{app.title}</p>
        <p className="text-[10px] text-slate-500 truncate flex items-center gap-1">
          <Building2 className="w-2.5 h-2.5" />
          {app.company}
          {app.location && <><MapPin className="w-2.5 h-2.5 ml-1" />{app.location}</>}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusColors[app.status] || statusColors.Ready}`}>
          {app.status}
        </span>
        <span className="text-[9px] text-slate-600 whitespace-nowrap">{getTimeSince(app.appliedAt)}</span>
      </div>
    </motion.div>
  );
}

// ─── Task Card ────────────────────────────────────────────────────────────────

function TaskCard({ task }: { task: Task }) {
  const [expanded, setExpanded] = useState(false);
  const catConfig = CATEGORY_CONFIG[task.type] || CATEGORY_CONFIG.search;
  const CatIcon = catConfig.icon;

  const statusIcon = task.status === "running"
    ? <Loader2 className="w-3 h-3 animate-spin text-blue-400" />
    : task.status === "completed"
    ? <CheckCircle className="w-3 h-3 text-emerald-400" />
    : <XCircle className="w-3 h-3 text-rose-400" />;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-slate-800/60 bg-navy-900/40 p-3.5 hover:border-slate-700/80 transition-all duration-300"
    >
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 w-7 h-7 shrink-0 rounded-lg ${catConfig.color} flex items-center justify-center`}>
          <CatIcon className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold text-white truncate">{task.title}</p>
            {statusIcon}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{task.description}</p>

          {/* Progress bar for running tasks */}
          {task.status === "running" && (
            <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${task.progress}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full"
              />
            </div>
          )}

          {/* Error for failed tasks */}
          {task.status === "failed" && task.error && (
            <div className="mt-1.5 flex items-start gap-1.5 text-[10px] text-rose-400 bg-rose-500/10 rounded-lg px-2 py-1.5 border border-rose-500/20">
              <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
              <span>{task.error}</span>
            </div>
          )}

          <div className="flex items-center gap-3 mt-1.5 text-[9px] text-slate-600">
            <span>{getTimeSince(task.startedAt)}</span>
            {task.completedAt && <span>· Took {Math.round((new Date(task.completedAt).getTime() - new Date(task.startedAt).getTime()) / 1000)}s</span>}
            {task.metadata?.fieldsFilled && <span>· {task.metadata.fieldsFilled} fields</span>}
            {task.metadata?.site && <span>· {task.metadata.site}</span>}
            {task.metadata?.results && <span>· {task.metadata.results}</span>}
          </div>
        </div>

        {task.status === "failed" && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="text-slate-600 hover:text-white transition-colors"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      <AnimatePresence>
        {expanded && task.error && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <pre className="mt-2 text-[10px] text-rose-300 bg-rose-950/40 rounded-lg p-2 border border-rose-800/40 overflow-x-auto font-mono">
              {task.error}
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Log Entry ────────────────────────────────────────────────────────────────

function LogRow({ log }: { log: LogEntry }) {
  const [showDetails, setShowDetails] = useState(false);

  const levelConfig = {
    info: { dot: "bg-blue-400", bg: "border-l-blue-500/30" },
    warn: { dot: "bg-amber-400", bg: "border-l-amber-500/30" },
    error: { dot: "bg-rose-400", bg: "border-l-rose-500/30" },
    debug: { dot: "bg-slate-500", bg: "border-l-slate-500/30" },
  };

  const cfg = levelConfig[log.level] || levelConfig.info;

  return (
    <motion.div
      initial={{ opacity: 0, x: -5 }}
      animate={{ opacity: 1, x: 0 }}
      className={`group border-l-2 ${cfg.bg} pl-3 py-2 hover:bg-slate-800/30 rounded-r-lg transition-colors cursor-pointer`}
      onClick={() => log.details && setShowDetails(!showDetails)}
    >
      <div className="flex items-start gap-2">
        <div className={`w-1.5 h-1.5 rounded-full ${cfg.dot} mt-1.5 shrink-0`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-300 font-medium">{log.message}</span>
            {log.details && (
              <span className="text-[9px] text-slate-600">
                {showDetails ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[9px] font-mono text-slate-600">{new Date(log.timestamp).toLocaleTimeString()}</span>
            <span className={`text-[9px] font-semibold uppercase ${log.level === "error" ? "text-rose-500" : log.level === "warn" ? "text-amber-500" : log.level === "debug" ? "text-slate-600" : "text-slate-500"}`}>
              {log.level}
            </span>
            <span className="text-[9px] text-slate-700">{log.type.toUpperCase()}</span>
          </div>

          <AnimatePresence>
            {showDetails && log.details && (
              <motion.pre
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-1.5 text-[10px] font-mono text-slate-400 bg-slate-900/60 rounded-lg p-2 border border-slate-800 overflow-x-auto"
              >
                {log.details}
              </motion.pre>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Weekly Chart ────────────────────────────────────────────────────────────

function WeeklyChart() {
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload) return null;
    return (
      <div className="bg-navy-900 border border-slate-700 rounded-xl p-3 shadow-xl backdrop-blur-xl">
        <p className="text-xs font-bold text-white mb-2">{label}</p>
        {payload.map((entry: any, idx: number) => (
          <div key={idx} className="flex items-center gap-2 text-[11px]">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-slate-300">{entry.name}:</span>
            <span className="text-white font-bold">{entry.value}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
      <h3 className="flex items-center gap-2 text-sm font-bold text-white mb-5">
        <TrendingUp className="w-4 h-4 text-teal-400" />
        Weekly Activity
      </h3>

      <div className="h-56 sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={WEEKLY_DATA} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="tasksGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0D9488" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#0D9488" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="appsGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="aiGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2DD4BF" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#2DD4BF" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(71,85,105,0.3)" />
            <XAxis dataKey="day" tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="tasks" stroke="#0D9488" fill="url(#tasksGrad)" strokeWidth={2} name="Tasks" />
            <Area type="monotone" dataKey="apps" stroke="#14B8A6" fill="url(#appsGrad)" strokeWidth={2} name="Applications" />
            <Area type="monotone" dataKey="ai" stroke="#2DD4BF" fill="url(#aiGrad)" strokeWidth={2} name="AI Calls" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ─── Overview Tab ────────────────────────────────────────────────────────────

function OverviewTab({
  apps, runningTasks, completedTasks, failedTasks, browserLogs, aiLogs,
  profile, profilePercent, statCards, setActiveTab,
}: {
  apps: Application[];
  runningTasks: Task[];
  completedTasks: Task[];
  failedTasks: Task[];
  browserLogs: LogEntry[];
  aiLogs: LogEntry[];
  profile: { name: string; email: string; phone: string; city: string; profession: string };
  profilePercent: number;
  statCards: StatCard[];
  setActiveTab: (tab: DashboardTab) => void;
}) {
  const recentApps = useMemo(() => [...apps].sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime()).slice(0, 5), [apps]);
  const recentLogs = useMemo(() => [...browserLogs, ...aiLogs].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 6), [browserLogs, aiLogs]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Greeting + Quick Actions Row */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900 via-navy-900/80 to-navy-900/40 p-6 sm:p-8 relative overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-teal-500/5 via-transparent to-emerald-500/5 animate-gradient-shift opacity-50" />

        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 15 }}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-teal-600 to-emerald-600 border-2 border-teal-400/40 flex items-center justify-center text-2xl shadow-xl shadow-teal-500/20 shrink-0"
            >
              {profile.name ? (
                <span className="text-white font-bold text-lg">
                  {profile.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                </span>
              ) : "👤"}
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
                className="text-xl sm:text-2xl font-extrabold text-white"
              >
                {getTimeGreeting()}, {profile.name || "Dost"}! 👋
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
                className="text-sm text-slate-400 mt-1"
              >
                Aaj kya help chahiye? Sab kuch yahan hai!
              </motion.p>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="flex flex-wrap gap-2 text-xs text-slate-400"
          >
            {profile.email && (
              <span className="flex items-center gap-1.5 bg-navy-800/60 border border-slate-700/50 rounded-lg px-3 py-1.5">
                <Mail className="w-3 h-3 text-teal-400" />
                {profile.email}
              </span>
            )}
            {profile.city && (
              <span className="flex items-center gap-1.5 bg-navy-800/60 border border-slate-700/50 rounded-lg px-3 py-1.5">
                <MapPin className="w-3 h-3 text-teal-400" />
                {profile.city}
              </span>
            )}
            <Link
              href="/profile"
              className="flex items-center gap-1.5 bg-teal-500/10 border border-teal-500/30 rounded-lg px-3 py-1.5 text-teal-400 hover:bg-teal-500/20 transition-all"
            >
              <UserCircle className="w-3 h-3" />
              Edit Profile
              <ChevronRight className="w-3 h-3" />
            </Link>
          </motion.div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => (
          <StatCard key={stat.label} stat={stat} index={idx} />
        ))}
      </div>

      {/* Middle Row: Progress + Tasks + Apps */}
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        {/* Profile Progress */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-6 flex flex-col items-center justify-center text-center space-y-4 relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/5 rounded-full blur-3xl pointer-events-none" />
          <ProgressRing percent={profilePercent} />
          <div className="space-y-1 relative z-10">
            <p className="text-sm font-bold text-white">Profile Completion</p>
            <p className="text-[11px] text-slate-400">
              {profilePercent < 100
                ? `${5 - Object.values(profile).filter(Boolean).length} items remaining`
                : "All done! 🎉"}
            </p>
          </div>
          {profilePercent < 100 && (
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300 transition-colors relative z-10"
            >
              Complete Profile
              <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </motion.div>

        {/* Quick Task Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.4 }}
          className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-white mb-4">
            <Activity className="w-4 h-4 text-teal-400" />
            Activity Summary
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Running", value: runningTasks.length, icon: Play, color: "text-blue-400 bg-blue-500/10 border-blue-500/20" },
              { label: "Completed", value: completedTasks.length, icon: CheckCircle, color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" },
              { label: "Failed", value: failedTasks.length, icon: XCircle, color: "text-rose-400 bg-rose-500/10 border-rose-500/20" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex flex-col items-center gap-2 rounded-xl border border-slate-800/60 bg-navy-900/40 p-4">
                  <div className={`p-2 rounded-lg ${item.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <motion.p
                    key={item.value}
                    initial={{ scale: 1.3 }}
                    animate={{ scale: 1 }}
                    className="text-xl font-extrabold text-white tabular-nums"
                  >
                    {item.value}
                  </motion.p>
                  <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-wider">{item.label}</p>
                </div>
              );
            })}
          </div>

          {/* Quick links */}
          <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-800/60">
            <Link href="/chat" className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold px-3 py-2 transition-all active:scale-95">
              <Zap className="w-3.5 h-3.5" />
              Start Chat
            </Link>
            <Link href="/jobs" className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-semibold px-3 py-2 transition-all active:scale-95">
              <Briefcase className="w-3.5 h-3.5" />
              Find Jobs
            </Link>
          </div>
        </motion.div>
      </div>

      {/* Bottom Row: Chart + Recent Applications */}
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <WeeklyChart />

        {/* Recent Applications */}
        <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <FileText className="w-4 h-4 text-teal-400" />
              Recent Applications
            </h3>
            {apps.length > 0 && (
              <Link
                href="/applications"
                className="text-[10px] font-semibold text-teal-400 hover:text-teal-300 transition-colors flex items-center gap-1"
              >
                View all
                <ChevronRight className="w-3 h-3" />
              </Link>
            )}
          </div>

          <div className="space-y-2">
            {recentApps.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <div className="w-12 h-12 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center mb-3">
                  <Briefcase className="w-5 h-5 text-teal-400" />
                </div>
                <p className="text-xs text-slate-500">Abhi koi application nahi hai</p>
                <Link
                  href="/jobs"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-400 hover:text-teal-300 transition-colors"
                >
                  <Briefcase className="w-3 h-3" />
                  Jobs dhundo
                </Link>
              </div>
            ) : (
              recentApps.map((app) => (
                <ApplicationMiniCard key={app.id} app={app} />
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Logs preview */}
      <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Terminal className="w-4 h-4 text-teal-400" />
            Recent Activity Log
          </h3>
          <button
            type="button"
            onClick={() => setActiveTab("logs")}
            className="text-[10px] font-semibold text-teal-400 hover:text-teal-300 transition-colors flex items-center gap-1"
          >
            View all
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="space-y-0.5">
          {recentLogs.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">No logs yet</p>
          ) : (
            recentLogs.map((log) => (
              <LogRow key={log.id} log={log} />
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Applications Tab ────────────────────────────────────────────────────────

function ApplicationsTab({ apps }: { apps: Application[] }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search.trim()) return apps.slice(0, 20);
    const q = search.toLowerCase();
    return apps.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.company.toLowerCase().includes(q) ||
        a.location?.toLowerCase().includes(q)
    ).slice(0, 20);
  }, [apps, search]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-4"
    >
      <div className="flex items-center gap-3">
        <div className="flex-1 flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5">
          <Search className="h-4 w-4 text-slate-500 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search applications..."
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="text-slate-500 hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <Link
          href="/applications"
          className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-all active:scale-95"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Full View
        </Link>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center">
          <Briefcase className="w-10 h-10 text-slate-700 mb-3" />
          <p className="text-sm text-slate-500">No applications found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((app) => (
            <ApplicationMiniCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ─── Tasks Tab ───────────────────────────────────────────────────────────────

function TasksTab({ running, completed, failed }: { running: Task[]; completed: Task[]; failed: Task[] }) {
  const [taskFilter, setTaskFilter] = useState<"all" | "running" | "completed" | "failed">("all");
  const [showClear, setShowClear] = useState(false);

  const tasks = useMemo(() => {
    switch (taskFilter) {
      case "running": return running;
      case "completed": return completed;
      case "failed": return failed;
      default: return [...running, ...completed, ...failed];
    }
  }, [taskFilter, running, completed, failed]);

  const filters = [
    { id: "all" as const, label: "All", count: running.length + completed.length + failed.length, color: "text-white" },
    { id: "running" as const, label: "Running", count: running.length, color: "text-blue-400" },
    { id: "completed" as const, label: "Completed", count: completed.length, color: "text-emerald-400" },
    { id: "failed" as const, label: "Failed", count: failed.length, color: "text-rose-400" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-4"
    >
      {/* Filter chips */}
      <div className="flex items-center gap-2 flex-wrap">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setTaskFilter(f.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              taskFilter === f.id
                ? "bg-teal-600 text-white border-teal-600 shadow-lg shadow-teal-600/20"
                : "bg-navy-900/40 text-slate-400 border-slate-700/60 hover:border-slate-600"
            }`}
          >
            <span>{f.label}</span>
            <span className="tabular-nums">{f.count}</span>
          </button>
        ))}

        <div className="flex-1" />

        {/* Clear button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowClear(!showClear)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold text-slate-500 hover:text-rose-400 border border-slate-700/60 hover:border-rose-500/30 transition-all"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>
          <AnimatePresence>
            {showClear && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowClear(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.95 }}
                  className="absolute right-0 top-full mt-1 z-20 bg-navy-950 border border-slate-700 rounded-xl p-1.5 shadow-2xl min-w-[140px]"
                >
                  <button
                    type="button"
                    onClick={() => { clearTasks("completed"); setShowClear(false); }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800 transition-colors"
                  >
                    Clear completed
                  </button>
                  <button
                    type="button"
                    onClick={() => { clearTasks("failed"); setShowClear(false); }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800 transition-colors"
                  >
                    Clear failed
                  </button>
                  <button
                    type="button"
                    onClick={() => { clearTasks(); setShowClear(false); }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    Clear all
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Task list */}
      <div className="space-y-2">
        {tasks.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <ListTodo className="w-10 h-10 text-slate-700 mb-3" />
            <p className="text-sm text-slate-500">
              {taskFilter === "all" ? "No tasks yet" : `No ${taskFilter} tasks`}
            </p>
          </div>
        ) : (
          tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))
        )}
      </div>
    </motion.div>
  );
}

// ─── Logs Tab ────────────────────────────────────────────────────────────────

function LogsTab({ browserLogs, aiLogs }: { browserLogs: LogEntry[]; aiLogs: LogEntry[] }) {
  const [logFilter, setLogFilter] = useState<"all" | "browser" | "ai">("all");
  const [levelFilter, setLevelFilter] = useState<"all" | "info" | "warn" | "error" | "debug">("all");

  const filtered = useMemo(() => {
    let logs: LogEntry[];
    switch (logFilter) {
      case "browser": logs = browserLogs; break;
      case "ai": logs = aiLogs; break;
      default: logs = [...browserLogs, ...aiLogs].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }
    if (levelFilter !== "all") {
      logs = logs.filter((l) => l.level === levelFilter);
    }
    return logs.slice(0, 100);
  }, [logFilter, levelFilter, browserLogs, aiLogs]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-4"
    >
      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: "all" as const, label: "All", count: browserLogs.length + aiLogs.length },
          { id: "browser" as const, label: "Browser", count: browserLogs.length },
          { id: "ai" as const, label: "AI", count: aiLogs.length },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setLogFilter(f.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              logFilter === f.id
                ? "bg-teal-600 text-white border-teal-600"
                : "bg-navy-900/40 text-slate-400 border-slate-700/60 hover:border-slate-600"
            }`}
          >
            <span>{f.label}</span>
            <span className="tabular-nums">{f.count}</span>
          </button>
        ))}

        {/* Level filter */}
        <div className="h-6 w-px bg-slate-800 mx-1" />

        <button
          type="button"
          onClick={() => setLevelFilter(levelFilter === "error" ? "all" : "error")}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            levelFilter === "error" ? "bg-rose-600/20 text-rose-400 border-rose-600/40" : "bg-navy-900/40 text-slate-400 border-slate-700/60 hover:border-slate-600"
          }`}
        >
          <AlertTriangle className="w-3 h-3" />
          Errors only
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={() => clearLogs()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold text-slate-500 hover:text-rose-400 border border-slate-700/60 hover:border-rose-500/30 transition-all"
        >
          <Trash2 className="w-3 h-3" />
          Clear logs
        </button>
      </div>

      {/* Log entries */}
      <div className="rounded-xl border border-slate-800/60 bg-navy-900/30 p-4">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <Terminal className="w-10 h-10 text-slate-700 mb-3" />
            <p className="text-sm text-slate-500">No logs to display</p>
          </div>
        ) : (
          <div className="space-y-1 max-h-[600px] overflow-y-auto">
            {filtered.map((log) => (
              <LogRow key={log.id} log={log} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════

export default function Dashboard() {
  const { isChecking } = useAuthGuard();
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");

  if (isChecking) {
    return (
      <div className="min-h-screen bg-navy flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }
  const [profile, setProfile] = useState({ name: "", email: "", phone: "", city: "", profession: "" });
  const [apps, setApps] = useState<Application[]>([]);
  const [runningTasks, setRunningTasks] = useState<Task[]>([]);
  const [completedTasks, setCompletedTasks] = useState<Task[]>([]);
  const [failedTasks, setFailedTasks] = useState<Task[]>([]);
  const [browserLogs, setBrowserLogs] = useState<LogEntry[]>([]);
  const [aiLogs, setAILogs] = useState<LogEntry[]>([]);

  // Load data
  useEffect(() => {
    const p = getProfile();
    if (p) setProfile({ name: p.name || "", email: p.email || "", phone: p.phone || "", city: p.city || "", profession: p.profession || "" });

    // Seed sample data if empty
    seedSampleData();

    const refreshData = async () => {
      const apps = await fetchApplications();
      setApps(apps);
      setRunningTasks(getRunningTasks());
      setCompletedTasks(getCompletedTasks());
      setFailedTasks(getFailedTasks());
      setBrowserLogs(getBrowserLogs());
      setAILogs(getAILogs());
    };

    refreshData();

    // Refresh every 3 seconds for live feel
    const interval = setInterval(refreshData, 3000);
    // Listen for updates
    const handleUpdate = () => refreshData();
    window.addEventListener("application-updated", handleUpdate);
    window.addEventListener("task-updated", handleUpdate);

    setHydrated(true);
    return () => {
      clearInterval(interval);
      window.removeEventListener("application-updated", handleUpdate);
      window.removeEventListener("task-updated", handleUpdate);
    };
  }, []);

  const profilePercent = useMemo(() => {
    let pct = 0;
    if (profile.name) pct += 25;
    if (profile.email) pct += 25;
    if (profile.phone) pct += 20;
    if (profile.city) pct += 15;
    if (profile.profession) pct += 15;
    return pct;
  }, [profile]);

  const statCards: StatCard[] = [
    { label: "Active Tasks", value: runningTasks.length, icon: Activity, color: "bg-blue-600/20 border border-blue-500/40", bgGradient: "from-blue-500/10 to-blue-600/5" },
    { label: "Completed", value: completedTasks.length, icon: CheckCircle, color: "bg-emerald-600/20 border border-emerald-500/40", bgGradient: "from-emerald-500/10 to-emerald-600/5" },
    { label: "Applications", value: apps.length, icon: FileText, color: "bg-amber-600/20 border border-amber-500/40", bgGradient: "from-amber-500/10 to-amber-600/5" },
    { label: "Failed Tasks", value: failedTasks.length, icon: AlertCircle, color: "bg-rose-600/20 border border-rose-500/40", bgGradient: "from-rose-500/10 to-rose-600/5" },
  ];

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-navy flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy relative overflow-x-hidden">
      {/* Background effects */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)`, backgroundSize: "40px 40px" }} />
      <div className="fixed top-1/3 -left-40 w-80 h-80 bg-teal-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-1/3 -right-40 w-80 h-80 bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <motion.h1
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2"
          >
            <LayoutDashboard className="w-5 h-5 text-teal-400" />
            Dashboard
          </motion.h1>

          <div className="flex items-center gap-2">
            <TabBar activeTab={activeTab} setActiveTab={setActiveTab} />
          </div>
        </div>

        {/* ── Tab Content ──────────────────────────────────────────────── */}
        {activeTab === "overview" && (
          <OverviewTab
            apps={apps}
            runningTasks={runningTasks}
            completedTasks={completedTasks}
            failedTasks={failedTasks}
            browserLogs={browserLogs}
            aiLogs={aiLogs}
            profile={profile}
            profilePercent={profilePercent}
            statCards={statCards}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === "applications" && (
          <ApplicationsTab apps={apps} />
        )}

        {activeTab === "tasks" && (
          <TasksTab running={runningTasks} completed={completedTasks} failed={failedTasks} />
        )}

        {activeTab === "logs" && (
          <LogsTab browserLogs={browserLogs} aiLogs={aiLogs} />
        )}
      </div>
    </div>
  );
}
