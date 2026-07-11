"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bot,
  MessageCircle,
  Briefcase,
  FileText,
  FileCode,
  Zap,
  Search,
  ArrowRight,
  User,
  TrendingUp,
  Star,
  CheckCircle,
  Building2,
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════════
// DATA
// ═══════════════════════════════════════════════════════════════════════════════

const COMPANIES = [
  { name: "Systems Ltd", initials: "SL", color: "from-blue-500 to-cyan-500" },
  { name: "10Pearls", initials: "10P", color: "from-emerald-500 to-teal-500" },
  { name: "Techlogix", initials: "TL", color: "from-violet-500 to-purple-500" },
  { name: "Contour Software", initials: "CS", color: "from-rose-500 to-pink-500" },
  { name: "Devsinc", initials: "DS", color: "from-amber-500 to-orange-500" },
  { name: "Arbisoft", initials: "AR", color: "from-indigo-500 to-blue-500" },
  { name: "NorthBay", initials: "NB", color: "from-teal-500 to-emerald-500" },
  { name: "Afiniti", initials: "AF", color: "from-cyan-500 to-sky-500" },
  { name: "Careem", initials: "CR", color: "from-green-500 to-emerald-500" },
  { name: "Zameen", initials: "ZN", color: "from-red-500 to-rose-500" },
];

const WEEKLY_DATA = [
  { day: "Mon", value: 4 },
  { day: "Tue", value: 7 },
  { day: "Wed", value: 3 },
  { day: "Thu", value: 8 },
  { day: "Fri", value: 5 },
  { day: "Sat", value: 2 },
  { day: "Sun", value: 6 },
];

const QUICK_ACTIONS_HERO = [
  { label: "AI Chat", icon: MessageCircle, href: "/chat", color: "from-primary to-accent", shortcut: "⌘K" },
  { label: "Find Jobs", icon: Briefcase, href: "/jobs", color: "from-emerald-500 to-teal-500", shortcut: "⌘J" },
  { label: "Build CV", icon: FileCode, href: "/cv", color: "from-violet-500 to-purple-500", shortcut: "⌘V" },
  { label: "Profile", icon: User, href: "/profile", color: "from-amber-500 to-orange-500", shortcut: "⌘P" },
];

const GREETINGS = [
  { time: [0, 11], text: "Subah Bakher", emoji: "🌅" },
  { time: [11, 17], text: "Salam", emoji: "☀️" },
  { time: [17, 24], text: "Sham Bakher", emoji: "🌙" },
];

function getGreeting() {
  const hour = new Date().getHours();
  return GREETINGS.find((g) => hour >= g.time[0] && hour < g.time[1]) || GREETINGS[0];
}

const TYPING_MESSAGES = [
  "Aaj main aapki kya help kar sakta hoon?",
  "Jobs, forms, CV — sab yahan hai!",
  "Pakistan ka pehla AI assistant!",
  "Koi form bharna hai? Main hoon na!",
];

const SEARCH_PLACEHOLDERS = [
  "Search jobs, forms, or anything...",
  "React Developer jobs in Lahore?",
  "CNIC renewal form bharwana hai?",
  "University admission forms...",
];

// ═══════════════════════════════════════════════════════════════════════════════
// TYPING TEXT
// ═══════════════════════════════════════════════════════════════════════════════

function TypingText({ texts, className = "" }: { texts: string[]; className?: string }) {
  const [textIndex, setTextIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const currentText = texts[textIndex];
    if (isPaused) {
      const timeout = setTimeout(() => {
        setIsPaused(false);
        setIsDeleting(true);
      }, 2000);
      return () => clearTimeout(timeout);
    }
    if (isDeleting) {
      if (charIndex === 0) {
        setIsDeleting(false);
        setTextIndex((prev) => (prev + 1) % texts.length);
        return;
      }
      const timeout = setTimeout(() => {
        setCharIndex((prev) => prev - 1);
      }, 30);
      return () => clearTimeout(timeout);
    }
    if (charIndex === currentText.length) {
      setIsPaused(true);
      return;
    }
    const timeout = setTimeout(() => {
      setCharIndex((prev) => prev + 1);
    }, 50 + Math.random() * 30);
    return () => clearTimeout(timeout);
  }, [charIndex, isDeleting, isPaused, textIndex, texts]);

  return (
    <span className={className}>
      {texts[textIndex].slice(0, charIndex)}
      <motion.span
        animate={{ opacity: [1, 0] }}
        transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
        className="inline-block w-[2px] h-[1em] bg-teal-400 ml-0.5 align-middle"
      />
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// AI ASSISTANT
// ═══════════════════════════════════════════════════════════════════════════════

function AIAssistant() {
  return (
    <div className="relative flex items-center justify-center">
      {/* Outer glow rings */}
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute w-28 h-28 rounded-full bg-primary/20 blur-2xl"
      />
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.15, 0.3, 0.15] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
        className="absolute w-24 h-24 rounded-full bg-accent/15 blur-2xl"
      />

      {/* Rotating ring */}
      <div className="absolute w-20 h-20">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
          className="w-full h-full rounded-full border-2 border-transparent border-t-primary/40 border-r-accent/30 border-b-primary/20 border-l-accent/10"
        />
      </div>
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        className="absolute w-16 h-16"
      >
        <div className="w-full h-full rounded-full border border-transparent border-t-accent/30 border-r-primary/20 border-b-accent/10 border-l-primary/20" />
      </motion.div>

      {/* Bot icon */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.2 }}
        className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-2xl shadow-primary/30 z-10"
      >
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <Bot className="w-8 h-8 text-white" />
        </motion.div>
        {/* Pulse dot */}
        <motion.span
          animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-background"
        />
      </motion.div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// FLOATING STAT CARD
// ═══════════════════════════════════════════════════════════════════════════════

function FloatingStatCard({
  icon: Icon,
  label,
  value,
  suffix = "",
  color,
  delay,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  suffix?: string;
  color: string;
  delay: number;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const duration = 1500;
    const step = Math.max(1, Math.floor(value / 45));
    const timer = setInterval(() => {
      start += step;
      if (start >= value) {
        setCount(value);
        clearInterval(timer);
      } else {
        setCount(start);
      }
    }, duration / 45);
    return () => clearInterval(timer);
  }, [value]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="group relative"
    >
      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay }}
        className="relative rounded-xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-sm p-4 hover:bg-white/[0.06] hover:border-white/[0.1] transition-all duration-300"
      >
        <div className="flex items-start justify-between">
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold text-white/30 uppercase tracking-wider">{label}</p>
            <motion.p
              key={count}
              initial={{ scale: 1.1 }}
              animate={{ scale: 1 }}
              className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums"
            >
              {count}{suffix}
            </motion.p>
          </div>
          <div className={`p-2.5 rounded-xl ${color} shrink-0 group-hover:scale-110 transition-transform duration-300`}>
            <Icon className="w-4 h-4 text-white" />
          </div>
        </div>
        {/* Subtle glow on hover */}
        <div className="absolute -inset-1 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-gradient-to-r from-transparent via-white/[0.02] to-transparent blur-xl" />
      </motion.div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCORE RING
// ═══════════════════════════════════════════════════════════════════════════════

function ScoreRing({
  percent,
  label,
  sublabel,
  color,
  size = 100,
  strokeWidth = 6,
}: {
  percent: number;
  label: string;
  sublabel: string;
  color: string;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  const gradientId = `scoreGrad-${color.replace(/[^a-zA-Z]/g, "")}`;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col items-center gap-2"
    >
      <div className="relative inline-flex items-center justify-center">
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.5, ease: "easeOut", delay: 0.3 }}
          />
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
              {color === "primary" && (
                <>
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="100%" stopColor="#2DD4BF" />
                </>
              )}
              {color === "teal" && (
                <>
                  <stop offset="0%" stopColor="#0D9488" />
                  <stop offset="100%" stopColor="#14B8A6" />
                </>
              )}
              {color === "amber" && (
                <>
                  <stop offset="0%" stopColor="#D97706" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </>
              )}
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6, duration: 0.4, type: "spring" }}
            className="text-lg font-extrabold text-white"
          >
            {percent}%
          </motion.span>
        </div>
      </div>
      <div className="text-center">
        <p className="text-[11px] font-bold text-white">{label}</p>
        <p className="text-[9px] text-white/30">{sublabel}</p>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MINI GRAPH
// ═══════════════════════════════════════════════════════════════════════════════

function MiniGraph() {
  const maxVal = Math.max(...WEEKLY_DATA.map((d) => d.value));
  const svgHeight = 80;
  const svgWidth = 200;

  const points = WEEKLY_DATA.map((d, i) => {
    const x = (i / (WEEKLY_DATA.length - 1)) * svgWidth;
    const y = svgHeight - (d.value / maxVal) * svgHeight;
    return `${x},${y}`;
  }).join(" ");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.5, duration: 0.5 }}
      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[9px] font-semibold text-white/30 uppercase tracking-wider">Weekly Activity</span>
        <TrendingUp className="w-3 h-3 text-emerald-400" />
      </div>
      <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-20">
        <defs>
          <linearGradient id="miniGraphGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
          </linearGradient>
        </defs>
        <motion.path
          d={`M${points} L${svgWidth},${svgHeight} L0,${svgHeight} Z`}
          fill="url(#miniGraphGrad)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.6 }}
        />
        <motion.path
          d={`M${points}`}
          fill="none"
          stroke="#7C3AED"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.8, ease: "easeInOut" }}
        />
        {/* Data points */}
        {WEEKLY_DATA.map((d, i) => {
          const cx = (i / (WEEKLY_DATA.length - 1)) * svgWidth;
          const cy = svgHeight - (d.value / maxVal) * svgHeight;
          return (
            <motion.circle
              key={i}
              cx={cx}
              cy={cy}
              r="3"
              fill="#7C3AED"
              stroke="#05070A"
              strokeWidth="2"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.8 + i * 0.08, duration: 0.3 }}
            />
          );
        })}
      </svg>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPANY LOGO MARQUEE
// ═══════════════════════════════════════════════════════════════════════════════

function CompanyMarquee() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.6, duration: 0.5 }}
      className="relative overflow-hidden"
    >
      <div className="flex items-center gap-1.5 mb-2">
        <Building2 className="w-3 h-3 text-white/20" />
        <span className="text-[9px] font-semibold text-white/20 uppercase tracking-wider">Featured Companies</span>
      </div>
      <div className="relative overflow-hidden">
        <motion.div
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="flex gap-2 w-max"
        >
          {[...COMPANIES, ...COMPANIES].map((company, i) => (
            <div
              key={i}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/[0.04] bg-white/[0.02] whitespace-nowrap"
            >
              <div className={`w-5 h-5 rounded-md bg-gradient-to-br ${company.color} flex items-center justify-center text-white text-[7px] font-bold`}>
                {company.initials}
              </div>
              <span className="text-[10px] font-medium text-white/40">{company.name}</span>
            </div>
          ))}
        </motion.div>
        {/* Gradient fades */}
        <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-background to-transparent pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background to-transparent pointer-events-none" />
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// INTERACTIVE SEARCH
// ═══════════════════════════════════════════════════════════════════════════════

function InteractiveSearch({ onSearch }: { onSearch?: (query: string) => void }) {
  const [query, setQuery] = useState("");
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Rotate placeholders
  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % SEARCH_PLACEHOLDERS.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch?.(query.trim());
    }
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4 }}
      className={`relative group transition-all duration-300 ${
        isFocused ? "scale-[1.02]" : ""
      }`}
    >
      <div
        className={`flex items-center gap-3 rounded-xl border transition-all duration-300 ${
          isFocused
            ? "border-primary/40 bg-white/[0.06] shadow-lg shadow-primary/10"
            : "border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.05] hover:border-white/[0.1]"
        }`}
      >
        <Search className={`w-4 h-4 ml-4 transition-colors duration-300 ${isFocused ? "text-primary" : "text-white/20 group-hover:text-white/40"}`} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={SEARCH_PLACEHOLDERS[placeholderIndex]}
          className="flex-1 bg-transparent border-none outline-none text-sm text-white placeholder:text-white/20 py-3 pr-4 min-w-0"
          spellCheck={false}
        />
        {query.trim() && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            type="submit"
            className="mr-2 p-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white transition-all"
          >
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        )}
        <kbd className="hidden sm:inline-flex items-center gap-1 mr-3 text-[10px] text-white/20 bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/[0.06]">
          <span>⌘</span>
          <span>K</span>
        </kbd>
      </div>
    </motion.form>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// QUICK ACTIONS
// ═══════════════════════════════════════════════════════════════════════════════

function QuickActionGrid() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4, duration: 0.4 }}
      className="flex items-center gap-2"
    >
      {QUICK_ACTIONS_HERO.map((action, i) => {
        const Icon = action.icon;
        return (
          <motion.div
            key={action.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 + i * 0.08, duration: 0.3 }}
          >
            <Link
              href={action.href}
              className="group relative flex items-center gap-2 px-3 py-2 rounded-lg border border-white/[0.06] hover:border-white/[0.12] bg-white/[0.02] hover:bg-white/[0.05] transition-all duration-200"
            >
              <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${action.color} flex items-center justify-center group-hover:scale-110 transition-transform duration-200`}>
                <Icon className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-xs font-semibold text-white/60 group-hover:text-white transition-colors hidden sm:inline">{action.label}</span>
            </Link>
          </motion.div>
        );
      })}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DASHBOARD HERO
// ═══════════════════════════════════════════════════════════════════════════════

interface DashboardHeroProps {
  userName?: string;
  resumeScore?: number;
  applicationScore?: number;
  totalApplications?: number;
  activeTasks?: number;
  completedTasks?: number;
}

export default function DashboardHero({
  userName = "Dost",
  resumeScore = 72,
  applicationScore = 45,
  totalApplications = 12,
  activeTasks = 3,
  completedTasks = 28,
}: DashboardHeroProps) {
  const greeting = getGreeting();

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-[#0B1220]/80 via-[#0E1322]/60 to-[#0B1220]/80 backdrop-blur-xl p-6 sm:p-8">
      {/* Background glow orbs */}
      <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-80 h-80 bg-accent/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/3 w-40 h-40 bg-emerald-500/5 rounded-full blur-[80px] pointer-events-none" />

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.015]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)`,
          backgroundSize: "32px 32px",
        }}
      />

      {/* ═══ Top Section: AI Assistant + Greeting + Search ═══ */}
      <div className="relative z-10 grid gap-6 lg:grid-cols-[auto_1fr_auto] lg:gap-8 items-start">
        {/* AI Assistant */}
        <div className="hidden sm:block">
          <AIAssistant />
        </div>

        {/* Greeting + Typing + Stats */}
        <div className="space-y-4">
          {/* Greeting */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-center gap-3">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 12 }}
                className="sm:hidden w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20"
              >
                <Bot className="w-5 h-5 text-white" />
              </motion.div>
              <div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white">
                  <motion.span
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.4 }}
                  >
                    {greeting.text}, {userName}! {greeting.emoji}
                  </motion.span>
                </h1>
                <p className="text-sm text-white/40 mt-1 h-6">
                  <TypingText texts={TYPING_MESSAGES} className="text-sm text-white/40" />
                </p>
              </div>
            </div>
          </motion.div>

          {/* Floating Statistics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <FloatingStatCard
              icon={Zap}
              label="Active Tasks"
              value={activeTasks}
              color="bg-primary/20 border border-primary/30"
              delay={0.25}
            />
            <FloatingStatCard
              icon={CheckCircle}
              label="Completed"
              value={completedTasks}
              color="bg-emerald-500/20 border border-emerald-500/30"
              delay={0.3}
            />
            <FloatingStatCard
              icon={FileText}
              label="Applications"
              value={totalApplications}
              color="bg-amber-500/20 border border-amber-500/30"
              delay={0.35}
            />
            <FloatingStatCard
              icon={Star}
              label="Resume Score"
              value={resumeScore}
              suffix="%"
              color="bg-violet-500/20 border border-violet-500/30"
              delay={0.4}
            />
          </div>

          {/* Interactive Search */}
          <InteractiveSearch onSearch={(q) => window.open(`/jobs?q=${encodeURIComponent(q)}`, "_self")} />

          {/* Quick Actions */}
          <QuickActionGrid />
        </div>

        {/* Right Side: Scores + Mini Graph */}
        <div className="flex flex-row lg:flex-col items-center gap-4 lg:gap-3">
          <ScoreRing percent={resumeScore} label="Resume" sublabel={`${resumeScore}% complete`} color="primary" size={90} />
          <div className="hidden lg:block w-full">
            <MiniGraph />
          </div>
          <ScoreRing percent={applicationScore} label="Profile" sublabel={`Applications ${applicationScore}%`} color="teal" size={90} />
        </div>
      </div>

      {/* Company Logos Marquee */}
      <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.06]">
        <CompanyMarquee />
      </div>
    </div>
  );
}
