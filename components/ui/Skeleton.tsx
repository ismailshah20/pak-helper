/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Premium Loading Components
 *
 * AI thinking · Skeletons · Animated gradients · Typing · Streaming
 * Shimmer · Progress rings · All beautiful.
 * ═══════════════════════════════════════════════════════════════════════════════
 */

"use client";

import { motion } from "framer-motion";

// ─── Utils ───────────────────────────────────────────────────────────────────

function staggeredDelay(index: number, base = 0.08): number {
  return index * base;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BASE SKELETON
// ═══════════════════════════════════════════════════════════════════════════════

interface SkeletonProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: string;
  delay?: number;
  shape?: "rect" | "circle" | "text" | "chip";
}

const SHAPE_CLASSES: Record<string, string> = {
  rect: "rounded-xl",
  circle: "rounded-full",
  text: "rounded-md h-4",
  chip: "rounded-full h-6 w-16",
};

export function Skeleton({
  className = "",
  width,
  height,
  rounded,
  delay = 0,
  shape,
}: SkeletonProps) {
  const shapeClass = shape ? SHAPE_CLASSES[shape] || "" : "rounded-xl";
  return (
    <motion.div
      initial={{ opacity: 0.3 }}
      animate={{ opacity: [0.3, 0.7, 0.3] }}
      transition={{
        duration: 1.5,
        repeat: Infinity,
        ease: "easeInOut",
        delay: delay as number,
      }}
      className={`relative overflow-hidden bg-slate-800/70 ${shapeClass} ${className}`}
      style={{
        width: width ?? (shape === "circle" ? 40 : undefined),
        height: height ?? (shape === "circle" ? 40 : undefined),
        borderRadius: rounded,
      }}
    >
      {/* Shimmer sweep (CSS animation — framer-motion can't animate backgroundPosition) */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(110deg, transparent, rgba(255,255,255,0.04), rgba(255,255,255,0.06), rgba(255,255,255,0.04), transparent)",
          backgroundSize: "200% 100%",
          animation: `shimmer ${2}s linear infinite`,
          animationDelay: `${delay}s`,
        }}
      />
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SHIMMER BLOCK
// ═══════════════════════════════════════════════════════════════════════════════

export function ShimmerBlock({
  className = "",
  width,
  height,
  rounded = "rounded-xl",
}: {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden ${rounded} bg-slate-800/60 ${className}`}
      style={{ width, height }}
    >
      {/* Base shimmer */}
      <div className="absolute inset-0 shimmer-loading" />
      {/* Sweep overlay (CSS animation) */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(110deg, transparent, rgba(255,255,255,0.06), rgba(255,255,255,0.03), transparent)",
          backgroundSize: "200% 100%",
          animation: "shimmer 1.8s linear infinite",
        }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SKELETON TEXT LINES
// ═══════════════════════════════════════════════════════════════════════════════

export function SkeletonText({
  lines = 3,
  className = "",
  lastLineShort = true,
}: {
  lines?: number;
  className?: string;
  lastLineShort?: boolean;
}) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          shape="text"
          delay={staggeredDelay(i)}
          className={`${i === lines - 1 && lastLineShort ? "w-3/5" : "w-full"}`}
        />
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SKELETON CARD
// ═══════════════════════════════════════════════════════════════════════════════

export function SkeletonCard({
  className = "",
  lines = 4,
  hasIcon = true,
}: {
  className?: string;
  lines?: number;
  hasIcon?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-800/50 bg-gradient-to-br from-[#141A2E]/60 to-[#090B14]/30 backdrop-blur-sm p-5 ${className}`}
    >
      <div className="flex items-start gap-4">
        {hasIcon && (
          <Skeleton shape="circle" width={44} height={44} className="shrink-0" />
        )}
        <div className="flex-1 min-w-0 space-y-3">
          <Skeleton shape="text" width="55%" />
          <SkeletonText lines={lines} lastLineShort />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SKELETON LIST
// ═══════════════════════════════════════════════════════════════════════════════

export function SkeletonList({
  rows = 5,
  columns = 3,
  className = "",
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <motion.div
          key={rowIdx}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: staggeredDelay(rowIdx, 0.03) }}
          className="flex items-center gap-3 rounded-xl border border-slate-800/40 bg-gradient-to-br from-[#141A2E]/30 to-[#090B14]/20 p-4"
        >
          {Array.from({ length: columns }).map((_, colIdx) => (
            <Skeleton
              key={colIdx}
              delay={rowIdx * 0.05 + colIdx * 0.04}
              className={`h-4 ${colIdx === 0 ? "w-1/3" : colIdx === 1 ? "w-1/4" : "w-1/5"}`}
            />
          ))}
        </motion.div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE LOADER
// ═══════════════════════════════════════════════════════════════════════════════

export function PageLoader({
  title = "Loading...",
  className = "",
}: {
  title?: string;
  className?: string;
}) {
  return (
    <div className={`min-h-dvh bg-background ${className}`}>
      {/* Header skeleton */}
      <div className="sticky top-0 z-10 border-b border-slate-800/50 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center gap-3">
          <Skeleton shape="circle" width={36} height={36} />
          <div className="space-y-1.5 flex-1">
            <Skeleton shape="text" width="35%" className="h-3.5" />
            <Skeleton shape="text" width="20%" className="h-2.5" />
          </div>
        </div>
      </div>

      {/* Content skeleton */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Hero block */}
        <div className="rounded-2xl border border-slate-800/50 bg-gradient-to-br from-[#141A2E]/60 to-[#090B14]/30 p-8 space-y-5">
          <div className="flex items-center gap-4">
            <Skeleton shape="circle" width={64} height={64} delay={0.1} />
            <div className="flex-1 space-y-3">
              <Skeleton shape="text" width="60%" height={24} delay={0.15} />
              <Skeleton shape="text" width="40%" delay={0.2} />
              <Skeleton shape="text" width="75%" delay={0.25} />
            </div>
          </div>
        </div>

        {/* Card grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + staggeredDelay(i, 0.12) }}
            >
              <SkeletonCard lines={3} />
            </motion.div>
          ))}
        </div>

        {/* List skeleton */}
        <SkeletonList rows={4} columns={3} />

        {/* Bottom loading indicator */}
        <div className="flex items-center justify-center gap-2 pt-4">
          <motion.div
            className="w-1.5 h-1.5 rounded-full bg-teal-400"
            animate={{ scale: [1, 1.5, 1], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />
          <p className="text-xs text-slate-600 font-medium">{title}</p>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// IMAGE SKELETON
// ═══════════════════════════════════════════════════════════════════════════════

export function ImageSkeleton({
  className = "",
  aspectRatio = "16/9",
  label = "Loading image...",
}: {
  className?: string;
  aspectRatio?: string;
  label?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-gradient-to-br from-slate-800/50 to-slate-900/30 ${className}`}
      style={{ aspectRatio }}
    >
      {/* Animated content */}
      <motion.div
        className="absolute inset-0 flex flex-col items-center justify-center gap-3"
        initial={{ opacity: 0.3 }}
        animate={{ opacity: [0.3, 0.8, 0.3] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Icon with glow */}
        <div className="relative">
          <div className="w-10 h-10 rounded-xl bg-slate-700/50 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-slate-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z"
              />
            </svg>
          </div>
          <motion.div
            className="absolute -inset-2 rounded-xl bg-teal-500/5 blur-lg"
            animate={{ opacity: [0.3, 0.8, 0.3] }}
            transition={{ duration: 1.8, repeat: Infinity }}
          />
        </div>
        <span className="text-[11px] text-slate-600 font-medium">{label}</span>
      </motion.div>

      {/* Shimmer sweep (CSS animation) */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(110deg, transparent, rgba(255,255,255,0.04), rgba(255,255,255,0.02), transparent)",
          backgroundSize: "200% 100%",
          animation: "shimmer 2s linear infinite",
        }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// LOADING BUTTON
// ═══════════════════════════════════════════════════════════════════════════════

export function LoadingButton({
  className = "",
  width = 120,
  height = 40,
}: {
  className?: string;
  width?: number;
  height?: number;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-slate-800/60 ${className}`}
      style={{ width, height }}
    >
      {/* Shimmer (CSS animation) */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(110deg, transparent, rgba(255,255,255,0.06), rgba(255,255,255,0.03), transparent)",
          backgroundSize: "200% 100%",
          animation: "shimmer 1.8s linear infinite",
        }}
      />
      {/* Content */}
      <div className="absolute inset-0 flex items-center justify-center gap-2">
        <motion.div
          className="w-1.5 h-1.5 rounded-full bg-teal-400"
          animate={{ scale: [1, 1.4, 1], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        />
        <span className="text-[10px] text-slate-500 font-semibold">Loading</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// THINKING DOTS
// ═══════════════════════════════════════════════════════════════════════════════

export function ThinkingDots({
  className = "",
  size = "sm",
  label = "Thinking",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const dotSizes = { sm: "w-1.5 h-1.5", md: "w-2 h-2", lg: "w-2.5 h-2.5" };
  const dotClass = dotSizes[size];

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {label && (
        <motion.span
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="text-[11px] font-semibold text-teal-400"
        >
          {label}
        </motion.span>
      )}
      <div className="flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className={`${dotClass} rounded-full bg-teal-400/80`}
            animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
            transition={{
              duration: 0.6,
              repeat: Infinity,
              delay: i * 0.13,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// BRAIN LOADING — Premium AI thinking animation
// ═══════════════════════════════════════════════════════════════════════════════

export function BrainLoading({
  className = "",
  label = "AI is thinking...",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div className={`flex flex-col items-center gap-5 py-8 ${className}`}>
      {/* Outer neural ring */}
      <div className="relative">
        {/* Ring 1 */}
        <motion.div
          className="absolute -inset-6 rounded-full border border-teal-500/10"
          animate={{ rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        />
        {/* Ring 2 (counter-rotating) */}
        <motion.div
          className="absolute -inset-4 rounded-full border border-emerald-500/8"
          animate={{ rotate: -360 }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
        />
        {/* Glow pulse */}
        <motion.div
          className="absolute -inset-3 rounded-full bg-teal-500/8 blur-2xl"
          animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
        {/* Core icon */}
        <motion.div
          className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500 via-emerald-500 to-teal-600 flex items-center justify-center shadow-xl shadow-teal-500/25"
          animate={{ scale: [1, 1.04, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <svg
            className="w-7 h-7 text-white"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 4.5v15m0 0l-3-3m3 3l3-3"
            />
          </svg>
        </motion.div>
      </div>

      {/* Label */}
      <div className="flex items-center gap-1.5">
        <motion.span
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="text-xs font-semibold text-slate-400"
        >
          {label}
        </motion.span>
      </div>

      {/* Processing bar */}
      <div className="w-40 h-1 rounded-full bg-slate-800 overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-500"
          animate={{ x: ["-100%", "100%"] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
        />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PULSE DOT
// ═══════════════════════════════════════════════════════════════════════════════

export function PulseDot({
  className = "",
  color = "teal",
}: {
  className?: string;
  color?: "teal" | "emerald" | "amber" | "rose" | "blue" | "slate";
}) {
  const colorMap: Record<string, string> = {
    teal: "bg-teal-400",
    emerald: "bg-emerald-400",
    amber: "bg-amber-400",
    rose: "bg-rose-400",
    blue: "bg-blue-400",
    slate: "bg-slate-400",
  };

  const dotBg = colorMap[color] || colorMap.teal;

  return (
    <span className={`relative inline-flex ${className}`}>
      <span className={`w-2 h-2 rounded-full ${dotBg}`} />
      <span
        className={`absolute inset-0 w-2 h-2 rounded-full ${dotBg} animate-ping opacity-40`}
      />
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TYPING INDICATOR — Typing animation with cursor
// ═══════════════════════════════════════════════════════════════════════════════

export function TypingIndicator({
  className = "",
  dots = 3,
  label = "Typing",
  showCursor = true,
}: {
  className?: string;
  dots?: number;
  label?: string;
  showCursor?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {label && (
        <motion.span
          animate={{ opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 1.2, repeat: Infinity }}
          className="text-[11px] font-semibold text-slate-400"
        >
          {label}
        </motion.span>
      )}
      <div className="flex items-center gap-0.5">
        {Array.from({ length: dots }).map((_, i) => (
          <motion.span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-teal-400/70"
            animate={{
              y: [0, -4, 0],
              opacity: [0.4, 1, 0.4],
              scale: [1, 1.2, 1],
            }}
            transition={{
              duration: 0.8,
              repeat: Infinity,
              delay: i * 0.15,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>
      {showCursor && (
        <motion.span
          className="w-[2px] h-3.5 bg-teal-400/60 rounded-full"
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.6, repeat: Infinity }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STREAMING BAR — Animated streaming progress bar
// ═══════════════════════════════════════════════════════════════════════════════

export function StreamingBar({
  className = "",
  progress,
  height = 2,
  label,
  showPercentage = true,
}: {
  className?: string;
  /** 0–100. If undefined, shows indeterminate animation */
  progress?: number;
  height?: number;
  label?: string;
  showPercentage?: boolean;
}) {
  const isIndeterminate = progress === undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-500">{label}</span>
          {showPercentage && !isIndeterminate && (
            <motion.span
              key={Math.round(progress!)}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-[10px] font-bold text-teal-400"
            >
              {Math.round(progress!)}%
            </motion.span>
          )}
        </div>
      )}
      <div
        className="w-full rounded-full bg-slate-800/60 overflow-hidden"
        style={{ height }}
      >
        {isIndeterminate ? (
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-500"
            animate={{ x: ["-100%", "100%"] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            style={{ width: "50%" }}
          />
        ) : (
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-400"
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, Math.max(0, progress!))}%` }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROGRESS RING — Animated SVG progress ring
// ═══════════════════════════════════════════════════════════════════════════════

export function ProgressRing({
  className = "",
  progress,
  size = 64,
  strokeWidth = 4,
  label,
  sublabel,
  color = "teal",
}: {
  className?: string;
  /** 0–100. If undefined, shows indeterminate spinning */
  progress?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  color?: "teal" | "emerald" | "amber" | "rose" | "blue" | "violet";
}) {
  const isIndeterminate = progress === undefined;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = progress !== undefined ? Math.min(100, Math.max(0, progress)) : 0;

  const colorMap: Record<string, string> = {
    teal: "#14b8a6",
    emerald: "#34d399",
    amber: "#f59e0b",
    rose: "#fb7185",
    blue: "#60a5fa",
    violet: "#a78bfa",
  };

  const strokeColor = colorMap[color] || colorMap.teal;

  return (
    <div className={`flex flex-col items-center gap-2 ${className}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          className={`${isIndeterminate ? "animate-[spin_2s_linear_infinite]" : ""}`}
        >
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.1)"
            strokeWidth={strokeWidth}
          />
          {/* Progress circle */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={false}
            animate={{
              strokeDashoffset: isIndeterminate
                ? [circumference * 0.75, circumference * 0.25, circumference * 0.75]
                : circumference * (1 - clampedProgress / 100),
            }}
            transition={
              isIndeterminate
                ? { duration: 1.5, repeat: Infinity, ease: "linear" }
                : { duration: 0.6, ease: "easeOut" }
            }
            style={{ transformOrigin: "center" }}
          />
        </svg>

        {/* Center percentage */}
        {!isIndeterminate && (
          <motion.span
            key={Math.round(clampedProgress)}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white"
          >
            {Math.round(clampedProgress)}%
          </motion.span>
        )}

        {/* Indeterminate center glow */}
        {isIndeterminate && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            <div
              className="rounded-full opacity-25 blur-md"
              style={{
                width: size * 0.3,
                height: size * 0.3,
                backgroundColor: strokeColor,
              }}
            />
          </motion.div>
        )}
      </div>

      {(label || sublabel) && (
        <div className="text-center">
          {label && (
            <p className="text-xs font-semibold text-white">{label}</p>
          )}
          {sublabel && (
            <p className="text-[10px] text-slate-500 mt-0.5">{sublabel}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// AI CHIP — Status chip for AI thinking states
// ═══════════════════════════════════════════════════════════════════════════════

export function AIChip({
  className = "",
  status = "loading",
  label = "AI Processing",
}: {
  className?: string;
  status?: "loading" | "processing" | "completed" | "error" | "idle";
  label?: string;
}) {
  const statusConfig: Record<string, { dotColor: string; textColor: string; bgGlow: string }> = {
    loading: {
      dotColor: "bg-amber-400",
      textColor: "text-amber-300",
      bgGlow: "bg-amber-500/10 border-amber-500/20",
    },
    processing: {
      dotColor: "bg-teal-400",
      textColor: "text-teal-300",
      bgGlow: "bg-teal-500/10 border-teal-500/20",
    },
    completed: {
      dotColor: "bg-emerald-400",
      textColor: "text-emerald-300",
      bgGlow: "bg-emerald-500/10 border-emerald-500/20",
    },
    error: {
      dotColor: "bg-rose-400",
      textColor: "text-rose-300",
      bgGlow: "bg-rose-500/10 border-rose-500/20",
    },
    idle: {
      dotColor: "bg-slate-400",
      textColor: "text-slate-300",
      bgGlow: "bg-slate-500/10 border-slate-500/20",
    },
  };

  const cfg = statusConfig[status] || statusConfig.loading;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-semibold ${cfg.bgGlow} ${cfg.textColor} ${className}`}
    >
      {status === "loading" || status === "processing" ? (
        <motion.span
          className={`w-1.5 h-1.5 rounded-full ${cfg.dotColor}`}
          animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      ) : status === "completed" ? (
        <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : status === "error" ? (
        <svg className="w-3 h-3 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      ) : (
        <motion.span className={`w-1.5 h-1.5 rounded-full ${cfg.dotColor}`} />
      )}
      <span>{label}</span>
    </motion.div>
  );
}
