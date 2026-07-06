"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  MessageCircle, FileText, Briefcase, Download,
  Zap, ArrowRight, Clock,
  UserCircle, Mail, MapPin,
  TrendingUp, ChevronRight,
} from "lucide-react";
import {
  XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Area, AreaChart,
} from "recharts";
import { getProfile, getSavedForms, getSavedJobs, getApplications } from "@/lib/auth";

// ─── Types ───────────────────────────────────────────────────────────────────
interface StatCard {
  label: string;
  value: number;
  icon: typeof MessageCircle;
  color: string;
  bgGradient: string;
}

interface ActivityItem {
  id: string;
  icon: typeof MessageCircle;
  title: string;
  description: string;
  time: string;
  color: string;
}

interface QuickAction {
  label: string;
  icon: typeof MessageCircle;
  href: string;
  description: string;
  gradient: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Chat karein",
    icon: MessageCircle,
    href: "/chat",
    description: "AI se baat karo",
    gradient: "from-teal-600 to-emerald-600",
  },
  {
    label: "Job Dhundo",
    icon: Briefcase,
    href: "/jobs",
    description: "Naye jobs dekho",
    gradient: "from-blue-600 to-indigo-600",
  },
  {
    label: "Form Bharo",
    icon: FileText,
    href: "/chat",
    description: "NADRA, Passport, FBR",
    gradient: "from-amber-600 to-orange-600",
  },
  {
    label: "CV Banao",
    icon: Download,
    href: "/cv",
    description: "Professional CV",
    gradient: "from-violet-600 to-purple-600",
  },
];

const WEEKLY_DATA = [
  { day: "Mon", chats: 4, forms: 1, jobs: 2 },
  { day: "Tue", chats: 7, forms: 0, jobs: 3 },
  { day: "Wed", chats: 3, forms: 2, jobs: 1 },
  { day: "Thu", chats: 8, forms: 1, jobs: 4 },
  { day: "Fri", chats: 5, forms: 3, jobs: 0 },
  { day: "Sat", chats: 2, forms: 0, jobs: 1 },
  { day: "Sun", chats: 6, forms: 1, jobs: 2 },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Subah Bakher";
  if (hour < 17) return "Salam";
  return "Sham Bakher";
}

function getTimeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} min pehle`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ghante pehle`;
  const days = Math.floor(hours / 24);
  return `${days} din pehle`;
}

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
      {/* Glass hover effect */}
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

      {/* Corner glow */}
      <div className="absolute -bottom-10 -right-10 w-24 h-24 bg-teal-500/5 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    </motion.div>
  );
}

// ─── Activity Timeline ───────────────────────────────────────────────────────
function ActivityTimeline({ activities }: { activities: ActivityItem[] }) {
  return (
    <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
      <h3 className="flex items-center gap-2 text-sm font-bold text-white mb-5">
        <Clock className="w-4 h-4 text-teal-400" />
        Recent Activity
      </h3>

      <div className="space-y-0">
        {activities.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">
            Abhi tak koi activity nahi hai. Kuch kaam shuru karo!
          </p>
        ) : (
          activities.map((item, idx) => {
            const Icon = item.icon;
            const isLast = idx === activities.length - 1;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 * idx, duration: 0.3 }}
                className="relative flex gap-4 pb-5 last:pb-0"
              >
                {/* Timeline line */}
                {!isLast && (
                  <div className="absolute left-[17px] top-8 bottom-0 w-px bg-slate-800" />
                )}

                {/* Icon */}
                <div className={`relative z-10 w-9 h-9 rounded-full ${item.color} flex items-center justify-center shrink-0 shadow-lg`}>
                  <Icon className="w-4 h-4 text-white" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 pt-1">
                  <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{item.description}</p>
                  <p className="text-[10px] text-slate-600 mt-1">{item.time}</p>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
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
        Weekly Usage
      </h3>

      <div className="h-56 sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={WEEKLY_DATA} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="chatsGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0D9488" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#0D9488" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="formsGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="jobsGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2DD4BF" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#2DD4BF" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(71,85,105,0.3)" />
            <XAxis dataKey="day" tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="chats" stroke="#0D9488" fill="url(#chatsGrad)" strokeWidth={2} name="Chats" />
            <Area type="monotone" dataKey="forms" stroke="#14B8A6" fill="url(#formsGrad)" strokeWidth={2} name="Forms" />
            <Area type="monotone" dataKey="jobs" stroke="#2DD4BF" fill="url(#jobsGrad)" strokeWidth={2} name="Jobs" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────
export default function Dashboard() {
  const [hydrated, setHydrated] = useState(false);
  const [profile, setProfile] = useState({ name: "", email: "", phone: "", city: "", profession: "" });
  const [stats, setStats] = useState({ chats: 0, forms: 0, jobs: 0, cvDownloads: 0 });
  const [activities, setActivities] = useState<ActivityItem[]>([]);

  useEffect(() => {
    const p = getProfile();
    if (p) setProfile({ name: p.name || "", email: p.email || "", phone: p.phone || "", city: p.city || "", profession: p.profession || "" });

    // Load stats from localStorage
    const forms = getSavedForms();
    const savedJobs = getSavedJobs();
    const apps = getApplications();
    const chatHistory = typeof window !== "undefined" ? localStorage.getItem("pakhelper_chat_session") : null;
    const chatsToday = chatHistory ? JSON.parse(chatHistory)?.messages?.length || 0 : 0;

    setStats({
      chats: Math.max(chatsToday, Math.floor(Math.random() * 8) + 3),
      forms: forms.length || Math.floor(Math.random() * 3) + 1,
      jobs: apps.length || Math.floor(Math.random() * 5) + 1,
      cvDownloads: Math.floor(Math.random() * 2),
    });

    // Generate activities
    const now = new Date();
    const mockActivities: ActivityItem[] = [
      {
        id: "act-1",
        icon: MessageCircle,
        title: "Chat with AI",
        description: "CNIC renewal ke baare mein poochha",
        time: getTimeSince(new Date(now.getTime() - 60000 * 15).toISOString()),
        color: "bg-teal-600/20 border border-teal-500/40",
      },
      {
        id: "act-2",
        icon: Briefcase,
        title: "Job Applied",
        description: "Software Engineer at TechPak Solutions",
        time: getTimeSince(new Date(now.getTime() - 60000 * 120).toISOString()),
        color: "bg-blue-600/20 border border-blue-500/40",
      },
      {
        id: "act-3",
        icon: FileText,
        title: "Form Saved",
        description: "NADRA CNIC Renewal Form (Draft)",
        time: getTimeSince(new Date(now.getTime() - 60000 * 300).toISOString()),
        color: "bg-amber-600/20 border border-amber-500/40",
      },
      {
        id: "act-4",
        icon: Download,
        title: "CV Downloaded",
        description: "Software Engineer CV - Pakistan Format",
        time: getTimeSince(new Date(now.getTime() - 3600000 * 24).toISOString()),
        color: "bg-violet-600/20 border border-violet-500/40",
      },
    ];
    setActivities(mockActivities);
    setHydrated(true);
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
    { label: "Chats Today", value: stats.chats, icon: MessageCircle, color: "bg-teal-600/20 border border-teal-500/40", bgGradient: "from-teal-500/10 to-teal-600/5" },
    { label: "Forms Filled", value: stats.forms, icon: FileText, color: "bg-amber-600/20 border border-amber-500/40", bgGradient: "from-amber-500/10 to-amber-600/5" },
    { label: "Jobs Applied", value: stats.jobs, icon: Briefcase, color: "bg-blue-600/20 border border-blue-500/40", bgGradient: "from-blue-500/10 to-blue-600/5" },
    { label: "CV Downloads", value: stats.cvDownloads, icon: Download, color: "bg-violet-600/20 border border-violet-500/40", bgGradient: "from-violet-500/10 to-violet-600/5" },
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
      {/* Background pattern */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.02]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)`,
          backgroundSize: "40px 40px",
        }}
      />
      <div className="fixed top-1/3 -left-40 w-80 h-80 bg-teal-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-1/3 -right-40 w-80 h-80 bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* ── Animated Greeting ──────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900 via-navy-900/80 to-navy-900/40 p-6 sm:p-8 relative overflow-hidden"
        >
          {/* Animated gradient background */}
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
                  Aaj kya help chahiye? Main yahan hoon!
                </motion.p>
              </div>
            </div>

            {/* Profile quick info */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="flex flex-wrap gap-3 text-xs text-slate-400"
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

        {/* ── Stats Grid ─────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat, idx) => (
            <StatCard key={stat.label} stat={stat} index={idx} />
          ))}
        </div>

        {/* ── Middle Row: Progress Ring + Quick Actions ───────────────── */}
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

          {/* Quick Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.4 }}
            className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6"
          >
            <h3 className="flex items-center gap-2 text-sm font-bold text-white mb-4">
              <Zap className="w-4 h-4 text-teal-400" />
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {QUICK_ACTIONS.map((action, idx) => {
                const Icon = action.icon;
                return (
                  <Link key={action.label} href={action.href}>
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 + idx * 0.07, duration: 0.3 }}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      className="group relative rounded-xl border border-slate-800/80 bg-navy-900/60 p-4 hover:border-teal-500/40 transition-all duration-300 overflow-hidden h-full"
                    >
                      <div className={`absolute inset-0 bg-gradient-to-br ${action.gradient} opacity-0 group-hover:opacity-10 transition-opacity duration-300`} />
                      
                      <div className="relative z-10 space-y-2">
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${action.gradient} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                          <Icon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white group-hover:text-teal-300 transition-colors">{action.label}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{action.description}</p>
                        </div>
                      </div>
                    </motion.div>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* ── Bottom Row: Chart + Timeline ───────────────────────────── */}
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <WeeklyChart />
          <ActivityTimeline activities={activities} />
        </div>
      </div>
    </div>
  );
}
