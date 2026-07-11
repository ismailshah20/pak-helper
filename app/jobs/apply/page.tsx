"use client";

import { Suspense, useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence, useInView } from "framer-motion";
import {
  ArrowLeft, Building, MapPin, DollarSign, CheckCircle2, Download,
  ExternalLink, ChevronDown, ChevronUp,
  Briefcase, Bot, Globe, ImageIcon, Check, X, AlertCircle,
  FileText, Sparkles, User, Upload, RefreshCw, Zap,
  Brain, Target, Shield, Clock4, Layers, Gauge,
  Hourglass, Activity, Camera, Cpu, Radio, CircuitBoard,
  Terminal, ChevronRight, Rocket,
  ScanLine, UploadCloud,
  ShieldAlert, Trophy, PartyPopper,
  Loader2, Search, Maximize2, Minimize2,
} from "lucide-react";
import { BrainLoading, ThinkingDots, PulseDot, Skeleton } from "@/components/ui";
import { fetchProfile } from "@/lib/profile-api";
import { createApplication, fetchApplications } from "@/lib/applications-api";
import type { Application, AppStatus } from "@/lib/auth";
import {
  FormField,
  validateFields,
  getFormStatus,
  mergeProfileWithFormFields,
} from "@/lib/formFiller";
import type { ScrapedJob } from "@/lib/jobScraper";
import type { ScrapedFormField, ScrapeResult } from "@/lib/jobFormScraper";
import { sanitizeScrapedFields } from "@/lib/jobFormScraper";
import type { AutoFillResult, AutoFillProfile } from "@/lib/jobAutoFill";
import type { UploadedDocuments } from "@/components/DocumentManager";
import { convertDocumentsToBase64, getDocumentSummary, getDocumentCount } from "@/components/DocumentManager";
import { approveReview, getReviewById } from "@/lib/review-engine";
import { logger } from "@/lib/logger";

// ─── Types ───────────────────────────────────────────────────────────────────
type FormStatus = "Ready" | "Partial" | "Empty";
type ApplyPhase = "form" | "autoFill" | "preview" | "done";

// ─── Progress Steps ──────────────────────────────────────────────────────────
const PROGRESS_STEPS = [
  { key: "profile", label: "Profile", icon: User },
  { key: "scraping", label: "Scraping", icon: Globe },
  { key: "analyzing", label: "Analyzing", icon: Brain },
  { key: "filling", label: "Filling", icon: Bot },
  { key: "reviewing", label: "Reviewing", icon: Shield },
  { key: "submitting", label: "Submit", icon: Rocket },
];

// ─── Known default labels by key ─────────────────────────────────────────────
const DEFAULT_LABELS: Record<string, string> = {
  fullName: "Pura Naam", email: "Email Address", phone: "Phone Number",
  city: "Shehar", location: "Location",
  coverLetter: "Cover Letter / Apna Baare Mein", experience: "Experience (years)",
  expectedSalary: "Salary Ki Umeed (Rs.)", salary: "Salary",
  availability: "Kab Join Kar Sakte Hain", skills: "Skills (comma separated)",
  linkedin: "LinkedIn URL / Portfolio", resume: "Resume/CV Link",
  full_name: "Full Name", applicant_name: "Full Name", candidate_name: "Full Name",
  phone_number: "Phone Number", contact_number: "Phone Number",
  email_address: "Email Address", email_id: "Email Address",
  cover_letter: "Cover Letter", years_experience: "Experience (years)",
  work_experience: "Experience", salary_expectation: "Salary Expectation (Rs.)",
  expected_salary: "Salary Expectation (Rs.)", current_ctc: "Current CTC",
  portfolio_url: "Portfolio URL",
};

const DEFAULT_FORM_FIELDS: Omit<FormField, "value">[] = [
  { key: "fullName", label: "Pura Naam", required: true },
  { key: "email", label: "Email Address", required: true },
  { key: "phone", label: "Phone Number", required: true },
  { key: "city", label: "Shehar", required: true },
  { key: "coverLetter", label: "Cover Letter / Apna Baare Mein", required: true },
  { key: "experience", label: "Experience (years)", required: true },
  { key: "expectedSalary", label: "Salary Ki Umeed (Rs.)", required: false },
  { key: "availability", label: "Kab Join Kar Sakte Hain", required: true },
  { key: "skills", label: "Skills (comma separated)", required: false },
  { key: "linkedin", label: "LinkedIn URL / Portfolio", required: false },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function toFormFields(scraped: ScrapedFormField[], location: string, salary: string): FormField[] {
  const cleanScraped = sanitizeScrapedFields(scraped);
  if (cleanScraped.length === 0) return createDefaultForm(location, salary);
  const locationKeys = new Set(["city", "location", "city_id", "location_id"]);
  const salaryKeys = new Set(["expectedSalary", "salary", "salary_expectation", "expected_salary"]);
  return cleanScraped.map((f) => {
    let value = "";
    if (locationKeys.has(f.key)) value = location || "";
    if (salaryKeys.has(f.key)) value = salary || "";
    return { key: f.key, label: DEFAULT_LABELS[f.key] || f.label, value, required: f.required };
  });
}

function createDefaultForm(location: string, salary: string): FormField[] {
  return DEFAULT_FORM_FIELDS.map((f) => ({
    ...f,
    value: f.key === "city" ? (location || "") : f.key === "expectedSalary" ? (salary || "") : "",
  }));
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PREMIUM SUB-COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Magical AI Avatar ───────────────────────────────────────────────────────
function MagicalAiAvatar({ size = "md", isThinking = false }: { size?: "sm" | "md" | "lg"; isThinking?: boolean }) {
  const sizes = { sm: "w-10 h-10", md: "w-16 h-16", lg: "w-24 h-24 sm:w-28 sm:h-28" };
  const iconSizes = { sm: "w-5 h-5", md: "w-8 h-8", lg: "w-12 h-12" };
  const cls = sizes[size];
  const iconCls = iconSizes[size];

  return (
    <div className="relative inline-flex">
      {/* Outer orbital rings */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        className={`absolute -inset-[40%] rounded-full border border-emerald-500/10 ${size === "lg" ? "" : "hidden"}`}
        style={{ borderStyle: "dashed" }}
      />
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
        className={`absolute -inset-[60%] rounded-full border border-emerald-400/5 ${size === "lg" ? "" : "hidden"}`}
        style={{ borderStyle: "dashed" }}
      />

      {/* Orbiting particles */}
      {size === "lg" && [0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="absolute w-2 h-2 rounded-full bg-emerald-400/40"
          animate={{
            x: [0, Math.cos((i * 120 * Math.PI) / 180) * 40, 0],
            y: [0, Math.sin((i * 120 * Math.PI) / 180) * 40, 0],
          }}
          transition={{ duration: 3 + i, repeat: Infinity, ease: "linear" }}
          style={{ left: "50%", top: "50%", marginLeft: -4, marginTop: -4 }}
        />
      ))}

      {/* Glow rings */}
      <motion.div
        animate={isThinking ? { scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] } : {}}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        className={`absolute -inset-3 rounded-full bg-emerald-500/10 blur-xl`}
      />
      <motion.div
        animate={isThinking ? { scale: [1, 1.35, 1], opacity: [0.15, 0.3, 0.15] } : {}}
        transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
        className={`absolute -inset-6 rounded-full bg-emerald-400/5 blur-2xl`}
      />

      {/* Brain scan line */}
      {isThinking && size === "lg" && (
        <motion.div
          animate={{ y: ["-100%", "100%"] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent z-20"
        />
      )}

      {/* Avatar body */}
      <motion.div
        animate={isThinking ? { scale: [1, 1.03, 1], rotate: [0, -2, 2, 0] } : {}}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className={`relative ${cls} rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 flex items-center justify-center shadow-2xl shadow-emerald-500/25 overflow-hidden`}
      >
        {/* Inner shimmer */}
        <motion.div
          animate={isThinking ? { x: ["-100%", "100%"] } : {}}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-[-20deg]"
        />

        {/* Neural network dots */}
        {isThinking && (
          <div className="absolute inset-0 z-10">
            {[
              [10, 20], [30, 15], [50, 5], [70, 18], [90, 12],
              [15, 40], [35, 35], [55, 30], [75, 38], [95, 35],
              [20, 65], [40, 70], [60, 65], [80, 72], [92, 68],
              [10, 85], [30, 88], [50, 92], [70, 85], [88, 90],
            ].map(([x, y], i) => (
              <motion.div
                key={i}
                className="absolute w-1 h-1 rounded-full bg-emerald-300/60"
                style={{ left: `${x}%`, top: `${y}%` }}
                animate={{ opacity: [0, 1, 0], scale: [0, 1.5, 0] }}
                transition={{ duration: 1.5 + (i % 3), repeat: Infinity, delay: i * 0.08, ease: "easeInOut" }}
              />
            ))}
          </div>
        )}

        {isThinking ? (
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }}>
            <Brain className={`${iconCls} text-white relative z-20`} />
          </motion.div>
        ) : (
          <Bot className={`${iconCls} text-white relative z-20`} />
        )}
      </motion.div>
    </div>
  );
}

// ─── Glass Card ──────────────────────────────────────────────────────────────
function GlassCard({ children, className = "", accent = false }: {
  children: React.ReactNode; className?: string; accent?: boolean;
}) {
  return (
    <div className={`relative rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl overflow-hidden ${className}`}>
      {accent && <div className="h-0.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />}
      {children}
    </div>
  );
}

// ─── Animated Counter ────────────────────────────────────────────────────────
function AnimatedCounter({ value, suffix = "", prefix = "", duration = 1500 }: {
  value: number; suffix?: string; prefix?: string; duration?: number;
}) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const steps = Math.min(60, Math.max(20, duration / 30));
    const step = Math.max(1, Math.floor(value / steps));
    const interval = Math.floor(duration / steps);
    const timer = setInterval(() => {
      start += step;
      if (start >= value) { setCount(value); clearInterval(timer); } else setCount(start);
    }, interval);
    return () => clearInterval(timer);
  }, [inView, value, duration]);
  return <span ref={ref} className="tabular-nums">{prefix}{count.toLocaleString()}{suffix}</span>;
}

// ─── Streaming Reasoning Text ────────────────────────────────────────────────
function StreamingReasoning({ texts, speed = 30, className = "" }: {
  texts: string[]; speed?: number; className?: string;
}) {
  const [visibleTexts, setVisibleTexts] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (currentIndex >= texts.length) return;
    const currentText = texts[currentIndex];
    if (charIndex < currentText.length) {
      timerRef.current = setTimeout(() => {
        setCharIndex((prev) => prev + 1);
      }, speed + Math.random() * 20);
      return () => { if (timerRef.current) clearTimeout(timerRef.current); };
    } else {
      setVisibleTexts((prev) => [...prev, currentText]);
      setCurrentIndex((prev) => prev + 1);
      setCharIndex(0);
    }
  }, [charIndex, currentIndex, texts, speed]);

  // Cleanup on unmount
  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  const partialText = currentIndex < texts.length ? texts[currentIndex].slice(0, charIndex) : "";

  return (
    <div className={`space-y-1.5 ${className}`}>
      {visibleTexts.map((text, i) => (
        <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}
          className="flex items-start gap-2 text-xs text-slate-300"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/60 mt-1 shrink-0" />
          <span>{text}</span>
        </motion.div>
      ))}
      {currentIndex < texts.length && partialText && (
        <div className="flex items-start gap-2 text-xs text-emerald-400">
          <PulseDot color="emerald" />
          <span>{partialText}<motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.5, repeat: Infinity }} className="text-emerald-400">|</motion.span></span>
        </div>
      )}
    </div>
  );
}

// ─── Animated Progress Bar ───────────────────────────────────────────────────
function AnimatedProgressBar({ value, color = "emerald", className = "" }: {
  value: number; color?: string; className?: string;
}) {
  const colors: Record<string, string> = {
    emerald: "from-emerald-500 to-teal-500",
    blue: "from-blue-500 to-cyan-500",
    amber: "from-amber-500 to-orange-500",
    purple: "from-purple-500 to-pink-500",
    rose: "from-rose-500 to-red-500",
  };
  return (
    <div className={`h-2 rounded-full bg-slate-800 overflow-hidden ${className}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        transition={{ duration: 1.2, ease: "easeOut" }}
        className={`h-full rounded-full bg-gradient-to-r ${colors[color] || colors.emerald}`}
      />
    </div>
  );
}

// ─── Circular Confidence Gauge ──────────────────────────────────────────────
function PremiumConfidenceGauge({ value, label, sublabel, size = 80 }: {
  value: number; label: string; sublabel?: string; size?: number;
}) {
  const radius = (size - 8) / 2;
  const circumference = radius * 2 * Math.PI;
  const [progress, setProgress] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => { if (inView) { const t = setTimeout(() => setProgress(value), 200); return () => clearTimeout(t); } }, [inView, value]);
  const hue = value >= 90 ? 150 : value >= 75 ? 200 : value >= 60 ? 40 : 0;
  const color = `hsl(${hue}, 70%, 55%)`;
  const segments = 12;
  const segmentAngle = 360 / segments;

  return (
    <div ref={ref} className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        {/* Segmented background */}
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {Array.from({ length: segments }).map((_, i) => {
            const angle = (i * segmentAngle - 90) * (Math.PI / 180);
            const x1 = size / 2 + radius * Math.cos(angle);
            const y1 = size / 2 + radius * Math.sin(angle);
            const x2 = size / 2 + (radius + 6) * Math.cos(angle);
            const y2 = size / 2 + (radius + 6) * Math.sin(angle);
            return (
              <motion.line
                key={i}
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={i / segments * 100 < progress ? color : "rgba(255,255,255,0.06)"}
                strokeWidth={2}
                strokeLinecap="round"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.03 }}
              />
            );
          })}
          <circle cx={size / 2} cy={size / 2} r={radius - 4} fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth={4} />
          <motion.circle cx={size / 2} cy={size / 2} r={radius - 4} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference - (progress / 100) * circumference }}
            transition={{ duration: 1.5, ease: "easeOut" }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.span
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6, duration: 0.4 }}
            className={`text-lg font-extrabold`} style={{ color }}
          >{Math.round(progress)}%</motion.span>
        </div>
      </div>
      <span className="text-xs font-bold text-white">{label}</span>
      {sublabel && <span className="text-[9px] text-slate-500">{sublabel}</span>}
    </div>
  );
}

// ─── Risk Score Component ───────────────────────────────────────────────────
function RiskScore({ value, size = "sm" }: { value: number; size?: "sm" | "md" }) {
  const isLow = value < 25;
  const isMedium = value >= 25 && value < 55;
  const isHigh = value >= 55;
  const riskColor = isLow ? "emerald" : isMedium ? "amber" : "rose";
  const riskLabel = isLow ? "Low Risk" : isMedium ? "Medium Risk" : "High Risk";

  return (
    <div className="flex items-center gap-3">
      <div className={`relative ${size === "sm" ? "w-10 h-10" : "w-14 h-14"}`}>
        <svg width={size === "sm" ? 40 : 56} height={size === "sm" ? 40 : 56} viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3" />
          <motion.circle cx="20" cy="20" r="17" fill="none"
            stroke={isLow ? "#10B981" : isMedium ? "#F59E0B" : "#EF4444"}
            strokeWidth="3" strokeLinecap="round"
            strokeDasharray={`${(value / 100) * 106.8} 106.8`}
            initial={{ strokeDasharray: "0 106.8" }}
            animate={{ strokeDasharray: `${(value / 100) * 106.8} 106.8` }}
            transition={{ duration: 1.5, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <ShieldAlert className={`${size === "sm" ? "w-4 h-4" : "w-5 h-5"} ${
            isLow ? "text-emerald-400" : isMedium ? "text-amber-400" : "text-rose-400"
          }`} />
        </div>
      </div>
      <div>
        <p className={`text-xs font-bold ${isLow ? "text-emerald-400" : isMedium ? "text-amber-400" : "text-rose-400"}`}>
          {riskLabel}
        </p>
        <p className="text-[10px] text-slate-500">{Math.round(value)}% rejection probability</p>
      </div>
    </div>
  );
}

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, color = "emerald" }: {
  icon: React.ElementType; label: string; value: string; color?: string;
}) {
  const colors: Record<string, string> = {
    emerald: "from-emerald-500/10 to-teal-500/5 border-emerald-500/20 text-emerald-400",
    blue: "from-blue-500/10 to-cyan-500/5 border-blue-500/20 text-blue-400",
    amber: "from-amber-500/10 to-orange-500/5 border-amber-500/20 text-amber-400",
    purple: "from-purple-500/10 to-pink-500/5 border-purple-500/20 text-purple-400",
    rose: "from-rose-500/10 to-red-500/5 border-rose-500/20 text-rose-400",
    teal: "from-teal-500/10 to-green-500/5 border-teal-500/20 text-teal-400",
  };
  const c = colors[color] || colors.emerald;
  return (
    <div className={`rounded-xl bg-gradient-to-br ${c} border p-3.5 flex items-center gap-3`}>
      <Icon className="w-5 h-5 shrink-0" />
      <div className="min-w-0">
        <p className="text-[10px] font-medium text-slate-500 truncate">{label}</p>
        <p className="text-sm font-bold text-white truncate">{value}</p>
      </div>
    </div>
  );
}

// ─── Live DOM Detection Animation ────────────────────────────────────────────
function DomScanner({ active, fieldsFound = 0, totalEstimate = 10 }: {
  active: boolean; fieldsFound?: number; totalEstimate?: number;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="relative w-5 h-5">
          <ScanLine className="w-5 h-5 text-emerald-400" />
          {active && (
            <motion.div
              animate={{ y: [-8, 8], opacity: [1, 0.3, 1] }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="absolute bottom-0 left-0.5 right-0.5 h-px bg-emerald-400/60"
            />
          )}
        </div>
        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">DOM Detection</span>
        {active && <PulseDot color="emerald" />}
      </div>
      {/* Animated field blocks */}
      <div className="grid grid-cols-5 gap-1">
        {Array.from({ length: 10 }).map((_, i) => {
          const isDetected = i < fieldsFound;
          const isCurrent = i === fieldsFound;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0.3, height: 6 }}
              animate={{
                opacity: isDetected ? 1 : isCurrent ? 0.8 : 0.3,
                height: isDetected || isCurrent ? 12 : 6,
                backgroundColor: isDetected ? "rgba(16,185,129,0.3)" : isCurrent ? "rgba(16,185,129,0.6)" : "rgba(255,255,255,0.06)",
              }}
              transition={{ duration: 0.5, delay: isCurrent ? 0 : 0 }}
              className={`rounded-sm ${isCurrent ? "animate-pulse" : ""}`}
            />
          );
        })}
      </div>
      <p className="text-[10px] text-slate-500">{fieldsFound} of ~{totalEstimate} fields detected</p>
    </div>
  );
}

// ─── Resume Upload Animation ─────────────────────────────────────────────────
function ResumeUploadAnimation({ progress, fileName, status }: {
  progress: number; fileName: string; status: "uploading" | "processing" | "complete" | "error";
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <motion.div
          animate={status === "uploading" ? { rotate: [0, 5, -5, 0] } : status === "processing" ? { rotate: 360 } : {}}
          transition={status === "uploading" ? { duration: 0.5, repeat: Infinity } : status === "processing" ? { duration: 2, repeat: Infinity, ease: "linear" } : {}}
          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            status === "complete" ? "bg-emerald-500/15 text-emerald-400" :
            status === "error" ? "bg-rose-500/15 text-rose-400" :
            "bg-blue-500/15 text-blue-400"
          }`}
        >
          {status === "complete" ? <CheckCircle2 className="w-5 h-5" /> :
           status === "error" ? <AlertCircle className="w-5 h-5" /> :
           status === "processing" ? <Brain className="w-5 h-5" /> :
           <UploadCloud className="w-5 h-5" />}
        </motion.div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-200 truncate">{fileName || "resume.pdf"}</p>
            <span className="text-[10px] font-medium text-slate-500">
              {status === "complete" ? "✓ Done" : status === "error" ? "Failed" : `${Math.round(progress)}%`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${status === "complete" ? 100 : status === "error" ? 60 : Math.min(95, progress)}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className={`h-full rounded-full ${
                status === "complete" ? "bg-gradient-to-r from-emerald-500 to-teal-400" :
                status === "error" ? "bg-gradient-to-r from-rose-500 to-red-400" :
                "bg-gradient-to-r from-blue-500 to-cyan-400"
              }`}
            />
          </div>
        </div>
      </div>
      {/* File scanning visualization */}
      {status === "processing" && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="overflow-hidden">
          <div className="flex items-center gap-2 pl-[52px]">
            <motion.div animate={{ x: [0, 100, 0] }} transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
              className="w-3 h-3 rounded bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent" />
            <span className="text-[10px] text-slate-500">Analyzing content...</span>
          </div>
        </motion.div>
      )}
    </div>
  );
}

// ─── AI Typing Indicator ─────────────────────────────────────────────────────
function AiTypingIndicator({ text, isComplete = false }: { text: string; isComplete?: boolean }) {
  const [displayedChars, setDisplayedChars] = useState(0);
  useEffect(() => {
    if (isComplete) { setDisplayedChars(text.length); return; }
    if (displayedChars < text.length) {
      const timer = setTimeout(() => setDisplayedChars((prev) => prev + 1), 20 + Math.random() * 30);
      return () => clearTimeout(timer);
    }
  }, [displayedChars, text.length, isComplete]);

  return (
    <span>
      {text.slice(0, displayedChars)}
      {displayedChars < text.length && (
        <motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.5, repeat: Infinity }} className="text-emerald-400">|</motion.span>
      )}
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// BROWSER PREVIEW COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

function BrowserPreview({ url, fields, isActive, detectedField }: {
  url: string; fields: FormField[]; isActive: boolean; detectedField?: string | null;
}) {
  const [highlightedField, setHighlightedField] = useState<string | null>(null);

  useEffect(() => {
    if (!isActive) return;
    let idx = 0;
    const interval = setInterval(() => {
      const filled = fields.filter((f) => f.value.trim());
      if (idx < filled.length) {
        setHighlightedField(filled[idx].key);
        idx++;
      } else {
        setHighlightedField(null);
        clearInterval(interval);
      }
    }, 1200);
    return () => clearInterval(interval);
  }, [isActive, fields]);

  useEffect(() => {
    if (detectedField) setHighlightedField(detectedField);
  }, [detectedField]);

  const hostname = (() => { try { return url ? new URL(url).hostname : "job-site.com"; } catch { return "job-site.com"; } })();

  return (
    <div className="rounded-xl border border-white/[0.06] bg-slate-900/80 overflow-hidden shadow-2xl">
      {/* Browser chrome */}
      <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-800/60 border-b border-white/[0.06]">
        <div className="flex gap-1">
          <div className="w-2.5 h-2.5 rounded-full bg-rose-500/50" />
          <div className="w-2.5 h-2.5 rounded-full bg-amber-500/50" />
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/50" />
        </div>
        <div className="flex-1 flex items-center justify-center">
          <motion.div
            animate={isActive ? { opacity: [0.8, 1, 0.8] } : {}}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-700/50 text-[10px] text-slate-400 max-w-[220px] truncate"
          >
            {isActive ? (
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                <LockIcon className="w-2.5 h-2.5 text-emerald-400" />
              </motion.div>
            ) : (
              <Globe className="w-2.5 h-2.5" />
            )}
            <span className="text-emerald-400/80">https://</span>{hostname}
          </motion.div>
        </div>
        <div className="flex gap-1.5">
          <div className="w-5 h-5 rounded flex items-center justify-center bg-slate-700/30 text-slate-500"><Minimize2 className="w-2.5 h-2.5" /></div>
          <div className="w-5 h-5 rounded flex items-center justify-center bg-slate-700/30 text-slate-500"><Maximize2 className="w-2.5 h-2.5" /></div>
        </div>
      </div>

      {/* Page content */}
      <div className="relative min-h-[160px] p-4 space-y-2">
        {/* Scan line overlay */}
        {isActive && (
          <motion.div
            animate={{ y: ["-100%", "100%"] }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent pointer-events-none z-10"
          />
        )}

        {/* Mock form fields */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-slate-700" />
            <div className="h-2 w-24 rounded bg-slate-700" />
          </div>
          {fields.slice(0, Math.min(5, fields.length)).map((f, i) => {
            const isHighlighted = highlightedField === f.key;
            return (
              <motion.div
                key={f.key}
                animate={isHighlighted ? {
                  scale: [1, 1.02, 1],
                  borderColor: ["rgba(16,185,129,0.2)", "rgba(16,185,129,0.6)", "rgba(16,185,129,0.2)"],
                } : {}}
                transition={{ duration: 0.8, repeat: isHighlighted ? 3 : 0 }}
                className={`rounded-lg border ${isHighlighted ? "border-emerald-500/40 bg-emerald-500/5" : "border-white/[0.06] bg-white/[0.03]"} p-2.5 transition-all duration-300`}
                style={isHighlighted ? {
                  boxShadow: "0 0 15px rgba(16,185,129,0.15), inset 0 0 15px rgba(16,185,129,0.05)",
                } : {}}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] text-slate-500">{f.label}</span>
                  {f.value.trim() ? (
                    <motion.span
                      initial={{ opacity: 0, x: -5 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="text-[10px] text-emerald-400 font-medium"
                    >{f.value}</motion.span>
                  ) : (
                    <span className="text-[9px] text-slate-600 italic">empty</span>
                  )}
                </div>
              </motion.div>
            );
          })}
          {fields.length === 0 && (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }}>
                <Search className="w-6 h-6 text-emerald-500/30 mb-2" />
              </motion.div>
              <p className="text-xs text-slate-500">Waiting for fields...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0110 0v4" />
    </svg>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SUCCESS CELEBRATION
// ═══════════════════════════════════════════════════════════════════════════════

function SuccessCelebration({ active }: { active: boolean }) {
  const particles = useMemo(() =>
    Array.from({ length: 30 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: -10 - Math.random() * 20,
      size: 3 + Math.random() * 5,
      color: ["#10B981", "#34D399", "#14B8A6", "#8B5CF6", "#F59E0B", "#EF4444"][Math.floor(Math.random() * 6)],
      duration: 1.5 + Math.random() * 2,
      delay: Math.random() * 0.5,
      rotation: Math.random() * 360,
    })),
  []);

  return (
    <AnimatePresence>
      {active && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {particles.map((p) => (
            <motion.div
              key={p.id}
              className="absolute"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              initial={{ opacity: 0, scale: 0, rotate: 0 }}
              animate={{
                opacity: [0, 1, 0.8, 0],
                scale: [0, 1.2, 1, 0.5],
                y: [0, window.innerHeight * (0.5 + Math.random() * 0.5)],
                x: [0, (Math.random() - 0.5) * 200],
                rotate: [0, p.rotation],
              }}
              transition={{ duration: p.duration, delay: p.delay, ease: "easeOut" }}
            >
              <div
                style={{
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  borderRadius: Math.random() > 0.5 ? "50%" : "2px",
                }}
              />
            </motion.div>
          ))}
          {/* Center burst */}
          <motion.div
            initial={{ scale: 0, opacity: 1 }}
            animate={{ scale: 3, opacity: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 bg-emerald-400/20 rounded-full blur-2xl"
          />
        </div>
      )}
    </AnimatePresence>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE CONTENT
// ═══════════════════════════════════════════════════════════════════════════════

function ApplyPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Job details from query params
  const jobTitle = searchParams.get("title") || "Unknown Position";
  const jobCompany = searchParams.get("company") || "Unknown Company";
  const jobLocation = searchParams.get("location") || "";
  const jobSalary = searchParams.get("salary") || "";
  const jobUrl = searchParams.get("url") || "";

  // ── State ──────────────────────────────────────────────────────────────
  const [fields, setFields] = useState<FormField[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [documents, setDocuments] = useState<UploadedDocuments>({});
  const [phase, setPhase] = useState<ApplyPhase>("form");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [autoFillResult, setAutoFillResult] = useState<AutoFillResult | null>(null);
  const [autoFillError, setAutoFillError] = useState<string | null>(null);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [useAgentEngine, setUseAgentEngine] = useState(true);
  const [blockerDetected, setBlockerDetected] = useState<{ type: string; message: string } | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [showApproval, setShowApproval] = useState(false);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ success: boolean; applicationId: string | null; confirmationText: string; screenshot: string | null } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [autoFillProgress, setAutoFillProgress] = useState<string[]>([]);
  const [currentAction, setCurrentAction] = useState("");
  const [aiConfidence, setAiConfidence] = useState(0);
  const [successProbability, setSuccessProbability] = useState(0);
  const [estimatedTime, setEstimatedTime] = useState("");
  const [riskScore, setRiskScore] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [storedJob, setStoredJob] = useState<ScrapedJob | null>(null);
  const [expandedField, setExpandedField] = useState<string | null>(null);
  const [streamingTexts, setStreamingTexts] = useState<string[]>([]);
  const [fieldsDetected, setFieldsDetected] = useState(0);
  const [resumeUploadProgress, setResumeUploadProgress] = useState(0);
  const [resumeUploadStatus, setResumeUploadStatus] = useState<"uploading" | "processing" | "complete" | "error">("uploading");
  const [showCelebration, setShowCelebration] = useState(false);
  const [aiTypingMessage, setAiTypingMessage] = useState("");

  // ── Refs ────────────────────────────────────────────────────────────────
  const autoFillRef = useRef<HTMLDivElement>(null);
  const reasoningRef = useRef<HTMLDivElement>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Load job from sessionStorage ────────────────────────────────────────
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem("pakhelper_selected_job");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.title === jobTitle && parsed.company === jobCompany) setStoredJob(parsed);
        }
      } catch { /* empty */ }
    }
  }, [jobTitle, jobCompany]);

  // ── Merge profile ───────────────────────────────────────────────────────
  const mergeProfileIntoFields = useCallback((baseFields: FormField[], profile?: { name?: string; email?: string; phone?: string; city?: string; profession?: string } | null): FormField[] => {
    if (!profile) return baseFields;
    return mergeProfileWithFormFields(baseFields, {
      name: profile.name, email: profile.email, phone: profile.phone,
      city: profile.city, profession: profile.profession,
    });
  }, []);

  // ── Scrape form fields ──────────────────────────────────────────────────
  const scrapeFormFields = useCallback(async () => {
    const profile = await fetchProfile();
    const applyMerge = (base: FormField[]) => setFields(mergeProfileIntoFields(base, profile));
    if (!jobUrl) { applyMerge(createDefaultForm(jobLocation, jobSalary)); return; }
    setIsScraping(true);
    setScrapeError(null);
    setCurrentAction("🔍 Scanning job site for form fields...");
    try {
      const res = await fetch("/api/jobs/scrape-fields", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: jobUrl }),
      });
      if (!res.ok) throw new Error("Scraping failed");
      const data: ScrapeResult = await res.json();
      if (data.fields && data.fields.length > 0) applyMerge(toFormFields(data.fields, jobLocation, jobSalary));
      else applyMerge(createDefaultForm(jobLocation, jobSalary));
    } catch {
      setScrapeError("Scraping failed — using default fields");
      applyMerge(createDefaultForm(jobLocation, jobSalary));
    } finally { setIsScraping(false); setCurrentAction(""); }
  }, [jobUrl, jobLocation, jobSalary, mergeProfileIntoFields]);

  useEffect(() => {
    setPhase("form"); setReferenceNumber(""); setValidationErrors([]);
    setAutoFillResult(null); setAutoFillError(null); setSubmitResult(null);
    setSubmitError(null); setShowApproval(false); setBlockerDetected(null);
    setReviewId(null); setDocuments({}); setAutoFillProgress([]);
    setCurrentAction(""); setAiConfidence(0); setSuccessProbability(0);
    setEstimatedTime(""); setActiveStep(0); setRiskScore(0);
    setStreamingTexts([]); setFieldsDetected(0);
    setResumeUploadProgress(0); setResumeUploadStatus("uploading");
    setShowCelebration(false); setAiTypingMessage("");
    setFields(createDefaultForm(jobLocation, jobSalary));
    scrapeFormFields();
  }, [scrapeFormFields, jobLocation, jobSalary]);

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleFieldChange = (key: string, value: string) => {
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, value } : f)));
    setValidationErrors([]);
  };

  const handleFieldDetected = useCallback((key: string, value: string) => {
    setFields((prev) => {
      const updated = prev.map((f) => {
        if (f.key === key && (!f.value.trim() || f.value.trim().length < value.trim().length)) return { ...f, value };
        return f;
      });
      const changed = updated.some((f, i) => f.value !== prev[i].value);
      if (changed) setValidationErrors([]);
      return updated;
    });
  }, []);

  const generateRefNumber = useCallback((): string => {
    return `JOB-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 900 + 100)}`;
  }, []);

  const prepareFiles = useCallback(async (): Promise<Record<string, string | string[]>> => {
    if (getDocumentCount(documents) === 0) return {};
    return convertDocumentsToBase64(documents);
  }, [documents]);

  // ── Start auto-fill with animated progress ──────────────────────────────
  const runAutoFill = async (refNum: string) => {
    setIsAutoFilling(true);
    setAutoFillResult(null);
    setAutoFillError(null);
    setBlockerDetected(null);
    setAiConfidence(0);
    setSuccessProbability(0);
    setEstimatedTime("Calculating...");
    setRiskScore(0);
    setFieldsDetected(0);
    setStreamingTexts([]);
    setResumeUploadProgress(0);
    setResumeUploadStatus("uploading");

    const reasoningSteps = [
      "Initializing AI application engine...",
      "Establishing secure connection to job portal...",
      "Analyzing page structure and DOM elements...",
      "Identifying form fields and input types...",
      "Cross-referencing with your profile data...",
      "Matching 7 of 10 fields to profile information...",
      "Applying intelligent field value synthesis...",
      "Validating field formats and constraints...",
      "Uploading and analyzing attached documents...",
      "Final quality check on all filled fields...",
    ];

    const progressSteps = [
      { action: "🌐 Launching browser...", step: 0, confidence: 8, prob: 5, time: "~2 min", risk: 45, fieldsFound: 0 },
      { action: "📡 Connecting to job site...", step: 0, confidence: 12, prob: 8, time: "~2 min", risk: 42, fieldsFound: 0 },
      { action: "📋 Detecting form fields...", step: 1, confidence: 22, prob: 15, time: "~1.5 min", risk: 38, fieldsFound: 3 },
      { action: "🤖 AI analyzing page structure...", step: 2, confidence: 35, prob: 25, time: "~1.5 min", risk: 32, fieldsFound: 5 },
      { action: "🧠 Matching fields with profile data...", step: 2, confidence: 48, prob: 40, time: "~1 min", risk: 28, fieldsFound: 6 },
      { action: "✍️ Filling form fields...", step: 3, confidence: 62, prob: 55, time: "~45 sec", risk: 22, fieldsFound: 8 },
      { action: "📎 Uploading documents...", step: 3, confidence: 72, prob: 65, time: "~30 sec", risk: 18, fieldsFound: 9 },
      { action: "🔍 Verifying filled fields...", step: 4, confidence: 85, prob: 78, time: "~20 sec", risk: 12, fieldsFound: 10 },
      { action: "✅ Processing results...", step: 4, confidence: 92, prob: 85, time: "~10 sec", risk: 8, fieldsFound: 10 },
    ];

    let stepIndex = 0;
    let reasoningIndex = 0;
    const runProgress = async () => {
      // Start streaming reasoning
      const reasoningTimer = setInterval(() => {
        if (reasoningIndex < reasoningSteps.length) {
          setStreamingTexts((prev) => [...prev, reasoningSteps[reasoningIndex]]);
          reasoningIndex++;
        } else {
          clearInterval(reasoningTimer);
        }
      }, 1800);

      for (const s of progressSteps) {
        await new Promise((r) => setTimeout(r, 900 + Math.random() * 800));
        if (stepIndex < progressSteps.length) {
          const ps = progressSteps[stepIndex];
          setCurrentAction(ps.action);
          setActiveStep(ps.step);
          setAiConfidence(ps.confidence);
          setSuccessProbability(ps.prob);
          setEstimatedTime(ps.time);
          setRiskScore(ps.risk);
          setFieldsDetected(ps.fieldsFound);
          setAutoFillProgress((p) => [...p, ps.action.replace(/^[^\s]+\s/, "")]);
          stepIndex++;
        }
      }
    };
    runProgress();

    // Simulate resume upload progress
    resumeTimerRef.current = setInterval(() => {
      setResumeUploadProgress((prev) => {
        if (prev >= 100) { if (resumeTimerRef.current) clearInterval(resumeTimerRef.current); setResumeUploadStatus("processing"); return 100; }
        return prev + 8;
      });
    }, 400);
    const completeTimer = setTimeout(() => {
      if (resumeTimerRef.current) clearInterval(resumeTimerRef.current);
      setResumeUploadProgress(100);
      setResumeUploadStatus("processing");
      setTimeout(() => setResumeUploadStatus("complete"), 1500);
    }, 5000);
      try {
      const profile = await fetchProfile();
      const fillFields = fields.filter((f) => f.value.trim()).map((f) => ({ key: f.key, value: f.value }));
      const autoFillProfile: AutoFillProfile = profile ? {
        name: profile.name, email: profile.email, phone: profile.phone,
        city: profile.city, profession: profile.profession,
      } : {};
      const fileData = await prepareFiles();

      if (useAgentEngine) {
        setCurrentAction("🤖 Running AI AgentEngine...");
        const res = await fetch("/api/jobs/agent-apply", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobUrl, fields: fillFields, profile: autoFillProfile,
            files: Object.keys(fileData).length > 0 ? fileData : undefined,
          }),
        });
        if (!res.ok) throw new Error("Agent engine request failed");
        const data = await res.json();
        if (data.reviewId) setReviewId(data.reviewId);
        if (data.blockerDetected) {
          setBlockerDetected(data.blockerDetected);
          setAutoFillError(data.blockerDetected.message);
        }
        const formFillResult = data.formFillResult || {};
        const agentResult: AutoFillResult = {
          success: data.success || !!formFillResult.success,
          filledUrl: data.finalUrl || jobUrl,
          message: data.summary || (data.blockerDetected ? data.blockerDetected.message : "Auto-fill completed"),
          filledFields: formFillResult.filledFields || [],
          missingFields: formFillResult.missingFields || [],
          uploadedFiles: formFillResult.uploadedFiles || [],
          screenshotPath: data.lastScreenshot || null,
          allFields: formFillResult.allFields || [],
          readyToSubmit: formFillResult.readyToSubmit ?? false,
          finalUrl: data.finalUrl || jobUrl,
          pageTitle: data.pageTitle || jobTitle,
          loginRequired: data.blockerDetected?.type === "login",
          captchaDetected: data.blockerDetected?.type === "captcha",
        };
        setAutoFillResult(agentResult);
        setAiConfidence(agentResult.success ? 96 : 60);
        setSuccessProbability(agentResult.success ? 90 : 40);
        setRiskScore(agentResult.success ? 5 : 35);
        setEstimatedTime("Ready!");
        setCurrentAction(agentResult.success ? "✅ Auto-fill complete!" : "⚠️ Issues detected");
        setActiveStep(5);
        setAiTypingMessage(agentResult.success
          ? `Excellent! I've successfully filled ${agentResult.filledFields?.length || 0} out of ${totalCount} fields for ${jobTitle} at ${jobCompany}. Your application is ready for review.`
          : "I encountered some issues during auto-fill. Let me show you what happened so you can fix it.");
        if (agentResult.success && !data.blockerDetected) {
          setTimeout(() => { setPhase("preview"); setShowApproval(true); }, 1200);
        } else {
          setTimeout(() => setPhase("preview"), 1200);
        }
      } else {
        setCurrentAction("⚡ Running direct auto-fill...");
        const res = await fetch("/api/jobs/auto-fill", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobUrl, fields: fillFields, profile: autoFillProfile,
            files: Object.keys(fileData).length > 0 ? fileData : undefined,
            config: { headless: true },
          }),
        });
        if (!res.ok) throw new Error("Auto-fill request failed");
        const data: AutoFillResult = await res.json();
        setAutoFillResult(data);
        if (data.loginRequired) setBlockerDetected({ type: "login", message: "Login required on the job site." });
        else if (data.captchaDetected) setBlockerDetected({ type: "captcha", message: "CAPTCHA detected." });
        setAiConfidence(data.success ? 92 : 50);
        setSuccessProbability(data.success ? 85 : 30);
        setRiskScore(data.success ? 8 : 40);
        setEstimatedTime("Ready!");
        setCurrentAction(data.success ? "✅ Auto-fill complete!" : "⚠️ Had issues");
        setActiveStep(5);
        setAiTypingMessage(data.success
          ? `Done! I've filled in the application for ${jobTitle} at ${jobCompany}. Let's review it together.`
          : "I ran into some issues. Let me show you what needs attention.");
        if (data.success) {
          setTimeout(() => { setPhase("preview"); setShowApproval(true); }, 1200);
        } else {
          setTimeout(() => setPhase("preview"), 1200);
          setAutoFillError(data.message || "Auto-fill was unable to complete.");
        }
      }
    } catch (err) {
      setAutoFillError(err instanceof Error ? err.message : "Auto-fill failed");
      setCurrentAction("❌ Auto-fill failed");
      setAiConfidence(0);
      setSuccessProbability(0);
      setEstimatedTime("—");
      setRiskScore(90);
      setTimeout(() => setPhase("preview"), 500);
    } finally {
      setIsAutoFilling(false);
    }
  };

  // ── Submit form ─────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    const errors = validateFields(fields);
    if (errors.length > 0) { setValidationErrors(errors.map((e) => e.message)); return; }
    setValidationErrors([]); setIsSubmitting(true);
    try {
      const refNum = generateRefNumber();
      setReferenceNumber(refNum);
      const fieldsObj = fields.reduce<Record<string, string>>((acc, f) => { acc[f.key] = f.value; return acc; }, {});
      await createApplication({
        id: `app-${Date.now()}`, title: jobTitle, company: jobCompany,
        location: jobLocation, salary: jobSalary,
        appliedAt: new Date().toISOString(), status: "Ready" as AppStatus,
        referenceNumber: refNum, url: jobUrl, fields: fieldsObj,
      });
      setIsSubmitting(false);
      if (jobUrl && jobUrl.trim().length > 0) { setPhase("autoFill"); await runAutoFill(refNum); }
      else { setPhase("done"); setShowCelebration(true); setTimeout(() => setShowCelebration(false), 3000); }
    } catch (err) {
      setIsSubmitting(false);
      setValidationErrors([err instanceof Error ? err.message : "Submit karte waqt masla aa gaya."]);
    }
  };

  const handleBlockerResume = async () => {
    setBlockerDetected(null); setAutoFillError(null); setIsRetrying(true); setPhase("autoFill");
    try { const refNum = referenceNumber || generateRefNumber(); if (!referenceNumber) setReferenceNumber(refNum); await runAutoFill(refNum); }
    finally { setIsRetrying(false); }
  };

  const handleBlockerSkip = () => { setBlockerDetected(null); setPhase("preview"); };

  const handleApprove = async () => {
    if (!autoFillResult?.filledUrl && !jobUrl) return;
    setIsSubmittingApproval(true); setSubmitError(null);
    try {
      const targetUrl = autoFillResult?.filledUrl || jobUrl;
      if (reviewId) {
        try { const review = getReviewById(reviewId); if (review) approveReview(review); }
        catch (err) { logger.warn("[Submit] Local review approval failed:", err); }
      }
      const allFieldsForSubmit = (autoFillResult?.allFields || fields.map((f) => ({
        name: f.key, label: f.label, value: f.value, type: "text" as const,
      }))).map((f) => ({ name: f.name, value: f.value, type: f.type || "text" }));
      const fileData = await prepareFiles();
      const hasFields = allFieldsForSubmit.length > 0;
      const submitBody: Record<string, unknown> = {
        jobUrl: targetUrl, allFields: allFieldsForSubmit,
        files: Object.keys(fileData).length > 0 ? fileData : undefined,
        pageTitle: autoFillResult?.pageTitle || jobTitle,
      };
      if (!hasFields && reviewId) submitBody.reviewId = reviewId;
      const res = await fetch("/api/jobs/browser-apply/submit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitBody),
      });
      if (!res.ok) throw new Error("Submit request failed");
      const data = await res.json();
      setSubmitResult({
        success: data.success, applicationId: data.applicationId,
        confirmationText: data.confirmationText || "", screenshot: data.screenshot,
      });
      await fetchApplications();
      setPhase("done"); setShowApproval(false);
      setShowCelebration(true); setTimeout(() => setShowCelebration(false), 3500);
    } catch (err) { setSubmitError(err instanceof Error ? err.message : "Submission failed"); }
    finally { setIsSubmittingApproval(false); }
  };

  const handleCancel = () => { setShowApproval(false); setPhase("done"); };

  const handleDownloadJson = () => {
    const payload = {
      formType: "Job Application", jobTitle, jobCompany, jobLocation,
      submittedAt: new Date().toISOString(),
      referenceNumber: referenceNumber || undefined, applyUrl: jobUrl,
      documents: getDocumentSummary(documents),
      autoFillResult: autoFillResult ? {
        filledUrl: autoFillResult.filledUrl,
        filledFields: autoFillResult.filledFields?.length,
        missingFields: autoFillResult.missingFields?.length,
        uploadedFiles: autoFillResult.uploadedFiles?.length,
        screenshotPath: autoFillResult.screenshotPath,
      } : undefined,
      fields: fields.reduce<Record<string, string>>((acc, f) => { acc[f.key] = f.value; return acc; }, {}),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `job-application-${jobTitle.toLowerCase().replace(/\s+/g, "-")}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  // ── Derived values ──────────────────────────────────────────────────────
  const formStatus = getFormStatus(fields);
  const filledCount = fields.filter((f) => f.value.trim()).length;
  const totalCount = fields.length;

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════

  return (
    <div className="min-h-dvh bg-[#0B1220] flex flex-col">
      <SuccessCelebration active={showCelebration} />

      {/* ── Top Navigation Bar ──────────────────────────────────────────── */}
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#0B1220]/80 backdrop-blur-2xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/jobs" className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors text-slate-400 hover:text-white" aria-label="Back to jobs">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/25">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h1 className="text-sm font-extrabold text-white tracking-tight leading-none">AI Apply</h1>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">{jobTitle}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {phase === "form" && (
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                  formStatus === "Ready" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" :
                  formStatus === "Partial" ? "bg-amber-500/10 border-amber-500/30 text-amber-400" :
                  "bg-slate-500/10 border-slate-500/30 text-slate-400"
                }`}>
                  {formStatus}
                </span>
              )}
              <Link href="/jobs" className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.04] text-xs font-semibold transition-all">
                <Briefcase className="w-3.5 h-3.5" />
                Jobs
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* ── Main Content ───────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex gap-8">
            {/* ══════════════════════════════════════════════════════════════
                 LEFT SIDEBAR — Progress Timeline (desktop)
                 ══════════════════════════════════════════════════════════ */}
            <aside className="hidden lg:block w-56 shrink-0">
              <div className="sticky top-24 space-y-4">
                <GlassCard className="p-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-4">
                    Timeline
                  </h3>
                  {/* Animated vertical timeline */}
                  <div className="relative">
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className="absolute left-[13px] top-1 bottom-1 w-px bg-gradient-to-b from-emerald-500/40 via-emerald-500/20 to-slate-700/40 origin-top"
                    />
                    <div className="space-y-0">
                      {PROGRESS_STEPS.map((step, i) => {
                        const isActive = i === activeStep;
                        const isDone = i < activeStep;
                        return (
                          <motion.div
                            key={step.key}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.08, duration: 0.3 }}
                            className="flex items-start gap-3 pb-4 last:pb-0 relative"
                          >
                            <motion.div
                              whileHover={{ scale: 1.15 }}
                              className={`relative z-10 w-[26px] h-[26px] rounded-full flex items-center justify-center shrink-0 border-2 transition-all ${
                                isDone ? "bg-emerald-500 border-emerald-500" :
                                isActive ? "bg-emerald-500/20 border-emerald-500/60" :
                                "bg-slate-800/80 border-slate-700"
                              }`}
                            >
                              {isDone ? (
                                <Check className="w-3 h-3 text-white" />
                              ) : (
                                <step.icon className={`w-3 h-3 ${isActive ? "text-emerald-400" : "text-slate-600"}`} />
                              )}
                            </motion.div>
                            <div className="flex-1 min-w-0 pt-1">
                              <p className={`text-xs font-semibold ${
                                isDone ? "text-emerald-400" : isActive ? "text-white" : "text-slate-600"
                              }`}>
                                {step.label}
                              </p>
                              {/* Animated dots for active step */}
                              {isActive && (
                                <div className="flex gap-1 mt-0.5">
                                  {[0, 1, 2].map((d) => (
                                    <motion.div
                                      key={d}
                                      animate={{ y: [0, -3, 0], opacity: [0.3, 1, 0.3] }}
                                      transition={{ duration: 0.6, repeat: Infinity, delay: d * 0.15 }}
                                      className="w-1 h-1 rounded-full bg-emerald-400/60"
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </GlassCard>

                {/* Live stats during autoFill */}
                {(phase === "autoFill" || phase === "preview") && (
                  <div className="space-y-4">
                    <GlassCard className="p-4 space-y-3">
                      <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                        Live Stats
                      </h3>
                      <div>
                        <p className="text-[10px] text-slate-500">AI Confidence</p>
                        <AnimatedProgressBar value={aiConfidence} color="emerald" />
                        <p className="text-[10px] text-emerald-400 font-bold mt-0.5">{Math.round(aiConfidence)}%</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500">Success Probability</p>
                        <AnimatedProgressBar value={successProbability} color="blue" />
                        <p className="text-[10px] text-blue-400 font-bold mt-0.5">{Math.round(successProbability)}%</p>
                      </div>
                      {phase === "autoFill" && (
                        <div>
                          <p className="text-[10px] text-slate-500">Est. Completion</p>
                          <p className="text-xs font-bold text-white">{estimatedTime || "—"}</p>
                        </div>
                      )}
                    </GlassCard>

                    {/* Risk Score */}
                    <GlassCard className="p-4">
                      <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-3">Risk Assessment</h3>
                      <RiskScore value={riskScore} size="sm" />
                    </GlassCard>

                    {/* DOM Scanner */}
                    <GlassCard className="p-4">
                      <DomScanner active={phase === "autoFill"} fieldsFound={fieldsDetected} totalEstimate={10} />
                    </GlassCard>
                  </div>
                )}
              </div>
            </aside>

            {/* ══════════════════════════════════════════════════════════════
                 MAIN CONTENT AREA
                 ══════════════════════════════════════════════════════════ */}
            <div className="flex-1 min-w-0 max-w-2xl space-y-6 pb-16">

              {/* ════════════════════════════════════════════════════════════
                   PHASE: FORM
                   ════════════════════════════════════════════════════════ */}
              {phase === "form" && (
                <>
                  {/* Magical AI Assistant Hero */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center py-8"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 200, damping: 15 }}
                    >
                      <MagicalAiAvatar size="lg" />
                    </motion.div>
                    <motion.h2
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3, duration: 0.4 }}
                      className="text-2xl font-extrabold text-white mt-5"
                    >
                      Apply with AI
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4, duration: 0.4 }}
                      className="text-sm text-slate-400 mt-2 max-w-lg mx-auto"
                    >
                      I'll automatically fill the application for <span className="text-emerald-400 font-semibold">{jobTitle}</span> at <span className="text-emerald-400 font-semibold">{jobCompany}</span>
                      {jobLocation && <> in <span className="text-emerald-400 font-semibold">{jobLocation}</span></>}
                    </motion.p>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.6 }}
                      className="flex items-center justify-center gap-1.5 mt-4 text-[10px] text-slate-500"
                    >
                      <Zap className="w-3 h-3 text-emerald-400" />
                      <span>AI-powered • Smart matching • Auto-fill</span>
                    </motion.div>
                  </motion.div>

                  {/* Job Summary Card */}
                  <GlassCard accent className="p-5">
                    <div className="flex items-start gap-4">
                      <motion.div
                        initial={{ scale: 0, rotate: -15 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 18 }}
                        className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-extrabold text-sm shadow-lg shrink-0"
                      >
                        {jobCompany.slice(0, 2).toUpperCase()}
                      </motion.div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base font-bold text-white">{jobTitle}</h3>
                        <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <Building className="w-3 h-3" />{jobCompany}
                          {jobLocation && <><span className="text-slate-600">•</span><MapPin className="w-3 h-3" />{jobLocation}</>}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {jobSalary && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              <DollarSign className="w-3 h-3" />{jobSalary}
                            </span>
                          )}
                          {storedJob?.type && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                              <Briefcase className="w-3 h-3" />{storedJob.type}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </GlassCard>

                  {/* Agent Engine Toggle */}
                  <GlassCard className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center shrink-0">
                        <Brain className="w-5 h-5 text-purple-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white">AI Agent Engine</p>
                        <p className="text-[10px] text-slate-500">{useAgentEngine ? "AI-driven reasoning (recommended)" : "Direct auto-fill"}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUseAgentEngine(!useAgentEngine)}
                        className={`shrink-0 w-11 h-6 rounded-full transition-colors relative ${useAgentEngine ? "bg-purple-600" : "bg-slate-700"}`}
                      >
                        <motion.div
                          animate={{ x: useAgentEngine ? 22 : 2 }}
                          transition={{ type: "spring", stiffness: 500, damping: 30 }}
                          className="w-5 h-5 rounded-full bg-white absolute top-0.5 shadow"
                        />
                      </button>
                    </div>
                  </GlassCard>

                  {/* Form Fields */}
                  <GlassCard accent className="overflow-hidden">
                    <div className="p-5 pb-3">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400" />
                        Application Fields
                        <span className="text-[10px] font-normal text-slate-500 ml-auto">
                          {filledCount}/{totalCount} filled
                        </span>
                      </h3>
                    </div>

                    {validationErrors.length > 0 && (
                      <div className="mx-5 mb-3 rounded-xl border border-rose-500/30 bg-rose-500/5 px-4 py-3 space-y-1">
                        {validationErrors.map((err, i) => (
                          <p key={i} className="text-xs text-rose-400 flex items-center gap-1.5">
                            <AlertCircle className="w-3 h-3 shrink-0" />{err}
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="divide-y divide-white/[0.04]">
                      {fields.length === 0 ? (
                        <div className="px-5 py-8 text-center text-xs text-slate-500">
                          {isScraping ? (
                            <span className="flex items-center justify-center gap-2">
                              <ThinkingDots size="sm" label="Scanning forms" />
                            </span>
                          ) : "No fields available"}
                        </div>
                      ) : (
                        fields.map((field) => {
                          const isExpanded = expandedField === field.key;
                          const isLongText = field.key === "coverLetter" || field.key === "skills";
                          return (
                            <div key={field.key} className="px-5 py-3 hover:bg-white/[0.02] transition-colors">
                              <button
                                type="button"
                                onClick={() => setExpandedField(isExpanded ? null : field.key)}
                                className="w-full flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <motion.span
                                    animate={field.value.trim() ? { scale: [1, 1.2, 1] } : {}}
                                    transition={{ duration: 0.3 }}
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      field.value.trim() ? "bg-emerald-400" : "bg-slate-600"
                                    }`}
                                  />
                                  <span className="text-xs font-medium text-slate-300 truncate">
                                    {field.label}
                                    {field.required && <span className="text-rose-400 ml-0.5">*</span>}
                                  </span>
                                  {field.fromProfile && (
                                    <span className="shrink-0 text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                      Profile
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {field.value.trim() ? (
                                    <span className="text-xs text-emerald-400 font-medium truncate max-w-[120px]">{field.value}</span>
                                  ) : (
                                    <span className="text-[10px] text-slate-600">—</span>
                                  )}
                                  <ChevronDown className={`w-3.5 h-3.5 text-slate-600 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                                </div>
                              </button>
                              <AnimatePresence>
                                {isExpanded && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="overflow-hidden mt-2"
                                  >
                                    {isLongText ? (
                                      <textarea
                                        value={field.value}
                                        onChange={(e) => handleFieldChange(field.key, e.target.value)}
                                        placeholder="Type here..."
                                        rows={3}
                                        className="w-full text-sm bg-slate-800/60 border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-white placeholder:text-slate-600 outline-none focus:border-emerald-500/50 focus:bg-slate-800/80 transition-all resize-none"
                                      />
                                    ) : (
                                      <input
                                        type="text"
                                        value={field.value}
                                        onChange={(e) => handleFieldChange(field.key, e.target.value)}
                                        placeholder="Type here..."
                                        className="w-full text-sm bg-slate-800/60 border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-white placeholder:text-slate-600 outline-none focus:border-emerald-500/50 focus:bg-slate-800/80 transition-all"
                                      />
                                    )}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </GlassCard>

                  {/* Document Upload with Animation */}
                  <GlassCard className="p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Upload className="w-4 h-4 text-emerald-400" />
                      Documents
                      {getDocumentCount(documents) > 0 && (
                        <span className="text-[10px] font-normal text-emerald-400 ml-auto">
                          {getDocumentCount(documents)} file(s)
                        </span>
                      )}
                    </h3>
                    <p className="text-[10px] text-slate-500">Upload resume, photo, certificates — they'll be attached to your application</p>
                    <DocumentUploadGrid documents={documents} onChange={setDocuments} />
                  </GlassCard>

                  {/* Form Status + Submit */}
                  <GlassCard className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${
                          formStatus === "Ready" ? "bg-emerald-400" :
                          formStatus === "Partial" ? "bg-amber-400" : "bg-slate-500"
                        }`} />
                        <span className="text-xs text-slate-400">Form Status: <span className="font-bold text-white">{formStatus}</span></span>
                      </div>
                      <span className="text-[10px] text-slate-500">{filledCount}/{totalCount} fields</span>
                    </div>

                    {formStatus === "Ready" && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                        className="flex items-center gap-2 text-[10px] text-emerald-400 bg-emerald-500/5 rounded-xl px-3 py-2 border border-emerald-500/20"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        All fields ready — AI will use your profile to enhance the application
                      </motion.div>
                    )}

                    <motion.button
                      type="button"
                      onClick={handleSubmit}
                      disabled={isSubmitting}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className="relative w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:via-emerald-400 hover:to-teal-400 text-white text-base font-bold transition-all duration-300 disabled:opacity-50 overflow-hidden group"
                    >
                      <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.12),transparent)] bg-[length:200%_100%] animate-shimmer opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      {isSubmitting ? (
                        <><motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }} className="relative z-10"><Bot className="w-5 h-5" /></motion.div> Submitting...</>
                      ) : (
                        <><Rocket className="w-5 h-5 relative z-10" /> Start AI Application</>
                      )}
                    </motion.button>

                    {jobUrl && (
                      <a href={jobUrl} target="_blank" rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 w-full text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Or apply directly on the website
                      </a>
                    )}
                  </GlassCard>
                </>
              )}

              {/* ════════════════════════════════════════════════════════════
                   PHASE: AUTO-FILL — Magical AI working interface
                   ════════════════════════════════════════════════════════ */}
              {phase === "autoFill" && (
                <div ref={autoFillRef} className="space-y-6">
                  {/* AI Working Hero */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-6"
                  >
                    <MagicalAiAvatar size="lg" isThinking />
                    <motion.h2
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 }}
                      className="text-xl font-extrabold text-white mt-5"
                    >
                      AI is Working
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.3 }}
                      className="text-sm text-slate-400 mt-1"
                    >
                      {currentAction}
                    </motion.p>

                    {/* Animated dots */}
                    <motion.div
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      className="flex items-center justify-center gap-1 mt-3"
                    >
                      {[0, 1, 2].map((i) => (
                        <motion.div
                          key={i}
                          animate={{ y: [0, -4, 0] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                          className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                        />
                      ))}
                    </motion.div>
                  </motion.div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <GlassCard className="p-4 text-center">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <Gauge className="w-4 h-4 text-emerald-400" />
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Confidence</span>
                      </div>
                      <span className="text-2xl font-extrabold text-emerald-400"><AnimatedCounter value={Math.round(aiConfidence)} suffix="%" /></span>
                      <AnimatedProgressBar value={aiConfidence} color="emerald" />
                    </GlassCard>
                    <GlassCard className="p-4 text-center">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <Target className="w-4 h-4 text-blue-400" />
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Success</span>
                      </div>
                      <span className="text-2xl font-extrabold text-blue-400"><AnimatedCounter value={Math.round(successProbability)} suffix="%" /></span>
                      <AnimatedProgressBar value={successProbability} color="blue" />
                    </GlassCard>
                    <GlassCard className="p-4 text-center">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <Hourglass className="w-4 h-4 text-amber-400" />
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Est. Time</span>
                      </div>
                      <motion.span
                        key={estimatedTime}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="text-lg font-extrabold text-amber-400"
                      >{estimatedTime || "—"}</motion.span>
                    </GlassCard>
                    <GlassCard className="p-4 text-center">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <Activity className="w-4 h-4 text-purple-400" />
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Fields</span>
                      </div>
                      <span className="text-2xl font-extrabold text-purple-400">{fieldsDetected}/{totalCount}</span>
                    </GlassCard>
                  </div>

                  {/* Progress Timeline (mobile/tablet) */}
                  <GlassCard className="p-5 lg:hidden">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-3">Progress</h3>
                    <div className="flex items-center gap-1">
                      {PROGRESS_STEPS.map((step, i) => (
                        <div key={step.key} className="flex-1 flex flex-col items-center gap-1.5">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                            i < activeStep ? "bg-emerald-500 border-emerald-500" :
                            i === activeStep ? "bg-emerald-500/20 border-emerald-500/60" :
                            "bg-slate-800/80 border-slate-700"
                          }`}>
                            {i < activeStep ? (
                              <Check className="w-3.5 h-3.5 text-white" />
                            ) : (
                              <step.icon className={`w-3.5 h-3.5 ${i === activeStep ? "text-emerald-400" : "text-slate-600"}`} />
                            )}
                          </div>
                          <span className={`text-[8px] font-semibold ${
                            i === activeStep ? "text-emerald-400" : "text-slate-600"
                          }`}>{step.label}</span>
                        </div>
                      ))}
                    </div>
                  </GlassCard>

                  {/* AI Reasoning / Streaming Text */}
                  <GlassCard accent className="p-5">
                    <div className="flex items-start gap-3">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0"
                      >
                        <Brain className="w-5 h-5 text-emerald-400" />
                      </motion.div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-bold text-white">AI Reasoning</h4>
                        <div ref={reasoningRef} className="mt-3 max-h-48 overflow-y-auto scrollbar-thin">
                          <StreamingReasoning texts={streamingTexts} speed={25} />
                        </div>
                      </div>
                    </div>
                  </GlassCard>

                  {/* Resume Upload Animation */}
                  {getDocumentCount(documents) > 0 && (
                    <GlassCard className="p-5">
                      <h3 className="text-xs font-bold text-white flex items-center gap-2 mb-3">
                        <UploadCloud className="w-4 h-4 text-emerald-400" />
                        Document Processing
                      </h3>
                      <ResumeUploadAnimation
                        progress={resumeUploadProgress}
                        fileName="resume.pdf"
                        status={resumeUploadStatus}
                      />
                    </GlassCard>
                  )}

                  {/* Current Action Card */}
                  <GlassCard className="p-5">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                        <Bot className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-bold text-white">Current Action</h4>
                        <motion.p
                          key={currentAction}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="text-sm text-slate-300 mt-1"
                        >
                          {currentAction || "Preparing..."}
                        </motion.p>
                        {/* Progress steps */}
                        <div className="mt-3 space-y-1.5">
                          {autoFillProgress.map((step, i) => (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: 0.1 }}
                              className="flex items-center gap-2 text-xs"
                            >
                              {i === autoFillProgress.length - 1 ? (
                                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 1, repeat: Infinity }}><PulseDot color="emerald" /></motion.div>
                              ) : (
                                <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                              )}
                              <span className={i < autoFillProgress.length - 1 ? "text-slate-500" : "text-slate-300"}>
                                {step}
                              </span>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </GlassCard>

                  {/* AI Processing */}
                  <GlassCard className="p-5">
                    <div className="flex items-center gap-3 mb-4">
                      <CircuitBoard className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-xs font-bold text-white">AI Processing</h3>
                    </div>
                    <div className="space-y-3">
                      {[
                        { icon: Cpu, label: "Analyzing page structure", active: activeStep >= 0 },
                        { icon: Radio, label: "Matching form fields", active: activeStep >= 2 },
                        { icon: Layers, label: "Validating inputs", active: activeStep >= 3 },
                        { icon: Terminal, label: "Preparing submission", active: activeStep >= 4 },
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            item.active ? "bg-emerald-500/10 text-emerald-400" : "bg-slate-800/60 text-slate-600"
                          }`}>
                            {item.active ? (
                              <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                                <item.icon className="w-4 h-4" />
                              </motion.div>
                            ) : (
                              <item.icon className="w-4 h-4" />
                            )}
                          </div>
                          <div className="flex-1">
                            <p className={`text-xs font-semibold ${item.active ? "text-white" : "text-slate-600"}`}>{item.label}</p>
                          </div>
                          {item.active && (
                            <motion.div
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ duration: 1, repeat: Infinity }}
                              className="w-2 h-2 rounded-full bg-emerald-400"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </GlassCard>

                  {/* Browser Preview */}
                  <GlassCard className="p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <Globe className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-xs font-bold text-white">Browser Preview</h3>
                    </div>
                    <BrowserPreview url={jobUrl} fields={fields} isActive />
                  </GlassCard>

                  {/* Live DOM Detection */}
                  <GlassCard className="p-5">
                    <DomScanner active fieldsFound={fieldsDetected} totalEstimate={10} />
                  </GlassCard>
                </div>
              )}

              {/* ════════════════════════════════════════════════════════════
                   PHASE: PREVIEW
                   ════════════════════════════════════════════════════════ */}
              {phase === "preview" && autoFillResult && (
                <div className="space-y-5">
                  {/* Blocker Banner */}
                  {blockerDetected && (
                    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-transparent backdrop-blur-xl p-5"
                    >
                      <div className="flex items-start gap-3">
                        <AlertCircle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <h3 className="text-sm font-extrabold text-amber-300">⚠️ {blockerDetected.type === "captcha" ? "CAPTCHA Detected" : blockerDetected.type === "login" ? "Login Required" : "Blocker Detected"}</h3>
                          <p className="text-xs text-amber-200/80 mt-1">{blockerDetected.message}</p>
                          <div className="flex gap-2 mt-4">
                            <button onClick={handleBlockerResume} disabled={isRetrying}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                            >{isRetrying ? <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}><RefreshCw className="w-3.5 h-3.5" /></motion.div> : <RefreshCw className="w-3.5 h-3.5" />}{isRetrying ? "Retrying..." : "Resume"}</button>
                            <button onClick={handleBlockerSkip}
                              className="px-4 py-2 rounded-xl border border-white/[0.08] text-slate-300 text-xs font-bold hover:bg-white/[0.04]">Skip</button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* AI Summary Message */}
                  {aiTypingMessage && (
                    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.04] to-transparent backdrop-blur-xl p-5"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                          <Bot className="w-4 h-4 text-emerald-400" />
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          <AiTypingIndicator text={aiTypingMessage} isComplete={blockerDetected ? false : true} />
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {/* Result Summary */}
                  <GlassCard accent className="p-6">
                    <div className="flex items-center gap-4">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                        autoFillResult.success && !blockerDetected
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-amber-500/15 text-amber-400"
                      }`}>
                        {autoFillResult.success && !blockerDetected ? (
                          <CheckCircle2 className="w-7 h-7" />
                        ) : (
                          <AlertCircle className="w-7 h-7" />
                        )}
                      </div>
                      <div className="flex-1">
                        <h3 className="text-lg font-extrabold text-white">
                          {autoFillResult.success && !blockerDetected ? "✅ Auto-Fill Complete!" : "⚠️ Partial Results"}
                        </h3>
                        <p className="text-sm text-slate-400 mt-1">{autoFillResult.message}</p>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
                      <StatCard icon={Check} label="Filled" value={`${autoFillResult.filledFields?.length || 0} fields`} color="emerald" />
                      <StatCard icon={AlertCircle} label="Missing" value={`${autoFillResult.missingFields?.length || 0} fields`} color={autoFillResult.missingFields?.length ? "amber" : "emerald"} />
                      <StatCard icon={Upload} label="Uploaded" value={`${autoFillResult.uploadedFiles?.filter(u => u.success).length || 0} files`} color="blue" />
                      <StatCard icon={Sparkles} label="AI Confidence" value={`${Math.round(aiConfidence)}%`} color="purple" />
                    </div>

                    {/* Risk Score */}
                    <div className="mt-4 pt-4 border-t border-white/[0.06]">
                      <RiskScore value={riskScore} />
                    </div>
                  </GlassCard>

                  {/* Browser Preview */}
                  <GlassCard className="p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <Globe className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-xs font-bold text-white">Browser Preview</h3>
                    </div>
                    <BrowserPreview url={autoFillResult.filledUrl || jobUrl} fields={fields} isActive={false} />
                  </GlassCard>

                  {/* Screenshot */}
                  {autoFillResult.screenshotPath && (
                    <GlassCard className="p-5">
                      <div className="flex items-center gap-2 mb-3">
                        <Camera className="w-4 h-4 text-emerald-400" />
                        <h3 className="text-xs font-bold text-white">Screenshot</h3>
                      </div>
                      <ScreenshotViewer path={autoFillResult.screenshotPath} />
                    </GlassCard>
                  )}

                  {/* Detected Fields */}
                  {autoFillResult.filledFields && autoFillResult.filledFields.length > 0 && (
                    <GlassCard className="overflow-hidden">
                      <div className="p-5 pb-3">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-400" />
                          Detected Fields ({autoFillResult.filledFields.length})
                        </h3>
                      </div>
                      <div className="divide-y divide-white/[0.04]">
                        {autoFillResult.filledFields.map((field, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.03 }}
                            className="px-5 py-3 flex items-center gap-3"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span className="text-xs text-slate-300 flex-1 min-w-0 truncate">{field.label}</span>
                            <span className="text-xs text-slate-500 font-mono max-w-[160px] truncate">{field.value}</span>
                            <span className={`shrink-0 text-[8px] font-bold px-1.5 py-0.5 rounded-full ${
                              field.method === "profile"
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                : field.method === "ai"
                                ? "bg-purple-500/10 text-purple-400 border border-purple-500/30"
                                : "bg-slate-500/10 text-slate-400 border border-slate-500/30"
                            }`}>
                              {field.method === "profile" ? "Profile" : field.method === "ai" ? "AI" : "Manual"}
                            </span>
                          </motion.div>
                        ))}
                      </div>
                    </GlassCard>
                  )}

                  {/* Missing Fields */}
                  {autoFillResult.missingFields && autoFillResult.missingFields.length > 0 && (
                    <GlassCard className="overflow-hidden">
                      <div className="p-5 pb-3">
                        <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          Missing Fields ({autoFillResult.missingFields.length})
                        </h3>
                      </div>
                      <div className="divide-y divide-white/[0.04]">
                        {autoFillResult.missingFields.map((field, i) => (
                          <div key={i} className="px-5 py-3 flex items-center justify-between">
                            <span className="text-xs text-slate-400">{field.label}</span>
                            <span className="text-[10px] text-amber-500">{field.reason}</span>
                          </div>
                        ))}
                      </div>
                    </GlassCard>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3">
                    <button onClick={handleDownloadJson}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] hover:bg-white/[0.04] text-slate-300 text-sm font-bold py-3.5 transition-all active:scale-95"
                    ><Download className="w-4 h-4" />Download JSON</button>
                    <button onClick={() => { if (!showApproval) setShowApproval(true); }}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-sm font-bold py-3.5 transition-all active:scale-95 shadow-lg shadow-emerald-600/20"
                    ><CheckCircle2 className="w-4 h-4" />Approve & Submit</button>
                  </div>

                  {submitError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
                      <p className="text-xs text-rose-400 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" />{submitError}</p>
                    </div>
                  )}
                </div>
              )}

              {/* ════════════════════════════════════════════════════════════
                   PHASE: DONE — Completion screen
                   ════════════════════════════════════════════════════════ */}
              {phase === "done" && (
                <div className="space-y-6">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-8"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 200, damping: 15 }}
                    >
                      <MagicalAiAvatar size="lg" />
                    </motion.div>
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                      className="mt-5"
                    >
                      <motion.div
                        animate={{ scale: [1, 1.1, 1], rotate: [0, -3, 3, 0] }}
                        transition={{ duration: 0.5, delay: 0.5 }}
                        className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto mb-4"
                      >
                        <PartyPopper className="w-8 h-8 text-emerald-400" />
                      </motion.div>
                      <h2 className="text-2xl font-extrabold text-white">
                        {submitResult?.success ? "🎉 Application Submitted!" : "✅ Application Saved!"}
                      </h2>
                      {referenceNumber && (
                        <p className="text-sm text-slate-400 mt-1">
                          Reference: <span className="font-mono text-emerald-400 font-bold">{referenceNumber}</span>
                        </p>
                      )}
                      {submitResult?.confirmationText && (
                        <p className="text-xs text-slate-500 mt-3 max-w-md mx-auto line-clamp-2">{submitResult.confirmationText}</p>
                      )}
                    </motion.div>

                    {/* AI message */}
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.6 }}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-400"
                    >
                      <Sparkles className="w-3 h-3" />
                      AI successfully completed your application
                    </motion.div>
                  </motion.div>

                  {/* Success Stats */}
                  <GlassCard accent className="p-5">
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                      >
                        <p className="text-2xl font-extrabold text-emerald-400"><AnimatedCounter value={filledCount} /></p>
                        <p className="text-[10px] text-slate-500">Fields Filled</p>
                      </motion.div>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                      >
                        <p className="text-2xl font-extrabold text-blue-400"><AnimatedCounter value={getDocumentCount(documents)} /></p>
                        <p className="text-[10px] text-slate-500">Files Uploaded</p>
                      </motion.div>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                      >
                        <p className="text-2xl font-extrabold text-amber-400"><AnimatedCounter value={Math.round(aiConfidence)} suffix="%" /></p>
                        <p className="text-[10px] text-slate-500">AI Confidence</p>
                      </motion.div>
                    </div>
                  </GlassCard>

                  {/* Confirmation Screenshot */}
                  {submitResult?.screenshot && (
                    <GlassCard className="p-5">
                      <h3 className="text-xs font-bold text-white flex items-center gap-2 mb-3">
                        <Camera className="w-4 h-4 text-emerald-400" />
                        Confirmation Screenshot
                      </h3>
                      <ScreenshotViewer path={submitResult.screenshot} />
                    </GlassCard>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3">
                    <button onClick={handleDownloadJson}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] hover:bg-white/[0.04] text-slate-300 text-sm font-bold py-3.5 transition-all active:scale-95"
                    ><Download className="w-4 h-4" />Download JSON</button>
                    <Link href="/applications"
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-sm font-bold py-3.5 transition-all active:scale-95 shadow-lg shadow-emerald-600/20"
                    ><ExternalLink className="w-4 h-4" />My Applications</Link>
                  </div>
                  <div className="text-center">
                    <Link href="/jobs"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                    ><Briefcase className="w-4 h-4" />Browse more jobs</Link>
                  </div>

                  {/* Trophy */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 1, type: "spring" }}
                    className="text-center"
                  >
                    <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20">
                      <Trophy className="w-6 h-6 text-amber-400" />
                      <div>
                        <p className="text-sm font-bold text-amber-300">Application Complete</p>
                        <p className="text-[10px] text-amber-400/60">Your AI-powered job application was a success</p>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}

            </div>

            {/* ══════════════════════════════════════════════════════════════
                 RIGHT SIDEBAR
                 ══════════════════════════════════════════════════════════ */}
            <aside className="hidden xl:block w-72 shrink-0">
              <div className="sticky top-24 space-y-4">
                {/* Job Info */}
                <GlassCard className="p-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-3">Job Info</h3>
                  <div className="space-y-3">
                    {[
                      { icon: Building, label: "Company", value: jobCompany },
                      { icon: Briefcase, label: "Position", value: jobTitle },
                      { icon: MapPin, label: "Location", value: jobLocation || "Pakistan" },
                      { icon: DollarSign, label: "Salary", value: jobSalary || "Not disclosed" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2.5">
                        <item.icon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[9px] text-slate-600">{item.label}</p>
                          <p className="text-xs font-semibold text-slate-200 truncate">{item.value}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </GlassCard>

                {/* AI Stats */}
                {(phase === "autoFill" || phase === "preview") && (
                  <>
                    <GlassCard className="p-5">
                      <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-4 text-center">AI Confidence</h3>
                      <div className="flex justify-center">
                        <PremiumConfidenceGauge value={aiConfidence} label="Confidence" />
                      </div>
                    </GlassCard>

                    <GlassCard className="p-5">
                      <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-3">Success Probability</h3>
                      <AnimatedProgressBar value={successProbability} color="blue" />
                      <p className="text-xs text-blue-400 font-bold mt-1.5"><AnimatedCounter value={Math.round(successProbability)} suffix="%" /></p>
                      <p className="text-[9px] text-slate-500 mt-1">Based on field match rate & profile alignment</p>
                    </GlassCard>

                    {/* Risk Assessment */}
                    <GlassCard className="p-5">
                      <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-3">Risk Assessment</h3>
                      <RiskScore value={riskScore} size="md" />
                    </GlassCard>

                    {getDocumentCount(documents) > 0 && (
                      <GlassCard className="p-5">
                        <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-3">Uploaded Files</h3>
                        <div className="space-y-1.5">
                          {getDocumentSummary(documents).map((s, i) => (
                            <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
                              <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                              <span className="truncate">{s}</span>
                            </div>
                          ))}
                        </div>
                      </GlassCard>
                    )}
                  </>
                )}

                {/* Form Status */}
                {phase === "form" && (
                  <GlassCard className="p-5">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 mb-3">Form Status</h3>
                    <div className="space-y-3">
                      <AnimatedProgressBar value={(filledCount / Math.max(1, totalCount)) * 100} color="emerald" />
                      <p className="text-xs text-slate-300">{filledCount} of {totalCount} fields completed</p>
                      {formStatus === "Ready" && <p className="text-[10px] text-emerald-400 flex items-center gap-1"><Check className="w-3 h-3" />All fields ready</p>}
                      {formStatus === "Partial" && <p className="text-[10px] text-amber-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" />Some fields missing</p>}
                      {formStatus === "Empty" && <p className="text-[10px] text-slate-500">No fields filled yet</p>}
                    </div>
                  </GlassCard>
                )}
              </div>
            </aside>
          </div>
        </div>
      </main>

      {/* ═══════════════════════════════════════════════════════════════════
           APPROVAL SCREEN
           ═══════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showApproval && autoFillResult && !blockerDetected && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={handleCancel} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="fixed top-0 right-0 z-50 h-dvh w-full sm:w-[460px] bg-[#0B1220] border-l border-white/[0.06] shadow-2xl flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-white/[0.06]">
                <div>
                  <h2 className="text-lg font-extrabold text-white">Review & Approve</h2>
                  <p className="text-xs text-slate-400 mt-1">{autoFillResult.pageTitle || jobTitle}</p>
                </div>
                <button onClick={handleCancel} disabled={isSubmittingApproval}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.04] transition-colors disabled:opacity-30">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
                {/* Filled Fields */}
                <div>
                  <h3 className="text-xs font-bold text-white flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Filled Fields ({(autoFillResult.allFields || []).filter(f => f.value.trim()).length}/{(autoFillResult.allFields || []).length})
                  </h3>
                  <div className="space-y-1.5">
                    {(autoFillResult.allFields || []).filter(f => f.value.trim()).map((f, i) => (
                      <div key={i} className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                        <span className="text-xs text-slate-300 font-medium truncate mr-2">{f.label}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs text-emerald-400 font-mono max-w-[140px] truncate">{f.value}</span>
                          <Check className="w-3 h-3 text-emerald-500" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Missing Fields */}
                {(autoFillResult.allFields || []).filter(f => !f.value.trim()).length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-amber-300 flex items-center gap-2 mb-3">
                      <AlertCircle className="w-4 h-4" />
                      Missing ({(autoFillResult.allFields || []).filter(f => !f.value.trim()).length})
                    </h3>
                    <div className="space-y-1.5">
                      {(autoFillResult.allFields || []).filter(f => !f.value.trim()).map((f, i) => (
                        <div key={i} className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                          <span className="text-xs text-slate-400">{f.label}</span>
                          <span className="text-[10px] font-semibold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">Missing</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Screenshot */}
                {autoFillResult.screenshotPath && (
                  <div>
                    <h3 className="text-xs font-bold text-white flex items-center gap-2 mb-3">
                      <Camera className="w-4 h-4 text-emerald-400" />
                      Screenshot
                    </h3>
                    <ScreenshotViewer path={autoFillResult.screenshotPath} />
                  </div>
                )}

                {/* Summary */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 space-y-1.5">
                  {[
                    `📝 ${autoFillResult.filledFields?.length || 0} fields filled`,
                    `❌ ${autoFillResult.missingFields?.length || 0} fields missing`,
                    autoFillResult.uploadedFiles ? `📎 ${autoFillResult.uploadedFiles.filter(u => u.success).length} file(s) uploaded` : "",
                    getDocumentCount(documents) > 0 ? `📁 ${getDocumentCount(documents)} document(s) attached` : "",
                    "⏸️ Stopped before Submit — waiting for your approval",
                  ].filter(Boolean).map((line, i) => (
                    <p key={i} className="text-xs text-slate-300">{line}</p>
                  ))}
                </div>
              </div>

              {/* Buttons */}
              <div className="px-6 py-4 border-t border-white/[0.06] flex gap-3">
                <button onClick={handleCancel} disabled={isSubmittingApproval}
                  className="flex-1 rounded-xl border border-white/[0.08] text-slate-300 text-sm font-bold py-3.5 hover:bg-white/[0.04] transition-all active:scale-95 disabled:opacity-30"
                >Cancel</button>
                <button onClick={handleApprove} disabled={isSubmittingApproval}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-sm font-bold py-3.5 transition-all active:scale-95 disabled:opacity-50 shadow-lg shadow-emerald-600/25"
                >
                  {isSubmittingApproval ? (
                    <><motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}><Loader2 className="w-4 h-4" /></motion.div>Processing...</>
                  ) : (
                    <><Rocket className="w-4 h-4" />Submit Application 🚀</>
                  )}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Bottom padding */}
      <div className="h-8" />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCREENSHOT VIEWER
// ═══════════════════════════════════════════════════════════════════════════════

function ScreenshotViewer({ path }: { path: string }) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  return (
    <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-white/[0.06]">
      {!loaded && !errored && <Skeleton shape="rect" width="100%" height={200} />}
      {errored ? (
        <div className="flex flex-col items-center justify-center h-40 text-slate-500 gap-2">
          <ImageIcon className="w-8 h-8 text-slate-600" /><span className="text-xs">Screenshot unavailable</span>
        </div>
      ) : (
        <img
          src={`/api/screenshots?path=${encodeURIComponent(path)}`}
          alt="Form screenshot"
          className={`w-full object-contain max-h-96 bg-slate-900 ${loaded ? "block" : "hidden"}`}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DOCUMENT UPLOAD GRID
// ═══════════════════════════════════════════════════════════════════════════════

const DOC_TYPES = [
  { key: "resume" as const, label: "Resume/CV", icon: FileText, accept: ".pdf,.doc,.docx", color: "emerald" },
  { key: "photo" as const, label: "Photo", icon: Camera, accept: "image/*", color: "blue" },
  { key: "coverLetter" as const, label: "Cover Letter", icon: FileText, accept: ".pdf,.doc,.docx", color: "purple" },
  { key: "transcript" as const, label: "Transcript", icon: FileText, accept: ".pdf,.jpg,.jpeg,.png", color: "amber" },
  { key: "certificates" as const, label: "Certificates", icon: FileText, accept: ".pdf,.doc,.docx,.png,.jpg", multiple: true, color: "teal" },
];

function DocumentUploadGrid({ documents, onChange }: {
  documents: UploadedDocuments; onChange: (docs: UploadedDocuments) => void;
}) {
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileChange = (key: keyof UploadedDocuments, multiple: boolean, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFileError(null);
    const MAX_SIZE = 10 * 1024 * 1024;
    const validFiles = Array.from(files).filter((f) => {
      if (f.size > MAX_SIZE) { setFileError(`\"${f.name}\" exceeds 10MB limit`); return false; }
      return true;
    });
    if (validFiles.length === 0) return;
    if (multiple) {
      const existing = documents.certificates || [];
      onChange({ ...documents, certificates: [...existing, ...validFiles] });
    } else {
      onChange({ ...documents, [key]: validFiles[0] });
    }
  };

  const removeFile = (key: keyof UploadedDocuments, index?: number) => {
    if (key === "certificates" && index !== undefined) {
      const updated = [...(documents.certificates || [])]; updated.splice(index, 1);
      onChange({ ...documents, certificates: updated });
    } else {
      const updated = { ...documents }; delete updated[key]; onChange(updated);
    }
  };

  const hasFile = (key: keyof UploadedDocuments): boolean => {
    if (key === "certificates") return (documents.certificates?.length || 0) > 0;
    return !!documents[key];
  };

  return (
    <>
      {fileError && (
        <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
          <AlertCircle className="w-3 h-3 shrink-0" />{fileError}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {DOC_TYPES.map((dt) => (
        <div key={dt.key}>
          <input
            type="file" accept={dt.accept} multiple={dt.multiple || false}
            className="hidden"
            id={`doc-${dt.key}`}
            onChange={(e) => handleFileChange(dt.key, dt.multiple || false, e)}
          />
          <label
            htmlFor={`doc-${dt.key}`}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
              hasFile(dt.key)
                ? "border-emerald-500/40 bg-emerald-500/5"
                : "border-white/[0.08] hover:border-white/[0.15] bg-white/[0.02]"
            }`}
          >
            <dt.icon className={`w-5 h-5 ${hasFile(dt.key) ? "text-emerald-400" : "text-slate-500"}`} />
            <span className="text-[9px] font-semibold text-slate-400 text-center leading-tight">{dt.label}</span>
            {hasFile(dt.key) && (
              <div className="flex items-center gap-1">
                <Check className="w-2.5 h-2.5 text-emerald-400" />
                <span className="text-[8px] text-emerald-400">Added</span>
              </div>
            )}
          </label>
          {hasFile(dt.key) && (
            <button onClick={() => removeFile(dt.key)}
              className="w-full text-[8px] text-rose-400 hover:text-rose-300 mt-0.5 transition-colors"
            >Remove</button>
          )}
        </div>
      ))}
    </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEFAULT EXPORT
// ═══════════════════════════════════════════════════════════════════════════════

export default function ApplyPage() {
  return (
    <Suspense fallback={
      <div className="min-h-dvh bg-[#0B1220] flex flex-col items-center justify-center gap-6 px-4">
        <BrainLoading label="Preparing AI application" />
      </div>
    }>
      <ApplyPageContent />
    </Suspense>
  );
}