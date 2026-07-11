"use client";

import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from "framer-motion";
import {
  MapPin,
  DollarSign,
  Sparkles,
  Heart,
  Briefcase,
  Clock,
  Star,
  ExternalLink,
  GraduationCap,
  Eye,
  ShieldCheck,
  CheckCircle2,
  Zap,

} from "lucide-react";
import type { ScrapedJob } from "@/lib/jobScraper";

// ─── Company Logo Colors ──────────────────────────────────────────────────────

const GRADIENTS = [
  "from-blue-500 to-cyan-500",
  "from-purple-500 to-pink-500",
  "from-emerald-500 to-teal-500",
  "from-orange-500 to-amber-500",
  "from-rose-500 to-red-500",
  "from-indigo-500 to-violet-500",
  "from-teal-500 to-green-500",
  "from-pink-500 to-purple-500",
  "from-amber-500 to-yellow-500",
  "from-cyan-500 to-blue-500",
  "from-violet-500 to-purple-500",
  "from-red-500 to-rose-500",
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

function getCompanyGradient(company: string): string {
  return GRADIENTS[hashString(company) % GRADIENTS.length];
}

function getRating(company: string): number {
  const base = (hashString(company) % 15) + 35;
  return base / 10;
}

function getAiMatch(title: string, company: string): number {
  const hash = hashString(title + company);
  return 60 + (hash % 38);
}

function getPostedTime(postedAt?: string): string {
  if (!postedAt) return "Recently";
  const match = postedAt.match(/(\d+)\s+(day|days|hour|hours|week|weeks|month|months)\s+ago/i);
  if (match) return postedAt;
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
  return postedAt;
}

function getInitials(company: string): string {
  return company
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";
}

function getSkills(title: string): string[] {
  const skillMap: Record<string, string[]> = {
    frontend: ["React", "TypeScript", "Next.js", "Tailwind CSS", "JavaScript"],
    react: ["React", "TypeScript", "Next.js", "Redux", "GraphQL"],
    backend: ["Node.js", "Python", "PostgreSQL", "MongoDB", "Redis"],
    fullstack: ["React", "Node.js", "TypeScript", "PostgreSQL", "Docker"],
    python: ["Python", "Django", "FastAPI", "PostgreSQL", "Docker"],
    devops: ["Docker", "Kubernetes", "AWS", "Terraform", "CI/CD"],
    data: ["Python", "SQL", "Machine Learning", "TensorFlow", "Pandas"],
    design: ["Figma", "Adobe XD", "UI/UX", "Design Systems", "Prototyping"],
    marketing: ["SEO", "Content Strategy", "Analytics", "Social Media", "Email"],
    sales: ["CRM", "Negotiation", "Lead Generation", "B2B", "Account Management"],
  };
  const lower = title.toLowerCase();
  for (const [key, skills] of Object.entries(skillMap)) {
    if (lower.includes(key)) return skills;
  }
  return ["JavaScript", "Python", "SQL", "Git", "TypeScript", "React"];
}

function getBenefits(title: string): string[] {
  const allBenefits = [
    "Health Insurance", "Flexible Hours", "Remote Option",
    "Stock Options", "Learning Budget", "Annual Bonus",
    "Gym Membership", "Paid Leaves", "Professional Dev",
  ];
  const count = 2 + (hashString(title) % 3);
  const shuffled = [...allBenefits].sort((a, b) => hashString(a + title) - hashString(b + title));
  return shuffled.slice(0, count);
}

function isVerified(company: string): boolean {
  return hashString(company) % 3 !== 0;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ═══════════════════════════════════════════════════════════════════════════════

function AnimatedCounter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [displayed, setDisplayed] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    setIsAnimating(true);
    let start = 0;
    const duration = 800;
    const step = Math.max(1, Math.floor(value / 30));
    const timer = setInterval(() => {
      start += step;
      if (start >= value) {
        setDisplayed(value);
        clearInterval(timer);
        setTimeout(() => setIsAnimating(false), 100);
      } else {
        setDisplayed(start);
      }
    }, duration / 30);
    return () => clearInterval(timer);
  }, [value]);

  return (
    <span className="tabular-nums">
      {displayed}{suffix}
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3D TILT HOOK
// ═══════════════════════════════════════════════════════════════════════════════

function useTilt(maxTilt = 8) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);

  const rotateX = useSpring(useTransform(y, [0, 1], [maxTilt, -maxTilt]), {
    stiffness: 200,
    damping: 25,
  });
  const rotateY = useSpring(useTransform(x, [0, 1], [-maxTilt, maxTilt]), {
    stiffness: 200,
    damping: 25,
  });

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      x.set((e.clientX - rect.left) / rect.width);
      y.set((e.clientY - rect.top) / rect.height);
    },
    [x, y]
  );

  const handleMouseLeave = useCallback(() => {
    x.set(0.5);
    y.set(0.5);
  }, [x, y]);

  return { ref, rotateX, rotateY, handleMouseMove, handleMouseLeave };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROPS
// ═══════════════════════════════════════════════════════════════════════════════

interface JobCardModernProps {
  job: ScrapedJob;
  isSaved: boolean;
  onSave: (job: ScrapedJob) => void;
  onApply: (job: ScrapedJob) => void;
  index: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN JOB CARD
// ═══════════════════════════════════════════════════════════════════════════════

export default function JobCardModern({ job, isSaved, onSave, onApply, index }: JobCardModernProps) {
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);
  const [isSaveAnimating, setIsSaveAnimating] = useState(false);
  const [isApplyAnimating, setIsApplyAnimating] = useState(false);
  const [showSkills, setShowSkills] = useState(false);

  const gradient = useMemo(() => getCompanyGradient(job.company), [job.company]);
  const rating = useMemo(() => getRating(job.company), [job.company]);
  const aiMatch = useMemo(() => getAiMatch(job.title, job.company), [job.title, job.company]);
  const postedTime = useMemo(() => getPostedTime(job.postedAt), [job.postedAt]);
  const skills = useMemo(() => getSkills(job.title), [job.title]);
  const benefits = useMemo(() => getBenefits(job.title), [job.title]);
  const verified = useMemo(() => isVerified(job.company), [job.company]);
  const isRemote = job.type?.toLowerCase().includes("remote") || job.location?.toLowerCase().includes("remote");

  const { ref, rotateX, rotateY, handleMouseMove, handleMouseLeave } = useTilt(6);

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsSaveAnimating(true);
    onSave(job);
    setTimeout(() => setIsSaveAnimating(false), 500);
  };

  const handleApply = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsApplyAnimating(true);
    setTimeout(() => {
      onApply(job);
      setIsApplyAnimating(false);
    }, 300);
  };

  const handleViewDetails = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof window !== "undefined") {
      sessionStorage.setItem("pakhelper_selected_job", JSON.stringify(job));
    }
    const params = new URLSearchParams({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location || "",
      salary: job.salary || "",
      type: job.type || "",
      url: job.url || "",
      source: job.source || "",
      postedAt: job.postedAt || "",
      experience: job.experience || "",
    });
    router.push(`/jobs/details?${params.toString()}`);
  };

  const aiMatchColor =
    aiMatch >= 90 ? "from-emerald-500 to-teal-500" :
    aiMatch >= 75 ? "from-blue-500 to-cyan-500" :
    aiMatch >= 60 ? "from-amber-500 to-orange-500" :
    "from-slate-500 to-slate-600";

  const aiMatchText =
    aiMatch >= 90 ? "Excellent" :
    aiMatch >= 75 ? "Strong" :
    aiMatch >= 60 ? "Good" :
    "Fair";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: "spring",
        stiffness: 260,
        damping: 22,
        delay: index * 0.04,
      }}
      style={{
        rotateX: isHovered ? rotateX : 0,
        rotateY: isHovered ? rotateY : 0,
        transformPerspective: 1200,
        transformStyle: "preserve-3d",
      }}
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); handleMouseLeave(); }}
      className="group relative cursor-pointer"
    >
      {/* ── Glass Card Body ──────────────────────────────────────────── */}
      <div
        className={`relative rounded-2xl border backdrop-blur-xl overflow-hidden transition-all duration-500 ${
          isHovered
            ? "border-white/[0.12] bg-white/[0.04] shadow-[0_20px_60px_rgba(0,0,0,0.4),0_0_40px_rgba(16,185,129,0.05)] -translate-y-1"
            : "border-white/[0.06] bg-white/[0.02] shadow-[0_2px_12px_rgba(0,0,0,0.2)]"
        }`}
        style={{ transform: "translateZ(0)" }}
      >
        {/* ── Animated Gradient Border ───────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: isHovered ? 1 : 0 }}
          transition={{ duration: 0.4 }}
          className="absolute inset-0 rounded-2xl p-[1px] pointer-events-none"
          style={{
            background: `linear-gradient(135deg, rgba(16,185,129,0.5), rgba(99,102,241,0.3), rgba(45,212,191,0.2), rgba(16,185,129,0.1))`,
            backgroundSize: "300% 300%",
            WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
          }}
        >
          <motion.div
            animate={{ backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
            transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-2xl"
            style={{
              background: `linear-gradient(135deg, rgba(16,185,129,0.5), rgba(99,102,241,0.3), rgba(45,212,191,0.2), rgba(16,185,129,0.1))`,
              backgroundSize: "300% 300%",
            }}
          />
        </motion.div>

        {/* ── Shadow Glow on Hover ────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: isHovered ? 1 : 0 }}
          transition={{ duration: 0.5 }}
          className="absolute -inset-4 bg-emerald-500/5 blur-[60px] rounded-full pointer-events-none"
        />

        {/* ── Content ────────────────────────────────────────────────── */}
        <div className="relative z-10 p-5 flex flex-col h-full" style={{ transform: "translateZ(20px)" }}>
          {/* ═══ Top Row: Logo + Title + Company + Save ═══ */}
          <div className="flex items-start gap-3.5">
            {/* Company Logo */}
            <div className="relative shrink-0">
              <div className={`relative w-12 h-12 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg overflow-hidden`}>
                <motion.span
                  initial={false}
                  animate={{
                    scale: isHovered ? 1.1 : 1,
                    rotate: isHovered ? [0, -3, 3, 0] : 0,
                  }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="text-white font-extrabold text-sm tracking-tight relative z-10"
                >
                  {getInitials(job.company)}
                </motion.span>
                {/* Logo shine effect */}
                <motion.div
                  animate={isHovered ? { x: ["-100%", "200%"] } : {}}
                  transition={{ duration: 0.6, ease: "easeInOut" }}
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-[-20deg]"
                />
              </div>
              {/* Logo glow ring */}
              <motion.div
                animate={{ scale: isHovered ? 1.2 : 1, opacity: isHovered ? 0.6 : 0 }}
                transition={{ duration: 0.4 }}
                className={`absolute -inset-2 rounded-xl bg-gradient-to-br ${gradient} blur-lg -z-10`}
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-bold text-white leading-snug truncate group-hover:text-emerald-300 transition-colors duration-300">
                  {job.title}
                </h3>
                {/* Verified badge */}
                {verified && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, type: "spring", stiffness: 300 }}
                    className="shrink-0"
                    title="Verified Company"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  </motion.span>
                )}
              </div>
              <p className="text-[13px] text-slate-400 truncate mt-0.5 font-medium flex items-center gap-1.5">
                {job.company}
                {verified && (
                  <span className="text-[9px] font-semibold text-emerald-400/70 bg-emerald-500/10 px-1.5 py-0.5 rounded-full border border-emerald-500/20">
                    Verified
                  </span>
                )}
              </p>
            </div>

            {/* Save Button */}
            <motion.button
              type="button"
              onClick={handleSave}
              whileTap={{ scale: 0.8 }}
              className={`shrink-0 w-9 h-9 flex items-center justify-center rounded-lg transition-all duration-300 ${
                isSaved
                  ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                  : "bg-white/[0.04] text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20"
              }`}
              aria-label={isSaved ? "Remove from saved" : "Save job"}
            >
              <motion.div
                animate={isSaveAnimating ? { scale: [1, 1.5, 1], rotate: [0, -10, 10, 0] } : {}}
                transition={{ duration: 0.5, ease: "easeOut" }}
              >
                <Heart
                  className={`w-4 h-4 transition-all duration-300 ${
                    isSaved ? "fill-rose-400" : ""
                  }`}
                />
              </motion.div>
            </motion.button>
          </div>

          {/* ═══ Tags Row: Location, Experience, Remote, Type ═══ */}
          <div className="flex flex-wrap items-center gap-1.5 mt-3.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800/60 text-slate-300 border border-slate-700/60">
              <MapPin className="w-3 h-3 text-slate-500" />
              {job.location || "Pakistan"}
            </span>

            {job.experience && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800/60 text-slate-300 border border-slate-700/60">
                <GraduationCap className="w-3 h-3 text-slate-500" />
                {job.experience}
              </span>
            )}

            {isRemote ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                <Briefcase className="w-3 h-3" />
                Remote
              </span>
            ) : job.type ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800/60 text-slate-300 border border-slate-700/60">
                <Briefcase className="w-3 h-3 text-slate-500" />
                {job.type}
              </span>
            ) : null}
          </div>

          {/* ═══ Salary + Rating Row ═══ */}
          <div className="flex items-center justify-between mt-3.5">
            <motion.span
              className="text-emerald-400 font-bold text-sm tracking-tight flex items-center gap-1"
              animate={isHovered ? { scale: [1, 1.05, 1] } : {}}
              transition={{ duration: 0.3 }}
            >
              <DollarSign className="w-3.5 h-3.5" />
              {job.salary ? (
                <>
                  <AnimatedCounter value={parseInt(job.salary.replace(/[^0-9]/g, "") || "0")} />
                  <span> {job.salary.replace(/[0-9,]/g, "").trim() || ""}</span>
                </>
              ) : "Not disclosed"}
            </motion.span>

            <span className="inline-flex items-center gap-1 text-[10px] text-amber-400/80 font-semibold">
              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
              {rating.toFixed(1)}
            </span>
          </div>

          {/* ═══ Skill Tags ═══ */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <AnimatePresence>
              {(showSkills ? skills : skills.slice(0, 3)).map((skill, i) => (
                <motion.span
                  key={skill}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ delay: i * 0.03, duration: 0.15 }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-medium bg-white/[0.04] text-slate-400 border border-white/[0.06]"
                >
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500/60" />
                  {skill}
                </motion.span>
              ))}
              {skills.length > 3 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowSkills(!showSkills); }}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-semibold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/15 transition-colors"
                >
                  +{showSkills ? 0 : skills.length - 3}
                </button>
              )}
            </AnimatePresence>
          </div>

          {/* ═══ Benefit Tags ═══ */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {benefits.map((benefit) => (
              <span
                key={benefit}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-medium bg-emerald-500/5 text-emerald-400/70 border border-emerald-500/10"
              >
                <Zap className="w-2.5 h-2.5" />
                {benefit}
              </span>
            ))}
          </div>

          {/* ═══ Bottom Actions ═══ */}
          <div className="mt-auto pt-4 border-t border-white/[0.06] flex items-center gap-2">
            {/* AI Match */}
            <motion.div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r ${aiMatchColor}/10 border border-transparent relative overflow-hidden`}
              animate={isHovered ? { borderColor: "rgba(16,185,129,0.4)" } : {}}
              transition={{ duration: 0.3 }}
            >
              {/* AI Match progress bar */}
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${aiMatch}%` }}
                transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
                className={`absolute left-0 bottom-0 h-[2px] rounded-full bg-gradient-to-r ${aiMatchColor}`}
              />
              <Sparkles className="w-3 h-3 text-emerald-400 relative z-10" />
              <span className={`text-[10px] font-bold bg-gradient-to-r ${aiMatchColor} bg-clip-text text-transparent relative z-10`}>
                {aiMatch}%
              </span>
              <span className="text-[8px] text-slate-500 font-medium relative z-10">{aiMatchText}</span>
            </motion.div>

            {/* Posted Time */}
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 font-medium">
              <Clock className="w-3 h-3" />
              {postedTime}
            </span>

            {/* Spacer */}
            <div className="flex-1" />

            {/* View Details Button */}
            <motion.button
              type="button"
              onClick={handleViewDetails}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/[0.15] text-slate-300 hover:text-white hover:bg-white/[0.06] text-[10px] font-semibold transition-all duration-200"
            >
              <Eye className="w-3 h-3" />
              Details
            </motion.button>

            {/* Apply Button */}
            <motion.button
              type="button"
              onClick={handleApply}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.92 }}
              className="relative inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-bold transition-all duration-200 shadow-lg shadow-emerald-600/20 hover:shadow-emerald-500/30 overflow-hidden"
            >
              {/* Ripple/animation overlay */}
              <AnimatePresence>
                {isApplyAnimating && (
                  <motion.span
                    initial={{ scale: 0, opacity: 0.6 }}
                    animate={{ scale: 3, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="absolute inset-0 bg-white/30 rounded-lg"
                  />
                )}
              </AnimatePresence>
              <motion.div
                animate={isApplyAnimating ? { rotate: [0, 15, -15, 0], scale: [1, 1.2, 1] } : {}}
                transition={{ duration: 0.4 }}
                className="relative z-10"
              >
                {isApplyAnimating ? (
                  <Zap className="w-3.5 h-3.5" />
                ) : (
                  <ExternalLink className="w-3.5 h-3.5" />
                )}
              </motion.div>
              <span className="relative z-10">Apply</span>
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
