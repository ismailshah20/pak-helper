"use client";

import { useAnimatedCounter, EASING } from "@/lib/animations";
import { motion } from "framer-motion";

interface AnimatedCounterProps {
  target: number;
  duration?: number;
  delay?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
  label?: string;
  icon?: React.ReactNode;
}

/**
 * Animated counter that counts from 0 to target when scrolled into view.
 *
 * Usage:
 * ```tsx
 * <AnimatedCounter target={15000} prefix="+" suffix=" users" />
 * ```
 */
export function AnimatedCounter({
  target,
  duration = 1.5,
  delay = 0,
  prefix = "",
  suffix = "",
  decimals = 0,
  className = "",
  label,
  icon,
}: AnimatedCounterProps) {
  const count = useAnimatedCounter(target, duration, delay);

  const formatted = count.toLocaleString("en-PK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, ease: EASING.premium }}
      className={className}
    >
      {icon && (
        <div className="mb-2 flex justify-center">{icon}</div>
      )}
      <div className="flex items-baseline justify-center gap-0.5">
        {prefix && (
          <span className="text-lg font-semibold text-primary/80">{prefix}</span>
        )}
        <span className="tabular-nums font-bold tracking-tight">
          {formatted}
        </span>
        {suffix && (
          <span className="text-lg font-semibold text-text-secondary">{suffix}</span>
        )}
      </div>
      {label && (
        <p className="mt-1 text-sm text-text-secondary text-center">{label}</p>
      )}
    </motion.div>
  );
}

/**
 * Animated stat card with counter
 */
export function StatCard({
  target,
  label,
  icon,
  prefix = "",
  suffix = "",
  className = "",
}: AnimatedCounterProps & { className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, ease: EASING.premium }}
      className={`rounded-2xl border border-border bg-surface/60 backdrop-blur-xl p-6 text-center ${className}`}
    >
      {icon && (
        <div className="mb-3 flex justify-center">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            {icon}
          </div>
        </div>
      )}
      <AnimatedCounter
        target={target}
        prefix={prefix}
        suffix={suffix}
        className="text-3xl"
      />
      {label && (
        <p className="mt-2 text-xs text-text-secondary font-medium uppercase tracking-wider">
          {label}
        </p>
      )}
    </motion.div>
  );
}
