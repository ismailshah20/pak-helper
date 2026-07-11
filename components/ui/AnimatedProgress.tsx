"use client";

import { motion } from "framer-motion";
import { EASING } from "@/lib/animations";

interface AnimatedProgressProps {
  value: number;
  max?: number;
  label?: string;
  showPercentage?: boolean;
  size?: "sm" | "md" | "lg";
  color?: "primary" | "accent" | "success" | "warning" | "danger";
  animated?: boolean;
  indeterminate?: boolean;
  className?: string;
  barClassName?: string;
}

const SIZE_STYLES = {
  sm: "h-1",
  md: "h-2",
  lg: "h-3",
};

const COLOR_STYLES = {
  primary: "bg-gradient-to-r from-primary to-primary-hover",
  accent: "bg-gradient-to-r from-accent to-accent-hover",
  success: "bg-gradient-to-r from-success to-emerald-400",
  warning: "bg-gradient-to-r from-warning to-amber-400",
  danger: "bg-gradient-to-r from-danger to-rose-400",
};

/**
 * Animated progress bar with optional label and percentage.
 *
 * Usage:
 * ```tsx
 * <AnimatedProgress value={75} label="Completion" showPercentage />
 * <AnimatedProgress indeterminate label="Loading..." />
 * ```
 */
export function AnimatedProgress({
  value,
  max = 100,
  label,
  showPercentage = false,
  size = "md",
  color = "primary",
  animated = true,
  indeterminate = false,
  className = "",
  barClassName = "",
}: AnimatedProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);
  const sizeClass = SIZE_STYLES[size];
  const colorClass = COLOR_STYLES[color];

  return (
    <div className={`w-full ${className}`}>
      {/* Label row */}
      {(label || showPercentage) && (
        <div className="flex items-center justify-between mb-1.5">
          {label && (
            <span className="text-xs font-semibold text-text-secondary">
              {label}
            </span>
          )}
          {showPercentage && (
            <motion.span
              key={Math.round(percentage)}
              initial={animated ? { opacity: 0 } : undefined}
              animate={{ opacity: 1 }}
              className="text-xs font-bold tabular-nums text-text-secondary"
            >
              {Math.round(percentage)}%
            </motion.span>
          )}
        </div>
      )}

      {/* Track */}
      <div className={`w-full rounded-full bg-white/[0.06] overflow-hidden ${sizeClass}`}>
        {indeterminate ? (
          <motion.div
            className={`h-full rounded-full ${colorClass} ${barClassName}`}
            animate={{
              x: ["-100%", "200%"],
              transition: { duration: 1.5, repeat: Infinity, ease: "easeInOut" },
            }}
            style={{ width: "40%" }}
          />
        ) : (
          <motion.div
            className={`h-full rounded-full ${colorClass} ${barClassName}`}
            initial={animated ? { width: "0%" } : { width: `${percentage}%` }}
            whileInView={animated ? { width: `${percentage}%` } : undefined}
            viewport={animated ? { once: true } : undefined}
            transition={{ duration: 0.8, ease: EASING.premium, delay: 0.2 }}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Multiple progress bars stacked (e.g. for skills)
 */
export function SkillBar({
  label,
  value,
  color = "primary",
  className = "",
}: {
  label: string;
  value: number;
  color?: AnimatedProgressProps["color"];
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-white">{label}</span>
        <span className="text-xs font-bold tabular-nums text-text-secondary">
          {value}%
        </span>
      </div>
      <AnimatedProgress value={value} size="sm" color={color} barClassName="shadow-glow" />
    </div>
  );
}

/**
 * Circular progress indicator
 */
export function CircularProgress({
  value,
  size = 80,
  strokeWidth = 6,
  color = "primary",
  label,
  className = "",
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: AnimatedProgressProps["color"];
  label?: string;
  className?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  const strokeColor =
    color === "primary"
      ? "#7C3AED"
      : color === "accent"
        ? "#2DD4BF"
        : color === "success"
          ? "#34D399"
          : color === "warning"
            ? "#FBBF24"
            : "#F87171";

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
        />
        {/* Progress */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          whileInView={{ strokeDashoffset: offset }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: EASING.premium, delay: 0.3 }}
        />
      </svg>
      <motion.span
        initial={{ opacity: 0, scale: 0 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.8, type: "spring", stiffness: 200 }}
        className="text-xl font-black text-white mt-1"
        style={{ marginTop: -size / 2 + 8, marginBottom: size / 2 - 8 }}
      >
        {Math.round(value)}%
      </motion.span>
      {label && (
        <p className="text-xs text-text-secondary mt-1">{label}</p>
      )}
    </div>
  );
}
