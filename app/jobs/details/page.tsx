"use client";

import { Suspense, useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence, useScroll, useTransform, useInView } from "framer-motion";
import {
  ArrowLeft, Building, MapPin, DollarSign, Clock, Star, Sparkles,
  Heart, Share2, ExternalLink, Briefcase, GraduationCap,
  CheckCircle2, Award, Target,
  Users, Globe, Camera, ImageIcon,
  ChevronRight, ShieldCheck, Zap, Clock4, Calendar,
  TrendingUp, User, FileText, Check, X,
  Layers, Bot, Wallet, Gift, Coffee, ChevronLeft,
  Maximize2,
} from "lucide-react";
import { BrainLoading } from "@/components/ui";
import type { ScrapedJob } from "@/lib/jobScraper";
import { getSavedJobs, saveJob as saveJobToLS, removeJob } from "@/lib/auth";

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS & HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

const GRADIENTS = [
  "from-blue-500 to-cyan-500", "from-purple-500 to-pink-500",
  "from-emerald-500 to-teal-500", "from-orange-500 to-amber-500",
  "from-rose-500 to-red-500", "from-indigo-500 to-violet-500",
  "from-teal-500 to-green-500", "from-pink-500 to-purple-500",
  "from-amber-500 to-yellow-500", "from-cyan-500 to-blue-500",
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function getCompanyGradient(company: string): string { return GRADIENTS[hashString(company) % GRADIENTS.length]; }

function getInitials(company: string): string {
  return company.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
}

function getCompanyRating(company: string): number { return ((hashString(company) % 15) + 35) / 10; }

function getAiMatchScore(title: string, company: string): number { return 60 + (hashString(title + company) % 38); }

function getPostedTime(postedAt?: string): string {
  if (!postedAt) return "Recently";
  const date = new Date(postedAt);
  if (isNaN(date.getTime())) return postedAt;
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function formatSalary(salary?: string): string { return salary || "Not disclosed"; }

function isVerified(company: string): boolean { return hashString(company) % 3 !== 0; }

const MOCK_COMPANY_DATA = {
  default: {
    about: "Leading organization dedicated to innovation and excellence. Our team works on cutting-edge projects that impact millions of users across Pakistan and beyond.",
    industry: "Technology", employees: "500-1,000", founded: "2018",
    website: "https://company.example.com", headquarters: "Karachi, Pakistan", followers: "12.5K",
  },
};

const SAMPLE_RELATED_JOBS = [
  { title: "Senior Software Engineer", company: "Systems Ltd", location: "Lahore", salary: "Rs. 250,000", type: "Full-time" },
  { title: "Frontend Developer", company: "TechVibe", location: "Karachi", salary: "Rs. 180,000", type: "Remote" },
  { title: "Full Stack Developer", company: "DevCraft", location: "Islamabad", salary: "Rs. 200,000", type: "Full-time" },
  { title: "React Native Developer", company: "Appify", location: "Remote", salary: "Rs. 220,000", type: "Contract" },
  { title: "DevOps Engineer", company: "CloudPeak", location: "Lahore", salary: "Rs. 300,000", type: "Full-time" },
  { title: "Data Analyst", company: "DataWise", location: "Karachi", salary: "Rs. 150,000", type: "Full-time" },
];

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ═══════════════════════════════════════════════════════════════════════════════

function AnimatedCounter({ value, suffix = "", prefix = "" }: { value: number; suffix?: string; prefix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const duration = 1500;
    const step = Math.max(1, Math.floor(value / 45));
    const timer = setInterval(() => {
      start += step;
      if (start >= value) { setCount(value); clearInterval(timer); } else setCount(start);
    }, duration / 45);
    return () => clearInterval(timer);
  }, [inView, value]);
  return <span ref={ref} className="tabular-nums">{prefix}{count.toLocaleString()}{suffix}</span>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CIRCULAR PROGRESS
// ═══════════════════════════════════════════════════════════════════════════════

function CircularProgress({ value, size = 80, strokeWidth = 6, label, sublabel }: { value: number; size?: number; strokeWidth?: number; label: string; sublabel?: string }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const [progress, setProgress] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => { if (inView) { const t = setTimeout(() => setProgress(value), 200); return () => clearTimeout(t); } }, [inView, value]);
  const color = value >= 90 ? "#10B981" : value >= 75 ? "#3B82F6" : value >= 60 ? "#F59E0B" : "#EF4444";
  const bgColor = value >= 90 ? "rgba(16,185,129,0.15)" : value >= 75 ? "rgba(59,130,246,0.15)" : value >= 60 ? "rgba(245,158,11,0.15)" : "rgba(239,68,68,0.15)";
  return (
    <div ref={ref} className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={bgColor} strokeWidth={strokeWidth} />
          <motion.circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth}
            strokeLinecap="round" strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference - (progress / 100) * circumference }}
            transition={{ duration: 1.5, ease: "easeOut" }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.span initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6, duration: 0.4 }} className="text-lg font-extrabold" style={{ color }}>{Math.round(progress)}%</motion.span>
        </div>
      </div>
      <span className="text-xs font-bold text-white">{label}</span>
      {sublabel && <span className="text-[9px] text-slate-500">{sublabel}</span>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCROLL REVEAL WRAPPER
// ═══════════════════════════════════════════════════════════════════════════════

function ScrollReveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ delay, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION HEADER
// ═══════════════════════════════════════════════════════════════════════════════

function SectionHeader({ icon: Icon, title, subtitle }: { icon: React.ElementType; title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5 text-emerald-400" />
      </div>
      <div>
        <h2 className="text-base font-bold text-white">{title}</h2>
        {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STICKY SIDEBAR
// ═══════════════════════════════════════════════════════════════════════════════

function JobDetailsSidebar({ job, isSaved, aiMatch, onSave, onApply, onShare }: {
  job: ScrapedJob | null; isSaved: boolean; aiMatch: number; onSave: () => void; onApply: () => void; onShare: () => void;
}) {
  const [isSaveAnimating, setIsSaveAnimating] = useState(false);
  const [aiInsightIndex, setAiInsightIndex] = useState(0);
  const aiInsights = [
    { text: "Your profile matches 7 of 10 required skills", match: true },
    { text: "Resume keywords align well with this role", match: true },
    { text: "Consider highlighting your React experience", match: false },
    { text: "Your experience level is a strong fit", match: true },
  ];

  useEffect(() => {
    if (!job) return;
    const interval = setInterval(() => setAiInsightIndex((prev) => (prev + 1) % aiInsights.length), 3000);
    return () => clearInterval(interval);
  }, [job]);

  const handleSaveClick = () => { setIsSaveAnimating(true); onSave(); setTimeout(() => setIsSaveAnimating(false), 500); };
  if (!job) return null;

  return (
    <div className="sticky top-24 space-y-4">
      {/* Apply Card */}
      <motion.div initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.2, duration: 0.4 }}
        className="rounded-2xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-xl overflow-hidden shadow-lg hover:shadow-emerald-500/5 transition-shadow duration-300">
        <div className="h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
        <div className="p-5 space-y-4">
          {/* AI Match Badge */}
          <div className="text-center">
            <motion.div animate={{ scale: [1, 1.02, 1] }} transition={{ duration: 2, repeat: Infinity }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
              <Sparkles className="w-3 h-3" /> AI Match Score: {aiMatch}%
            </motion.div>
          </div>

          {/* Apply Button */}
          <motion.button type="button" onClick={onApply} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
            className="relative w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:via-emerald-400 hover:to-teal-400 text-white text-sm font-bold transition-all duration-300 overflow-hidden group shadow-lg shadow-emerald-600/20">
            <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.15),transparent)] bg-[length:200%_100%] animate-shimmer opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <Bot className="w-5 h-5 relative z-10" /> <span className="relative z-10">Apply with AI</span>
          </motion.button>

          {job.url && (
            <a href={job.url} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.04] text-xs font-semibold transition-all duration-200">
              <ExternalLink className="w-3.5 h-3.5" /> Apply on website
            </a>
          )}

          <div className="h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <motion.button type="button" onClick={handleSaveClick} whileTap={{ scale: 0.9 }}
              className={`flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl border transition-all duration-300 ${
                isSaved ? "bg-rose-500/10 border-rose-500/30 text-rose-400" : "bg-white/[0.03] border-white/[0.06] text-slate-400 hover:text-white hover:bg-white/[0.06] hover:border-white/[0.12]"
              }`}>
              <motion.div animate={isSaveAnimating ? { scale: [1, 1.4, 1], rotate: [0, -10, 10, 0] } : {}} transition={{ duration: 0.5 }}>
                <Heart className={`w-5 h-5 transition-all duration-300 ${isSaved ? "fill-rose-400" : ""}`} />
              </motion.div>
              <span className="text-[9px] font-bold">{isSaved ? "Saved" : "Save"}</span>
            </motion.button>
            <motion.button type="button" onClick={onShare} whileTap={{ scale: 0.9 }}
              className="flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl border border-white/[0.06] bg-white/[0.03] text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/30 transition-all duration-300">
              <Share2 className="w-5 h-5" /> <span className="text-[9px] font-bold">Share</span>
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Quick Info */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.4 }}
        className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-5 space-y-3.5">
        <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Quick Info</h3>
        {[
          { icon: Briefcase, label: "Job Type", value: job.type || "Full-time" },
          { icon: Clock4, label: "Posted", value: getPostedTime(job.postedAt) },
          { icon: Users, label: "Applicants", value: `${42 + hashString(job.title) % 58}` },
          { icon: Globe, label: "Source", value: job.source || "Direct" },
        ].map((item, i) => (
          <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 * i }} className="flex items-center gap-3 group">
            <div className="w-7 h-7 rounded-lg bg-white/[0.04] flex items-center justify-center shrink-0 group-hover:bg-emerald-500/10 group-hover:text-emerald-400 transition-all duration-200">
              <item.icon className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition-colors" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-slate-500">{item.label}</p>
              <p className="text-xs font-semibold text-slate-200 truncate">{item.value}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* AI Insights Card */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.4 }}
        className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.04] to-transparent backdrop-blur-xl p-5 space-y-3 overflow-hidden relative">
        <div className="absolute -top-10 -right-10 w-20 h-20 bg-emerald-500/10 rounded-full blur-2xl" />
        <div className="flex items-center gap-2 relative z-10">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-400">AI Insights</h3>
        </div>
        <div className="relative z-10 h-[72px]">
          <AnimatePresence mode="wait">
            <motion.div key={aiInsightIndex} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}
              className="flex items-start gap-2 text-[11px] text-slate-400">
              {aiInsights[aiInsightIndex].match ? (
                <Check className="w-3 h-3 text-emerald-500 mt-0.5 shrink-0" />
              ) : (
                <Zap className="w-3 h-3 text-amber-400 mt-0.5 shrink-0" />
              )}
              <span>{aiInsights[aiInsightIndex].text}</span>
            </motion.div>
          </AnimatePresence>
        </div>
        {/* Dot indicators */}
        <div className="flex items-center gap-1.5 relative z-10">
          {aiInsights.map((_, i) => (
            <button key={i} onClick={() => setAiInsightIndex(i)}
              className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${i === aiInsightIndex ? "bg-emerald-400 w-3" : "bg-white/[0.08] hover:bg-white/[0.15]"}`} />
          ))}
        </div>
      </motion.div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// RELATED JOB CARD
// ═══════════════════════════════════════════════════════════════════════════════

function RelatedJobCard({ job: j, index }: { job: { title: string; company: string; location: string; salary: string; type: string }; index: number }) {
  const router = useRouter();
  const gradient = getCompanyGradient(j.company);
  const verified = isVerified(j.company);
  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3, scale: 1.02 }}
      onClick={() => router.push(`/jobs/details?title=${encodeURIComponent(j.title)}&company=${encodeURIComponent(j.company)}&location=${encodeURIComponent(j.location)}&salary=${encodeURIComponent(j.salary)}&type=${encodeURIComponent(j.type)}`)}
      className="group relative rounded-xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-sm p-4 hover:border-emerald-500/30 hover:bg-emerald-500/[0.03] transition-all duration-300 cursor-pointer overflow-hidden shrink-0 w-[280px] sm:w-[300px]">
      <motion.div initial={{ opacity: 0 }} whileHover={{ opacity: 1 }} transition={{ duration: 0.3 }} className="absolute -inset-10 bg-emerald-500/5 blur-[40px] rounded-full pointer-events-none" />
      <motion.div initial={{ opacity: 0 }} whileHover={{ opacity: 1 }} transition={{ duration: 0.3 }} className="absolute inset-0 rounded-xl p-[1px] pointer-events-none"
        style={{ background: `linear-gradient(135deg, rgba(16,185,129,0.3), rgba(99,102,241,0.15), transparent)`, WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", WebkitMaskComposite: "xor", maskComposite: "exclude" }} />
      <div className="relative z-10 flex items-start gap-3">
        <div className={`relative w-10 h-10 shrink-0 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-bold text-xs shadow-lg`}>
          {getInitials(j.company)}
          {verified && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -top-1 -right-1"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400 drop-shadow-lg" /></motion.span>}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-white truncate group-hover:text-emerald-300 transition-colors">{j.title}</h4>
          <p className="text-xs text-slate-400 mt-0.5">{j.company}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[10px] text-slate-500 flex items-center gap-1"><MapPin className="w-3 h-3" />{j.location}</span>
            <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-0.5"><DollarSign className="w-2.5 h-2.5" />{j.salary}</span>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-emerald-400 transition-colors shrink-0 mt-2" />
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// RELATED JOBS CAROUSEL
// ═══════════════════════════════════════════════════════════════════════════════

function RelatedJobsCarousel({ jobs }: { jobs: typeof SAMPLE_RELATED_JOBS }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 5);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 5);
  };

  const scroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = scrollRef.current.clientWidth * 0.6;
    scrollRef.current.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  };

  return (
    <div className="relative">
      <div ref={scrollRef} onScroll={checkScroll} className="flex gap-3 overflow-x-auto scrollbar-none pb-2 snap-x snap-mandatory -mx-1 px-1">
        {jobs.map((j, i) => (
          <div key={i} className="snap-start"><RelatedJobCard job={j} index={i} /></div>
        ))}
      </div>
      {/* Scroll controls */}
      <AnimatePresence>
        {canScrollLeft && (
          <motion.button initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}
            onClick={() => scroll("left")}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3 w-9 h-9 rounded-full bg-surface/90 backdrop-blur-xl border border-white/[0.08] flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.08] transition-all shadow-lg z-10">
            <ChevronLeft className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {canScrollRight && (
          <motion.button initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}
            onClick={() => scroll("right")}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-3 w-9 h-9 rounded-full bg-surface/90 backdrop-blur-xl border border-white/[0.08] flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.08] transition-all shadow-lg z-10">
            <ChevronRight className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPANY GALLERY WITH LIGHTBOX
// ═══════════════════════════════════════════════════════════════════════════════

function CompanyGallery({ images, showAll, onToggle }: { images: string[]; showAll: boolean; onToggle: () => void }) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (lightboxIndex === null) return;
    if (e.key === "Escape") setLightboxIndex(null);
    if (e.key === "ArrowRight") setLightboxIndex((prev) => prev !== null ? Math.min(prev + 1, images.length - 1) : null);
    if (e.key === "ArrowLeft") setLightboxIndex((prev) => prev !== null ? Math.max(prev - 1, 0) : null);
  }, [lightboxIndex, images.length]);

  useEffect(() => { window.addEventListener("keydown", handleKeyDown); return () => window.removeEventListener("keydown", handleKeyDown); }, [handleKeyDown]);

  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
      <SectionHeader icon={Camera} title="Company Gallery" subtitle="Life at the company" />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {(showAll ? images : images.slice(0, 3)).map((src, i) => (
          <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}
            onClick={() => setLightboxIndex(i)}
            className="relative group rounded-xl overflow-hidden aspect-[4/3] cursor-pointer">
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10" />
            <img src={src} alt={`Company ${i + 1}`} className="w-full h-full object-cover transition-all duration-500 group-hover:scale-110" loading="lazy" />
            <div className="absolute bottom-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
              <Maximize2 className="w-4 h-4 text-white/80 drop-shadow-lg" />
            </div>
          </motion.div>
        ))}
      </div>
      {!showAll && (
        <motion.button type="button" onClick={onToggle} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
          className="w-full mt-3 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm font-semibold text-slate-400 hover:text-white hover:bg-white/[0.06] transition-all duration-200">
          <Camera className="w-4 h-4" /> View all {images.length} photos
        </motion.button>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="relative max-w-4xl w-full max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
              <img src={images[lightboxIndex]} alt="Gallery" className="w-full h-full object-contain rounded-2xl" />
              <div className="absolute top-4 right-4 flex items-center gap-2">
                <button onClick={() => setLightboxIndex(null)} className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-xl border border-white/[0.1] flex items-center justify-center text-white hover:bg-black/70 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2">
                <button onClick={() => setLightboxIndex(Math.max(0, lightboxIndex - 1))} disabled={lightboxIndex === 0}
                  className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-xl border border-white/[0.1] flex items-center justify-center text-white disabled:opacity-30 hover:bg-black/70 transition-colors">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs text-white/60 font-medium px-3 py-1 rounded-full bg-black/50 backdrop-blur-xl">{lightboxIndex + 1} / {images.length}</span>
                <button onClick={() => setLightboxIndex(Math.min(images.length - 1, lightboxIndex + 1))} disabled={lightboxIndex === images.length - 1}
                  className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-xl border border-white/[0.1] flex items-center justify-center text-white disabled:opacity-30 hover:bg-black/70 transition-colors">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE CONTENT
// ═══════════════════════════════════════════════════════════════════════════════

function JobDetailsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobId = searchParams.get("id") || `job-${Date.now()}`;
  const jobTitle = searchParams.get("title") || "Unknown Position";
  const jobCompany = searchParams.get("company") || "Unknown Company";
  const jobLocation = searchParams.get("location") || "";
  const jobSalary = searchParams.get("salary") || "";
  const jobUrl = searchParams.get("url") || "";
  const jobType = searchParams.get("type") || "Full-time";
  const jobSource = searchParams.get("source") || "";
  const jobPostedAt = searchParams.get("postedAt") || "";
  const jobExperience = searchParams.get("experience") || "";

  const [storedJob, setStoredJob] = useState<ScrapedJob | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [showShareTooltip, setShowShareTooltip] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);

  const sidebarJob = useMemo((): ScrapedJob => {
    const desc = storedJob?.description || `We are looking for a talented ${jobTitle} to join our team at ${jobCompany}.`;
    return storedJob ?? { id: jobId, title: jobTitle, company: jobCompany, location: jobLocation, salary: jobSalary, type: jobType, url: jobUrl, source: jobSource, postedAt: jobPostedAt, description: desc, experience: jobExperience };
  }, [storedJob, jobId, jobTitle, jobCompany, jobLocation, jobSalary, jobType, jobUrl, jobSource, jobPostedAt, jobExperience]);

  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroOpacity = useTransform(scrollYProgress, [0, 0.15], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.15], [1, 0.92]);
  const heroY = useTransform(scrollYProgress, [0, 0.15], [0, -30]);

  const companyGradient = useMemo(() => getCompanyGradient(jobCompany), [jobCompany]);
  const companyRating = useMemo(() => getCompanyRating(jobCompany), [jobCompany]);
  const aiMatch = useMemo(() => getAiMatchScore(jobTitle, jobCompany), [jobTitle, jobCompany]);
  const companyInfo = MOCK_COMPANY_DATA[jobCompany] || MOCK_COMPANY_DATA.default;
  const verified = useMemo(() => isVerified(jobCompany), [jobCompany]);

  useEffect(() => {
    const saved = getSavedJobs();
    setIsSaved(saved.some((j) => j.title === jobTitle && j.company === jobCompany));
  }, [jobTitle, jobCompany]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem("pakhelper_selected_job");
        if (raw) { const p = JSON.parse(raw); if (p.title === jobTitle && p.company === jobCompany) setStoredJob(p); }
      } catch {}
    }
  }, [jobTitle, jobCompany]);

  const handleSave = useCallback(() => {
    if (isSaved) { removeJob(storedJob?.id || jobId); setIsSaved(false); }
    else { saveJobToLS({ id: storedJob?.id || jobId, title: jobTitle, company: jobCompany, location: jobLocation, url: jobUrl, savedAt: new Date().toISOString() }); setIsSaved(true); }
  }, [isSaved, storedJob, jobId, jobTitle, jobCompany, jobLocation, jobUrl]);

  const handleApply = useCallback(() => {
    if (typeof window !== "undefined") {
      const jobData = storedJob ?? { id: jobId, title: jobTitle, company: jobCompany, location: jobLocation, salary: jobSalary, type: jobType, url: jobUrl, source: jobSource, postedAt: jobPostedAt, description: `We are looking for a talented ${jobTitle} to join our team at ${jobCompany}.`, experience: jobExperience };
      sessionStorage.setItem("pakhelper_selected_job", JSON.stringify(jobData));
    }
    router.push(`/jobs/apply?${new URLSearchParams({ title: jobTitle, company: jobCompany, location: jobLocation, salary: jobSalary, url: jobUrl }).toString()}`);
  }, [storedJob, jobId, jobTitle, jobCompany, jobLocation, jobSalary, jobType, jobUrl, jobSource, jobPostedAt, jobExperience, router]);

  const handleShare = useCallback(() => {
    if (navigator.share) { navigator.share({ title: `${jobTitle} at ${jobCompany}`, text: `Check out this job: ${jobTitle} at ${jobCompany} in ${jobLocation}`, url: window.location.href }).catch(() => {}); }
    else { navigator.clipboard.writeText(window.location.href).then(() => { setShowShareTooltip(true); setTimeout(() => setShowShareTooltip(false), 2000); }).catch(() => {}); }
  }, [jobTitle, jobCompany, jobLocation]);

  const skills = useMemo(() => {
    const map: Record<string, string[]> = {
      "Frontend Developer": ["React", "TypeScript", "Next.js", "Tailwind CSS", "JavaScript", "HTML/CSS", "Git", "REST APIs"],
      "React Developer": ["React", "TypeScript", "Next.js", "Redux", "GraphQL", "Jest", "CSS-in-JS", "Webpack"],
      "Full Stack Developer": ["React", "Node.js", "TypeScript", "PostgreSQL", "MongoDB", "Docker", "AWS", "GraphQL"],
      "Software Engineer": ["Java", "Python", "System Design", "Algorithms", "SQL", "Docker", "CI/CD", "Kubernetes"],
      "Backend Developer": ["Node.js", "Python", "PostgreSQL", "MongoDB", "Redis", "Docker", "Kubernetes", "GraphQL"],
      "Python Developer": ["Python", "Django", "FastAPI", "PostgreSQL", "Docker", "AWS", "Machine Learning", "Pandas"],
      "DevOps Engineer": ["Docker", "Kubernetes", "AWS", "Terraform", "CI/CD", "Linux", "Ansible", "Prometheus"],
      "Data Scientist": ["Python", "Machine Learning", "Deep Learning", "SQL", "TensorFlow", "PyTorch", "Statistics", "NLP"],
    };
    for (const [key, val] of Object.entries(map)) { if (jobTitle.toLowerCase().includes(key.toLowerCase())) return val; }
    return ["JavaScript", "Python", "SQL", "Git", "TypeScript", "React", "Communication", "Problem Solving"];
  }, [jobTitle]);

  const benefits = [
    { icon: Wallet, label: "Competitive Salary", desc: "Market-leading compensation" },
    { icon: Gift, label: "Health Insurance", desc: "In-patient & OPD coverage" },
    { icon: Coffee, label: "Flexible Hours", desc: "Remote-friendly culture" },
    { icon: Award, label: "Learning Budget", desc: "Annual professional dev fund" },
    { icon: Zap, label: "Stock Options", desc: "Equity for full-time employees" },
    { icon: Globe, label: "Annual Retreat", desc: "Team trips & offsites" },
  ];

  const progressSteps = [
    { label: "Profile Review", icon: User, done: true },
    { label: "Application", icon: FileText, done: true },
    { label: "AI Match Check", icon: Sparkles, done: true },
    { label: "Resume Screen", icon: ShieldCheck, done: false },
    { label: "Interview", icon: Briefcase, done: false },
    { label: "Offer", icon: Award, done: false },
  ];

  const galleryImages = [
    "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1552664730-d307ca884978?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1559136555-9303baea8ebd?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1497215842964-222b430dc094?w=400&h=300&fit=crop",
  ];

  const salaryNum = useMemo(() => {
    const nums = jobSalary.match(/\d[\d,]*/g);
    return nums ? parseInt(nums[0].replace(/,/g, "")) || 150000 : 150000;
  }, [jobSalary]);

  // ════════════════════════ RENDER ════════════════════════

  return (
    <div className="min-h-dvh bg-[#0B1220]">
      {/* ═══ TOP NAV ═══ */}
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#0B1220]/80 backdrop-blur-2xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/jobs" className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors text-slate-400 hover:text-white">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/25">
                  <Briefcase className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h1 className="text-sm font-extrabold text-white tracking-tight leading-none">Job Details</h1>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">{jobCompany}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2">
                <motion.button type="button" onClick={handleSave} whileTap={{ scale: 0.9 }}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-all duration-200 ${isSaved ? "bg-rose-500/10 border-rose-500/30 text-rose-400" : "border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.04]"}`}>
                  <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-rose-400" : ""}`} />
                  {isSaved ? "Saved" : "Bookmark"}
                </motion.button>
                <motion.button type="button" onClick={handleApply} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-bold transition-all duration-200 shadow-lg shadow-emerald-600/20">
                  <Bot className="w-3.5 h-3.5" /> Apply with AI
                </motion.button>
              </div>
              <motion.button type="button" onClick={handleApply} whileTap={{ scale: 0.95 }}
                className="sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                <Bot className="w-3.5 h-3.5" /> Apply
              </motion.button>
            </div>
          </div>
        </div>
      </header>

      {/* ═══ MAIN LAYOUT ═══ */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex gap-8">
          {/* LEFT CONTENT */}
          <div className="flex-1 min-w-0 max-w-3xl space-y-8 pb-16">
            {/* ═══ ANIMATED HERO ═══ */}
            <div ref={heroRef} className="relative">
              <motion.div style={{ opacity: heroOpacity, scale: heroScale, y: heroY }} className="relative">
                {/* Animated background orbs */}
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-emerald-500/[0.04] via-transparent to-blue-500/[0.03] pointer-events-none" />
                <motion.div animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }} transition={{ duration: 4, repeat: Infinity }}
                  className="absolute top-0 right-0 w-72 h-72 bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
                <motion.div animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.4, 0.2] }} transition={{ duration: 5, repeat: Infinity, delay: 1 }}
                  className="absolute bottom-0 left-0 w-48 h-48 bg-violet-500/5 rounded-full blur-[80px] pointer-events-none" />

                <div className="relative p-[2px] rounded-3xl bg-gradient-to-b from-emerald-500/20 via-white/[0.04] to-transparent">
                  <div className="rounded-3xl bg-white/[0.02] backdrop-blur-xl overflow-hidden">
                    {/* Gradient accent bar */}
                    <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 relative overflow-hidden">
                      <motion.div animate={{ x: ["-100%", "100%"] }} transition={{ duration: 3, repeat: Infinity, ease: "linear" }} className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent w-1/2" />
                    </div>

                    <div className="p-6 sm:p-8">
                      <div className="flex flex-col sm:flex-row items-start gap-5">
                        {/* Animated Company Logo */}
                        <motion.div initial={{ scale: 0, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="relative shrink-0">
                          <motion.div animate={{ rotate: [0, 5, -5, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                            className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br ${companyGradient} flex items-center justify-center shadow-2xl relative overflow-hidden`}>
                            <motion.span initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2, type: "spring" }}
                              className="text-white font-extrabold text-2xl sm:text-3xl tracking-tight relative z-10">{getInitials(jobCompany)}</motion.span>
                            <motion.div animate={{ x: ["-100%", "200%"] }} transition={{ duration: 0.8, delay: 0.5, ease: "easeInOut" }}
                              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg]" />
                          </motion.div>
                          <motion.div animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.6, 0.3] }} transition={{ duration: 3, repeat: Infinity }}
                            className={`absolute -inset-1 rounded-2xl bg-gradient-to-br ${companyGradient} blur-xl -z-10`} />
                          {/* Verified badge */}
                          {verified && (
                            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4, type: "spring" }}
                              className="absolute -top-1 -right-1 z-20 bg-[#0B1220] rounded-full p-0.5">
                              <ShieldCheck className="w-6 h-6 text-emerald-400 drop-shadow-lg" />
                            </motion.div>
                          )}
                        </motion.div>

                        {/* Job Info */}
                        <div className="flex-1 min-w-0">
                          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.4 }}>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">{jobTitle}</h1>
                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                              <Building className="w-4 h-4 text-emerald-400" />
                              <span className="text-sm font-semibold text-slate-300">{jobCompany}</span>
                              {verified && <span className="text-[10px] font-semibold text-emerald-400/70 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">✓ Verified</span>}
                              <span className="text-slate-600">•</span>
                              <span className="flex items-center gap-1 text-xs text-amber-400 font-medium"><Star className="w-3.5 h-3.5 fill-amber-400" />{companyRating.toFixed(1)}</span>
                              <span className="text-xs text-slate-500">{hashString(jobCompany) % 200 + 100} reviews</span>
                            </div>
                          </motion.div>

                          {/* Meta Tags */}
                          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.4 }}
                            className="flex flex-wrap items-center gap-2 mt-4">
                            {[
                              { icon: MapPin, label: jobLocation || "Pakistan" },
                              { icon: Briefcase, label: jobType },
                              jobExperience && { icon: GraduationCap, label: jobExperience },
                              jobPostedAt && { icon: Clock, label: getPostedTime(jobPostedAt) },
                            ].filter(Boolean).map((item: any, i) => (
                              <motion.span key={i} whileHover={{ scale: 1.05 }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-800/60 text-slate-300 border border-slate-700/60 hover:border-emerald-500/30 hover:bg-emerald-500/[0.04] transition-all duration-200">
                                <item.icon className="w-3.5 h-3.5 text-slate-500" />
                                {item.label}
                              </motion.span>
                            ))}
                          </motion.div>

                          {/* Salary Card */}
                          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.4 }}
                            className="mt-5 p-4 rounded-xl bg-gradient-to-br from-emerald-500/[0.06] to-emerald-500/[0.02] border border-emerald-500/20">
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                              <div className="flex-1">
                                <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Annual Salary Range</p>
                                <div className="flex items-baseline gap-2 mt-1">
                                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-2xl sm:text-3xl font-extrabold text-emerald-400">
                                    {jobSalary ? <><DollarSign className="w-5 h-5 inline" /><AnimatedCounter value={salaryNum} /> <span className="text-sm font-medium text-slate-400">/ month</span></> : "Not disclosed"}
                                  </motion.span>
                                </div>
                              </div>
                              <div className="w-full sm:w-44">
                                <div className="flex items-center justify-between text-[9px] text-slate-500 mb-1">
                                  <span>Rs. 50K</span>
                                  <span>Rs. 500K+</span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                  <motion.div initial={{ width: 0 }} whileInView={{ width: `${Math.min(100, (salaryNum / 500000) * 100)}%` }} viewport={{ once: true }}
                                    transition={{ duration: 1.2, ease: "easeOut", delay: 0.2 }}
                                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400" />
                                </div>
                                <div className="flex items-center justify-between text-[9px] text-slate-500 mt-1">
                                  <span className="text-emerald-400 font-semibold">← Market avg</span>
                                  <span>Top 10%</span>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* ═══ COMPANY PROFILE ═══ */}
            <ScrollReveal>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                <SectionHeader icon={Building} title="Company Profile" subtitle={jobCompany} />
                <p className="text-sm text-slate-300 leading-relaxed">{companyInfo.about}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
                  {[
                    { icon: Users, label: "Employees", value: companyInfo.employees },
                    { icon: Calendar, label: "Founded", value: companyInfo.founded },
                    { icon: Globe, label: "Website", value: "Visit →", href: companyInfo.website },
                    { icon: MapPin, label: "Headquarters", value: companyInfo.headquarters },
                  ].map((item, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                      whileHover={{ y: -2, scale: 1.02 }}
                      className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3.5 hover:border-emerald-500/30 hover:bg-emerald-500/[0.03] transition-all duration-300">
                      <item.icon className="w-4 h-4 text-emerald-400 mb-2" />
                      <p className="text-[10px] text-slate-500 font-medium">{item.label}</p>
                      {item.href ? (
                        <a href={item.href} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors">{item.value}</a>
                      ) : (
                        <p className="text-xs font-semibold text-slate-200">{item.value}</p>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            {/* ═══ JOB DESCRIPTION ═══ */}
            <ScrollReveal delay={0.1}>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                <SectionHeader icon={FileText} title="Job Description" />
                <div className="text-sm text-slate-300 leading-relaxed space-y-3">
                  {[
                    storedJob?.description || `We are looking for a talented ${jobTitle} to join our team at ${jobCompany}. You will work on cutting-edge projects, collaborate with cross-functional teams, and help shape the future of our products.`,
                    "As a key member of our engineering team, you'll be responsible for designing, building, and maintaining scalable solutions that serve millions of users across Pakistan.",
                    "You will work in a fast-paced, collaborative environment where your contributions will have a direct impact on the company's growth and success.",
                  ].map((p, i) => (
                    <motion.p key={i} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>{p}</motion.p>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            {/* ═══ REQUIREMENTS ═══ */}
            <ScrollReveal delay={0.1}>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                <SectionHeader icon={Target} title="Requirements" subtitle="Minimum qualifications" />
                <ul className="space-y-3">
                  {[
                    "Bachelor's degree in Computer Science or related field",
                    `${2 + hashString(jobTitle) % 4}+ years of professional experience`,
                    `Strong proficiency in ${skills.slice(0, 3).join(", ")}`,
                    "Excellent problem-solving and analytical skills",
                    "Strong communication and teamwork abilities",
                    "Experience with agile development methodologies",
                    "Understanding of software design patterns and best practices",
                  ].map((req, i) => (
                    <motion.li key={i} initial={{ opacity: 0, x: -15 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.3 }}
                      whileHover={{ x: 3 }}
                      className="flex items-start gap-3 text-sm text-slate-300 group cursor-default">
                      <motion.div whileHover={{ scale: 1.2 }} className="mt-0.5 shrink-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 group-hover:text-emerald-400 transition-colors" />
                      </motion.div>
                      <span>{req}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </ScrollReveal>

            {/* ═══ BENEFITS ═══ */}
            <ScrollReveal delay={0.1}>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                <SectionHeader icon={Award} title="Benefits & Perks" subtitle="What we offer" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {benefits.map((benefit, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 15, scale: 0.95 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}
                      whileHover={{ y: -3, scale: 1.02 }}
                      className="flex items-start gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-emerald-500/[0.04] hover:border-emerald-500/20 transition-all duration-300 cursor-default group">
                      <motion.div whileHover={{ scale: 1.1, rotate: [0, -5, 5, 0] }} transition={{ duration: 0.3 }}
                        className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 group-hover:bg-emerald-500/20 transition-colors">
                        <benefit.icon className="w-5 h-5 text-emerald-400" />
                      </motion.div>
                      <div>
                        <p className="text-sm font-semibold text-slate-200 group-hover:text-white transition-colors">{benefit.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{benefit.desc}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            {/* ═══ SALARY ═══ */}
            <ScrollReveal delay={0.1}>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                <SectionHeader icon={Wallet} title="Salary & Compensation" subtitle="Estimated range based on market data" />
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                  <div className="flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-emerald-400 flex items-center gap-1">
                        <DollarSign className="w-6 h-6" />
                        <AnimatedCounter value={salaryNum} />
                      </span>
                      <span className="text-sm text-slate-500">/ month</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">Estimated salary range based on market data</p>
                  </div>
                  <div className="w-full sm:w-48">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1.5">
                      <span>Rs. 100K</span>
                      <span>Rs. 300K+</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <motion.div initial={{ width: 0 }} whileInView={{ width: `${Math.min(100, (salaryNum / 300000) * 100)}%` }} viewport={{ once: true }}
                        transition={{ duration: 1.2, ease: "easeOut" }}
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400" />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                      <span className="text-emerald-400 font-semibold">← Market avg</span>
                      <span>Top 10%</span>
                    </div>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    Salary range is based on market data for similar roles in {jobLocation || "Pakistan"}
                  </p>
                </div>
              </div>
            </ScrollReveal>

            {/* ═══ SKILL CHIPS ═══ */}
            <ScrollReveal delay={0.1}>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                <SectionHeader icon={Layers} title="Skills & Technologies" subtitle="Required & preferred" />
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill, i) => (
                    <motion.span key={skill} initial={{ opacity: 0, scale: 0.5 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.05, type: "spring", stiffness: 200 }}
                      whileHover={{ scale: 1.08, y: -2 }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.04] border border-white/[0.08] text-slate-200 hover:border-emerald-500/40 hover:bg-emerald-500/[0.04] hover:text-emerald-300 transition-all duration-200 cursor-default">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500/60" />
                      {skill}
                    </motion.span>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            {/* ═══ AI MATCH SCORE ═══ */}
            <ScrollReveal delay={0.1}>
              <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.04] to-transparent backdrop-blur-xl p-6 relative overflow-hidden">
                <div className="absolute -bottom-20 -right-20 w-40 h-40 bg-emerald-500/10 rounded-full blur-3xl" />
                <SectionHeader icon={Sparkles} title="AI Match Score" subtitle="How well your profile matches this role" />
                <div className="flex flex-col sm:flex-row items-center gap-8 relative z-10">
                  <CircularProgress value={aiMatch} size={100} strokeWidth={8} label="Match Score" sublabel="Based on skills & experience" />
                  <div className="flex-1 space-y-3">
                    <h4 className="text-sm font-bold text-white">
                      {aiMatch >= 90 ? "Excellent Match! 🎯" : aiMatch >= 75 ? "Strong Match! 👍" : aiMatch >= 60 ? "Good Match" : "Room for Improvement"}
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {aiMatch >= 90 ? "Your profile is an excellent fit. Skills and experience align exceptionally well with the requirements."
                        : aiMatch >= 75 ? "Your profile matches well. Consider highlighting your relevant experience more prominently."
                        : aiMatch >= 60 ? "You have a solid foundation. Consider upskilling in key areas mentioned in the requirements."
                        : "Your profile could be strengthened. Check the requirements section for skill gaps."}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {skills.slice(0, 6).map((skill) => {
                        const hasSkill = hashString(skill + jobCompany) % 3 !== 0;
                        return (
                          <motion.span key={skill} whileHover={{ scale: 1.05 }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-all duration-200 cursor-default ${
                              hasSkill ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-slate-800/60 border-slate-700/60 text-slate-500"
                            }`}>
                            {hasSkill ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                            {skill}
                          </motion.span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* ═══ APPLICATION TIMELINE ═══ */}
            <ScrollReveal delay={0.1}>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                <SectionHeader icon={TrendingUp} title="Application Progress" subtitle="Typical hiring pipeline" />
                <div className="relative">
                  <motion.div initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ duration: 1.2, ease: "easeOut" }}
                    className="absolute left-[17px] top-2 bottom-2 w-px bg-gradient-to-b from-emerald-500/40 via-emerald-500/20 to-slate-700/40 origin-top" />
                  <div className="space-y-0">
                    {progressSteps.map((step, i) => (
                      <motion.div key={step.label} initial={{ opacity: 0, x: -15 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.3 }}
                        className="flex items-start gap-4 pb-6 last:pb-0 relative group cursor-default">
                        <motion.div whileHover={{ scale: 1.15 }}
                          className={`relative z-10 w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 border-2 transition-all duration-300 ${
                            step.done ? "bg-emerald-500 border-emerald-500" : "bg-slate-800/80 border-slate-700"
                          }`}>
                          {step.done ? <Check className="w-4 h-4 text-white" /> : <step.icon className="w-4 h-4 text-slate-500" />}
                        </motion.div>
                        <div className="flex-1 min-w-0 pt-1.5">
                          <p className={`text-sm font-semibold ${step.done ? "text-white" : "text-slate-500"}`}>{step.label}</p>
                          <p className="text-[11px] text-slate-600 mt-0.5">{step.done ? "Completed" : "Pending"}</p>
                        </div>
                        {step.done && <span className="text-[10px] font-semibold text-emerald-400 shrink-0 pt-2">✓ Done</span>}
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* ═══ COMPANY GALLERY ═══ */}
            <ScrollReveal delay={0.1}>
              <CompanyGallery images={galleryImages} showAll={showGallery} onToggle={() => setShowGallery(!showGallery)} />
            </ScrollReveal>

            {/* ═══ RELATED JOBS CAROUSEL ═══ */}
            <ScrollReveal delay={0.1}>
              <div>
                <SectionHeader icon={Briefcase} title="Related Jobs" subtitle="Similar positions you might be interested in" />
                <RelatedJobsCarousel jobs={SAMPLE_RELATED_JOBS} />
                <Link href="/jobs" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-400 hover:text-emerald-300 transition-colors">
                  View all jobs <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            </ScrollReveal>
          </div>

          {/* RIGHT SIDEBAR */}
          <aside className="hidden xl:block w-80 shrink-0">
            <JobDetailsSidebar job={sidebarJob} isSaved={isSaved} aiMatch={aiMatch} onSave={handleSave} onApply={handleApply} onShare={handleShare} />
          </aside>
        </div>
      </main>

      {/* Share Tooltip */}
      <AnimatePresence>{showShareTooltip && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl bg-slate-800/95 backdrop-blur-xl border border-slate-700/60 shadow-2xl">
          <div className="flex items-center gap-2.5 text-sm"><CheckCircle2 className="w-4 h-4 text-emerald-400" /><span className="text-white font-medium">Link copied to clipboard!</span></div>
        </motion.div>
      )}</AnimatePresence>

      {/* Mobile Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 xl:hidden border-t border-white/[0.06] bg-[#0B1220]/95 backdrop-blur-2xl">
        <div className="flex items-center gap-2 px-4 py-3 max-w-lg mx-auto">
          <motion.button type="button" onClick={handleSave} whileTap={{ scale: 0.9 }}
            className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all ${isSaved ? "bg-rose-500/10 border-rose-500/30 text-rose-400" : "border-white/[0.08] text-slate-400"}`}>
            <Heart className={`w-4 h-4 ${isSaved ? "fill-rose-400" : ""}`} /> {isSaved ? "Saved" : "Save"}
          </motion.button>
          <motion.button type="button" onClick={handleShare} whileTap={{ scale: 0.9 }}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/[0.08] text-slate-400 text-xs font-semibold">
            <Share2 className="w-4 h-4" /> Share
          </motion.button>
          <motion.button type="button" onClick={handleApply} whileTap={{ scale: 0.95 }}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white text-sm font-bold shadow-lg shadow-emerald-600/20">
            <Bot className="w-4 h-4" /> Apply with AI
          </motion.button>
        </div>
      </div>
      <div className="xl:hidden h-[72px]" />

      {/* Tablet Sidebar */}
      <aside className="hidden lg:block xl:hidden w-full mt-8">
        <JobDetailsSidebar job={sidebarJob} isSaved={isSaved} aiMatch={aiMatch} onSave={handleSave} onApply={handleApply} onShare={handleShare} />
      </aside>
    </div>
  );
}

export default function JobDetailsPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#0B1220] flex flex-col items-center justify-center gap-6 px-4"><BrainLoading label="Loading job details" /></div>}>
      <JobDetailsContent />
    </Suspense>
  );
}
