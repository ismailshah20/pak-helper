"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Search, WifiOff, Inbox, FileSearch, FileText, Briefcase,
  Terminal, Sparkles, Bookmark, CheckCircle2,
  Lightbulb, Bot, ArrowRight,
  type LucideIcon,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface EmptyStateAction {
  label: string;
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
  variant?: "primary" | "secondary";
}

export interface EmptyStateProps {
  /** Main title */
  title: string;
  /** Subtitle / description */
  description?: string;
  /** Context variant — determines the illustration and colors */
  variant?:
    | "search"        // No search results
    | "inbox"         // Nothing here yet
    | "error"         // Something went wrong
    | "offline"       // No internet
    | "empty"         // Empty state (default)
    | "success"       // All done
    | "bookmark"      // Saved items empty
    | "terminal"      // Terminal/logs empty
    | "jobs"          // No jobs found
    | "applications"  // No applications
    | "documents"     // No documents
    | "reviews";      // No reviews
  /** Primary action button */
  action?: EmptyStateAction;
  /** Secondary action button */
  secondaryAction?: EmptyStateAction;
  /** Optional size */
  size?: "sm" | "md" | "lg";
  /** Additional text/context shown below the description */
  hint?: string;
  /** Helpful tip */
  tip?: string;
  /** AI assistant suggestion */
  aiSuggestion?: {
    label: string;
    onClick: () => void;
    icon?: LucideIcon;
  };
  /** Override icon */
  icon?: LucideIcon;
  /** Custom class */
  className?: string;
}

// ─── Variant configs ────────────────────────────────────────────────────────

interface VariantConfig {
  icon: LucideIcon;
  gradient: string;
  borderColor: string;
  bgGradient: string;
  accentColor: string;
  accentText: string;
  decorColor: string;
  svgIllustration: (accent: string) => React.ReactNode;
}

// ── Shared floating animation wrapper for SVGs ─────────────────────────────
function FloatWrapper({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <motion.g
      animate={{ y: [0, -4, 0] }}
      transition={{ duration: 3 + delay, repeat: Infinity, ease: "easeInOut", delay }}
    >
      {children}
    </motion.g>
  );
}

// ── SVG Illustrations (each with floating elements) ────────────────────────

function SearchIllustration(accent: string) {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <FloatWrapper>
        <circle cx="48" cy="35" r="20" stroke={accent} strokeWidth="2.5" strokeDasharray="4 3" fill="none" />
        <circle cx="48" cy="35" r="14" stroke={accent} strokeWidth="2" fill={`${accent}15`} />
      </FloatWrapper>
      <line x1="62" y1="49" x2="74" y2="61" stroke={accent} strokeWidth="3" strokeLinecap="round" />
      <motion.circle
        cx="48" cy="35" r="6" fill={accent}
        animate={{ scale: [1, 1.2, 1], opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
      />
      <FloatWrapper delay={0.5}>
        <line x1="20" y1="65" x2="100" y2="65" stroke={`${accent}20`} strokeWidth="1" strokeDasharray="3 3" />
        <circle cx="30" cy="65" r="2" fill={`${accent}30`} />
        <circle cx="70" cy="65" r="2" fill={`${accent}30`} />
        <circle cx="95" cy="65" r="2" fill={`${accent}30`} />
      </FloatWrapper>
      {/* Floating dots */}
      <motion.circle cx="20" cy="20" r="1.5" fill={`${accent}40`} animate={{ y: [-3, 3, -3] }} transition={{ duration: 2.5, repeat: Infinity, delay: 0.2 }} />
      <motion.circle cx="100" cy="25" r="1.5" fill={`${accent}30`} animate={{ y: [3, -3, 3] }} transition={{ duration: 3, repeat: Infinity, delay: 0.7 }} />
    </svg>
  );
}

function InboxIllustration(accent: string) {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <FloatWrapper>
        <rect x="15" y="20" width="90" height="55" rx="10" stroke={accent} strokeWidth="2" fill={`${accent}08`} />
        <rect x="25" y="30" width="70" height="30" rx="6" stroke={`${accent}30`} strokeWidth="1.5" fill={`${accent}10`} />
      </FloatWrapper>
      <motion.path d="M60 35 L60 55" stroke={accent} strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, delay: 0.3, repeat: Infinity, repeatDelay: 3 }} />
      <motion.path d="M50 45 L60 55 L70 45" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.8, delay: 0.8, repeat: Infinity, repeatDelay: 3 }} />
      <FloatWrapper delay={0.3}>
        <motion.circle cx="60" cy="28" r="3" fill={accent} animate={{ y: [-2, 2, -2] }} transition={{ duration: 2, repeat: Infinity }} />
      </FloatWrapper>
      <motion.circle cx="18" cy="18" r="2" fill={`${accent}30`} animate={{ y: [-2, 2, -2] }} transition={{ duration: 2.5, repeat: Infinity }} />
      <motion.circle cx="102" cy="22" r="2" fill={`${accent}25`} animate={{ y: [2, -2, 2] }} transition={{ duration: 3, repeat: Infinity, delay: 0.5 }} />
    </svg>
  );
}

function EmptyIllustration(accent: string) {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <FloatWrapper>
        <rect x="15" y="18" width="90" height="52" rx="12" stroke={accent} strokeWidth="1.5" fill={`${accent}06`} />
      </FloatWrapper>
      {[35, 48, 61].map((y, i) => (
        <motion.rect
          key={i} x="28" y={y} width="64" height="4" rx="2"
          fill={`${accent}20`}
          initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.4, delay: 0.2 + i * 0.1, repeat: Infinity, repeatDelay: 4, repeatType: "reverse" }}
        />
      ))}
      <FloatWrapper delay={0.2}>
        <motion.circle cx="60" cy="16" r="5" fill={accent} animate={{ y: [-2, 2, -2] }} transition={{ duration: 3, repeat: Infinity }} />
      </FloatWrapper>
      <motion.circle cx="25" cy="14" r="1.5" fill={`${accent}25`} animate={{ opacity: [0.2, 0.6, 0.2] }} transition={{ duration: 2, repeat: Infinity }} />
      <motion.circle cx="95" cy="16" r="1.5" fill={`${accent}20`} animate={{ opacity: [0.3, 0.7, 0.3] }} transition={{ duration: 2.5, repeat: Infinity, delay: 0.3 }} />
    </svg>
  );
}

function OfflineIllustration(accent: string) {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <FloatWrapper>
        <motion.circle cx="42" cy="32" r="16" stroke={accent} strokeWidth="2" fill={`${accent}10`}
          animate={{ r: [16, 14, 16] }} transition={{ duration: 3, repeat: Infinity }} />
      </FloatWrapper>
      <motion.circle cx="58" cy="45" r="12" stroke={accent} strokeWidth="2" fill="none" strokeDasharray="3 3"
        animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 2, repeat: Infinity }} />
      <FloatWrapper delay={0.4}>
        <path d="M30 55 Q60 65 90 55" stroke={accent} strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M35 60 Q60 68 85 60" stroke={`${accent}40`} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeDasharray="3 3" />
      </FloatWrapper>
      <motion.line x1="72" y1="28" x2="98" y2="54" stroke={accent} strokeWidth="2.5" strokeLinecap="round"
        animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }} />
      <motion.line x1="98" y1="28" x2="72" y2="54" stroke={accent} strokeWidth="2.5" strokeLinecap="round"
        animate={{ opacity: [1, 0.5, 1] }} transition={{ duration: 1.5, repeat: Infinity }} />
      <motion.circle cx="85" cy="41" r="3" fill={accent} animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 1.5, repeat: Infinity }} />
    </svg>
  );
}

function SuccessIllustration(accent: string) {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <motion.circle cx="60" cy="38" r="22" stroke={accent} strokeWidth="2" fill={`${accent}10`}
        initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 15 }} />
      <FloatWrapper>
        <motion.path d="M48 38 L56 46 L72 30" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: 0.3, repeat: Infinity, repeatDelay: 4 }} />
      </FloatWrapper>
      {[20, 35, 50, 65, 80].map((x, i) => (
        <motion.circle key={i} cx={x} cy="68" r="2" fill={accent}
          initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.6 + i * 0.08 }}
        />
      ))}
      {/* Burst dots */}
      <motion.circle cx="40" cy="20" r="1.5" fill={`${accent}50`} animate={{ scale: [0, 1.5, 0], opacity: [0, 1, 0] }} transition={{ duration: 2, repeat: Infinity, delay: 0.5 }} />
      <motion.circle cx="80" cy="18" r="1.5" fill={`${accent}40`} animate={{ scale: [0, 1.5, 0], opacity: [0, 1, 0] }} transition={{ duration: 2.2, repeat: Infinity, delay: 1 }} />
    </svg>
  );
}

function JobsIllustration(accent: string) {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <FloatWrapper>
        <rect x="20" y="18" width="80" height="50" rx="8" stroke={accent} strokeWidth="1.5" fill={`${accent}06`} />
      </FloatWrapper>
      <line x1="20" y1="32" x2="100" y2="32" stroke={`${accent}20`} strokeWidth="1" />
      <motion.rect x="32" y="25" width="20" height="4" rx="2" fill={accent} animate={{ width: [20, 16, 20] }} transition={{ duration: 2, repeat: Infinity }} />
      <rect x="28" y="40" width="64" height="3" rx="1.5" fill={`${accent}15`} />
      <rect x="28" y="48" width="48" height="3" rx="1.5" fill={`${accent}12`} />
      <rect x="28" y="56" width="36" height="3" rx="1.5" fill={`${accent}10`} />
      <FloatWrapper delay={0.3}>
        <motion.circle cx="88" cy="22" r="4" fill={accent} animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 1.5, repeat: Infinity }} />
      </FloatWrapper>
    </svg>
  );
}

function ApplicationsIllustration(accent: string) {
  return (
    <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <FloatWrapper>
        <rect x="18" y="15" width="84" height="54" rx="10" stroke={accent} strokeWidth="1.5" fill={`${accent}06`} />
      </FloatWrapper>
      <rect x="30" y="24" width="60" height="3" rx="1.5" fill={`${accent}20`} />
      <rect x="30" y="32" width="40" height="2" rx="1" fill={`${accent}12`} />
      <motion.rect x="30" y="42" width="52" height="12" rx="4" stroke={accent} strokeWidth="1" fill={`${accent}10`}
        animate={{ y: [0, -2, 0] }} transition={{ duration: 3, repeat: Infinity }} />
      <motion.path d="M48 47 L56 51 L64 45" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, delay: 0.5, repeat: Infinity, repeatDelay: 3 }} />
    </svg>
  );
}

const VARIANT_CONFIGS: Record<string, VariantConfig> = {
  search: {
    icon: Search, gradient: "from-teal-500/20 to-emerald-500/10",
    borderColor: "border-teal-500/20", bgGradient: "from-teal-950/30 to-navy-950/60",
    accentColor: "teal", accentText: "text-teal-400", decorColor: "#14B8A6",
    svgIllustration: SearchIllustration,
  },
  inbox: {
    icon: Inbox, gradient: "from-blue-500/20 to-indigo-500/10",
    borderColor: "border-blue-500/20", bgGradient: "from-blue-950/30 to-navy-950/60",
    accentColor: "blue", accentText: "text-blue-400", decorColor: "#3B82F6",
    svgIllustration: InboxIllustration,
  },
  error: {
    icon: Search, gradient: "from-rose-500/20 to-orange-500/10",
    borderColor: "border-rose-500/20", bgGradient: "from-rose-950/30 to-navy-950/60",
    accentColor: "rose", accentText: "text-rose-400", decorColor: "#F43F5E",
    svgIllustration: EmptyIllustration,
  },
  offline: {
    icon: WifiOff, gradient: "from-amber-500/20 to-orange-500/10",
    borderColor: "border-amber-500/20", bgGradient: "from-amber-950/30 to-navy-950/60",
    accentColor: "amber", accentText: "text-amber-400", decorColor: "#F59E0B",
    svgIllustration: OfflineIllustration,
  },
  empty: {
    icon: FileSearch, gradient: "from-slate-500/20 to-slate-400/10",
    borderColor: "border-slate-500/20", bgGradient: "from-slate-950/30 to-navy-950/60",
    accentColor: "slate", accentText: "text-slate-400", decorColor: "#94A3B8",
    svgIllustration: EmptyIllustration,
  },
  success: {
    icon: CheckCircle2, gradient: "from-emerald-500/20 to-teal-500/10",
    borderColor: "border-emerald-500/20", bgGradient: "from-emerald-950/30 to-navy-950/60",
    accentColor: "emerald", accentText: "text-emerald-400", decorColor: "#10B981",
    svgIllustration: SuccessIllustration,
  },
  bookmark: {
    icon: Bookmark, gradient: "from-rose-500/20 to-pink-500/10",
    borderColor: "border-rose-500/20", bgGradient: "from-rose-950/30 to-navy-950/60",
    accentColor: "rose", accentText: "text-rose-400", decorColor: "#F43F5E",
    svgIllustration: InboxIllustration,
  },
  terminal: {
    icon: Terminal, gradient: "from-slate-500/20 to-slate-400/10",
    borderColor: "border-slate-500/20", bgGradient: "from-slate-950/30 to-navy-950/60",
    accentColor: "slate", accentText: "text-slate-400", decorColor: "#64748B",
    svgIllustration: EmptyIllustration,
  },
  jobs: {
    icon: Briefcase, gradient: "from-emerald-500/20 to-teal-500/10",
    borderColor: "border-emerald-500/20", bgGradient: "from-emerald-950/30 to-navy-950/60",
    accentColor: "emerald", accentText: "text-emerald-400", decorColor: "#10B981",
    svgIllustration: JobsIllustration,
  },
  applications: {
    icon: Briefcase, gradient: "from-blue-500/20 to-indigo-500/10",
    borderColor: "border-blue-500/20", bgGradient: "from-blue-950/30 to-navy-950/60",
    accentColor: "blue", accentText: "text-blue-400", decorColor: "#3B82F6",
    svgIllustration: ApplicationsIllustration,
  },
  documents: {
    icon: FileText, gradient: "from-amber-500/20 to-orange-500/10",
    borderColor: "border-amber-500/20", bgGradient: "from-amber-950/30 to-navy-950/60",
    accentColor: "amber", accentText: "text-amber-400", decorColor: "#F59E0B",
    svgIllustration: InboxIllustration,
  },
  reviews: {
    icon: FileText, gradient: "from-purple-500/20 to-violet-500/10",
    borderColor: "border-purple-500/20", bgGradient: "from-purple-950/30 to-navy-950/60",
    accentColor: "purple", accentText: "text-purple-400", decorColor: "#A855F7",
    svgIllustration: EmptyIllustration,
  },
};

// ─── Action Button ───────────────────────────────────────────────────────────

function ActionButton({
  action,
  accent,
}: {
  action: EmptyStateAction;
  accent: string;
}) {
  const Icon = action.icon;
  const isPrimary = action.variant !== "secondary";

  const PRIMARY_STYLES: Record<string, string> = {
    teal: "bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white shadow-lg shadow-teal-600/25",
    blue: "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20",
    rose: "bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20",
    amber: "bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/20",
    emerald: "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20",
    purple: "bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-600/20",
    slate: "bg-slate-600 hover:bg-slate-500 text-white shadow-lg shadow-slate-600/20",
    default: "bg-teal-600 hover:bg-teal-500 text-white shadow-lg shadow-teal-600/20",
  };

  const baseClasses =
    "inline-flex items-center justify-center gap-2 text-xs font-bold px-5 py-2.5 rounded-xl transition-all active:scale-[0.97]";

  const primaryClasses = isPrimary
    ? `${baseClasses} ${PRIMARY_STYLES[accent] || PRIMARY_STYLES.default}`
    : `${baseClasses} border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.06]`;

  const button = (
    <motion.button
      type="button"
      onClick={action.onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      className={primaryClasses}
    >
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {action.label}
    </motion.button>
  );

  if (action.href) {
    return <Link href={action.href}>{button}</Link>;
  }
  return button;
}

// ─── EmptyState ──────────────────────────────────────────────────────────────

export function EmptyState({
  title,
  description,
  variant = "empty",
  action,
  secondaryAction,
  size = "md",
  hint,
  tip,
  aiSuggestion,
  icon: overrideIcon,
  className = "",
}: EmptyStateProps) {
  const config = VARIANT_CONFIGS[variant] || VARIANT_CONFIGS.empty;
  const Icon = overrideIcon || config.icon;
  const accent = config.accentColor;
  const [tipVisible, setTipVisible] = useState(true);

  const sizeClasses = {
    sm: {
      wrapper: "p-6",
      iconBox: "w-14 h-14",
      iconSize: "w-7 h-7",
      title: "text-sm",
      desc: "text-xs",
      svgSize: "w-24 h-20",
      tipSize: "text-[10px]",
    },
    md: {
      wrapper: "p-8 sm:p-10",
      iconBox: "w-16 h-16",
      iconSize: "w-8 h-8",
      title: "text-base sm:text-lg",
      desc: "text-sm",
      svgSize: "w-28 h-24",
      tipSize: "text-[11px]",
    },
    lg: {
      wrapper: "p-10 sm:p-12",
      iconBox: "w-20 h-20",
      iconSize: "w-10 h-10",
      title: "text-lg sm:text-xl",
      desc: "text-sm sm:text-base",
      svgSize: "w-32 h-28",
      tipSize: "text-xs",
    },
  };

  const s = sizeClasses[size];
  const AiIcon = aiSuggestion?.icon || Bot;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: "spring",
        stiffness: 200,
        damping: 20,
        mass: 1,
      }}
      className={`relative overflow-hidden rounded-2xl border ${config.borderColor} bg-gradient-to-br ${config.bgGradient} backdrop-blur-xl ${s.wrapper} ${className}`}
    >
      {/* Decorative gradient blobs */}
      <div
        className={`absolute -top-20 -right-20 w-40 h-40 rounded-full bg-gradient-to-br ${config.gradient} blur-3xl pointer-events-none`}
      />
      <div
        className={`absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-gradient-to-br ${config.gradient} blur-3xl pointer-events-none`}
      />
      {/* Center glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full bg-gradient-to-br from-white/[0.02] to-transparent blur-3xl pointer-events-none" />

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.015]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center">
        {/* SVG Illustration */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.05 }}
          className={s.svgSize}
        >
          {config.svgIllustration(config.decorColor)}
        </motion.div>

        {/* Icon circle */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
          className={`${s.iconBox} rounded-full bg-gradient-to-br ${config.gradient} border ${config.borderColor} flex items-center justify-center mb-4`}
        >
          <Icon className={`${s.iconSize} ${config.accentText}`} />
        </motion.div>

        {/* Title */}
        <motion.h3
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.3 }}
          className={`${s.title} font-extrabold text-white leading-tight`}
        >
          {title}
        </motion.h3>

        {/* Description */}
        {description && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.3 }}
            className={`${s.desc} text-slate-400 mt-1.5 max-w-sm leading-relaxed`}
          >
            {description}
          </motion.p>
        )}

        {/* Hint */}
        {hint && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.3 }}
            className="text-[10px] text-slate-600 mt-2 max-w-xs font-mono"
          >
            {hint}
          </motion.p>
        )}

        {/* Helpful Tip */}
        {tip && tipVisible && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.3 }}
            className={`flex items-start gap-2 mt-4 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/10 to-amber-500/5 border border-amber-500/15 text-left max-w-xs w-full`}
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className={`${s.tipSize} text-amber-300/90 leading-relaxed`}>
                {tip}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTipVisible(false)}
              className="shrink-0 w-4 h-4 flex items-center justify-center rounded text-amber-400/40 hover:text-amber-300 hover:bg-amber-500/10 transition-all"
              aria-label="Dismiss tip"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </motion.div>
        )}

        {/* AI Assistant Suggestion */}
        {aiSuggestion && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.35, duration: 0.3 }}
            className="flex items-center gap-2 mt-4 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500/10 to-emerald-500/5 border border-teal-500/15 w-full max-w-xs cursor-pointer group"
            onClick={aiSuggestion.onClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aiSuggestion.onClick(); } }}
          >
            <motion.div
              className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center shadow-lg shadow-teal-500/20 shrink-0"
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            >
              <AiIcon className="w-3.5 h-3.5 text-white" />
            </motion.div>
            <div className="flex-1 min-w-0 text-left">
              <p className={`${s.tipSize} font-semibold text-teal-300 group-hover:text-teal-200 transition-colors`}>
                {aiSuggestion.label}
              </p>
            </div>
            <motion.div
              className="shrink-0 w-5 h-5 flex items-center justify-center"
              animate={{ x: [0, 3, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            >
              <ArrowRight className="w-3.5 h-3.5 text-teal-400" />
            </motion.div>
          </motion.div>
        )}

        {/* Actions */}
        {(action || secondaryAction) && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.3 }}
            className="flex items-center gap-3 mt-5"
          >
            {action && <ActionButton action={action} accent={accent} />}
            {secondaryAction && (
              <ActionButton action={secondaryAction} accent={accent} />
            )}
          </motion.div>
        )}
      </div>

      {/* Floating ambient particles */}
      <motion.div
        className="absolute top-8 right-12 w-1.5 h-1.5 rounded-full pointer-events-none"
        style={{ backgroundColor: config.decorColor }}
        animate={{ y: [-6, 6, -6], opacity: [0.1, 0.4, 0.1] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute bottom-12 left-10 w-1 h-1 rounded-full pointer-events-none"
        style={{ backgroundColor: config.decorColor }}
        animate={{ y: [4, -4, 4], opacity: [0.15, 0.5, 0.15] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
      />
      <motion.div
        className="absolute top-1/3 left-8 w-2 h-2 rounded-full pointer-events-none"
        style={{ backgroundColor: config.decorColor }}
        animate={{ y: [-3, 5, -3], opacity: [0.08, 0.3, 0.08] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
      />
    </motion.div>
  );
}
