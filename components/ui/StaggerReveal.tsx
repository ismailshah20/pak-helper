"use client";

import { motion } from "framer-motion";
import { staggerContainer, staggerItem, staggerScale, EASING } from "@/lib/animations";

interface StaggerRevealProps {
  children: React.ReactNode;
  delay?: number;
  staggerDelay?: number;
  className?: string;
  variant?: "fade" | "scale";
}

/**
 * Staggered animation container — children reveal one by one.
 * Each child gets wrapped with staggered fade+slide-up.
 *
 * Usage:
 * ```tsx
 * <StaggerReveal>
 *   <div>Item 1</div>
 *   <div>Item 2</div>
 *   <div>Item 3</div>
 * </StaggerReveal>
 *
 * // With scale variant
 * <StaggerReveal variant="scale" staggerDelay={0.08}>
 *   ...
 * </StaggerReveal>
 * ```
 */
export function StaggerReveal({
  children,
  delay = 0.1,
  staggerDelay = 0.05,
  className = "",
  variant = "fade",
}: StaggerRevealProps) {
  const variants = variant === "scale" ? staggerScale : staggerItem;

  return (
    <motion.div
      variants={{
        ...staggerContainer,
        visible: {
          ...staggerContainer.visible,
          transition: {
            staggerChildren: staggerDelay,
            delayChildren: delay,
          },
        },
      }}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-50px" }}
      className={className}
    >
      {Array.isArray(children)
        ? children.map((child, i) => (
            <motion.div key={i} variants={variants}>
              {child}
            </motion.div>
          ))
        : <motion.div variants={variants}>{children}</motion.div>}
    </motion.div>
  );
}

/**
 * Simple fade-up reveal for a single element
 */
export function FadeUp({
  children,
  delay = 0,
  duration = 0.5,
  className = "",
  once = true,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
  once?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, margin: "-50px" }}
      transition={{ duration, ease: EASING.premium, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scale-in reveal
 */
export function ScaleReveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.4, ease: EASING.springy, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
