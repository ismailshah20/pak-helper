"use client";

import { motion } from "framer-motion";

interface FloatingElementProps {
  children: React.ReactNode;
  amplitude?: number;
  duration?: number;
  delay?: number;
  rotate?: boolean;
  rotateAmplitude?: number;
  className?: string;
  hoverAmplify?: boolean;
}

/**
 * Wraps children with a floating/bobbing animation.
 *
 * Usage:
 * ```tsx
 * <FloatingElement amplitude={15} duration={4}>
 *   <div>I'm floating!</div>
 * </FloatingElement>
 *
 * <FloatingElement rotate rotateAmplitude={5}>
 *   <div>I float and rotate!</div>
 * </FloatingElement>
 * ```
 */
export function FloatingElement({
  children,
  amplitude = 10,
  duration = 6,
  delay = 0,
  rotate = false,
  rotateAmplitude = 2,
  className = "",
  hoverAmplify = false,
}: FloatingElementProps) {
  return (
    <motion.div
      className={className}
      animate={{
        y: [0, -amplitude, 0],
        rotate: rotate ? [0, rotateAmplitude, -rotateAmplitude, 0] : 0,
      }}
      transition={{
        duration,
        repeat: Infinity,
        ease: [0.45, 0.05, 0.55, 0.95],
        delay,
      }}
      whileHover={hoverAmplify ? {
        y: -amplitude * 1.5,
        rotate: rotate ? rotateAmplitude * 2 : 0,
        scale: 1.05,
        transition: { duration: 0.3 },
      } : undefined}
    >
      {children}
    </motion.div>
  );
}

/**
 * Floating orb — decorative glowing sphere
 */
export function FloatingOrb({
  className = "",
  color = "primary",
  size = 300,
  blur = 120,
  amplitude = 20,
  duration = 8,
}: {
  className?: string;
  color?: "primary" | "accent" | "blue" | "rose";
  size?: number;
  blur?: number;
  amplitude?: number;
  duration?: number;
}) {
  const colorMap = {
    primary: "rgba(124,58,237,",
    accent: "rgba(45,212,191,",
    blue: "rgba(59,130,246,",
    rose: "rgba(244,63,94,",
  };

  return (
    <FloatingElement amplitude={amplitude} duration={duration} className={`absolute ${className}`}>
      <div
        className="rounded-full pointer-events-none"
        style={{
          width: size,
          height: size,
          background: `radial-gradient(ellipse at center, ${colorMap[color]}0.08) 0%, ${colorMap[color]}0) 70%)`,
          filter: `blur(${blur}px)`,
        }}
      />
    </FloatingElement>
  );
}
