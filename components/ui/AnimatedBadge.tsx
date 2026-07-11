"use client";

import { motion, AnimatePresence } from "framer-motion";
import { EASING, badgeBounce } from "@/lib/animations";

interface AnimatedBadgeProps {
  children: React.ReactNode;
  variant?: "default" | "primary" | "accent" | "success" | "warning" | "danger";
  size?: "sm" | "md" | "lg";
  dot?: boolean;
  pulse?: boolean;
  glow?: boolean;
  count?: number;
  maxCount?: number;
  className?: string;
  animateOnChange?: boolean;
}

const VARIANT_STYLES = {
  default: "bg-surface text-text-secondary border border-border",
  primary: "bg-primary/10 text-primary border border-primary/20",
  accent: "bg-accent/10 text-accent border border-accent/20",
  success: "bg-success/10 text-success border border-success/20",
  warning: "bg-warning/10 text-warning border border-warning/20",
  danger: "bg-danger/10 text-danger border border-danger/20",
};

const SIZE_STYLES = {
  sm: "px-1.5 py-0.5 text-[10px]",
  md: "px-2 py-1 text-xs",
  lg: "px-3 py-1.5 text-sm",
};

const DOT_COLORS = {
  default: "bg-text-secondary",
  primary: "bg-primary",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/**
 * Animated badge with various visual states.
 *
 * Usage:
 * ```tsx
 * <AnimatedBadge variant="primary" pulse>New</AnimatedBadge>
 * <AnimatedBadge count={5} maxCount={99} />
 * <AnimatedBadge dot variant="success">Online</AnimatedBadge>
 * ```
 */
export function AnimatedBadge({
  children,
  variant = "default",
  size = "sm",
  dot = false,
  pulse = false,
  glow = false,
  count,
  maxCount = 99,
  className = "",
  animateOnChange = false,
}: AnimatedBadgeProps) {
  const variantStyle = VARIANT_STYLES[variant];
  const sizeStyle = SIZE_STYLES[size];
  const dotColor = DOT_COLORS[variant];

  // Count badge (no children, just number)
  if (count !== undefined && !children) {
    if (count <= 0) return null;
    const display = count > maxCount ? `${maxCount}+` : count;

    return (
      <motion.span
        variants={badgeBounce}
        initial="initial"
        animate="animate"
        className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[10px] font-bold leading-none ${className}`}
      >
        {display}
      </motion.span>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={String(children)}
        initial={animateOnChange ? { scale: 0.8, opacity: 0 } : undefined}
        animate={{
          scale: 1,
          opacity: 1,
          ...(glow ? {
            boxShadow: [
              "0 0 6px rgba(124,58,237,0.2)",
              "0 0 12px rgba(124,58,237,0.4)",
              "0 0 6px rgba(124,58,237,0.2)",
            ],
          } : {}),
        }}
        exit={animateOnChange ? { scale: 0.8, opacity: 0 } : undefined}
        transition={{ duration: 0.3, ease: EASING.springy }}
        className={`inline-flex items-center gap-1.5 font-bold rounded-full ${variantStyle} ${sizeStyle} ${className}`}
      >
        {dot && (
          <span className={`w-1.5 h-1.5 rounded-full ${dotColor} ${pulse ? "animate-pulse" : ""}`} />
        )}
        {pulse && !dot && (
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
        )}
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

/**
 * Status dot indicator — useful for live statuses
 */
export function StatusDot({
  status,
  pulse = true,
  className = "",
}: {
  status: "online" | "offline" | "away" | "busy";
  pulse?: boolean;
  className?: string;
}) {
  const colorMap = {
    online: "bg-success",
    offline: "bg-text-quaternary",
    away: "bg-warning",
    busy: "bg-danger",
  };

  return (
    <span className={`relative inline-flex items-center justify-center ${className}`}>
      <span
        className={`w-2 h-2 rounded-full ${colorMap[status]}`}
      />
      {pulse && (
        <span
          className={`absolute inset-0 w-2 h-2 rounded-full ${colorMap[status]} animate-ping opacity-50`}
        />
      )}
    </span>
  );
}
