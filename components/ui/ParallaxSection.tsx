"use client";

import { useRef, useEffect, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

interface ParallaxSectionProps {
  children: React.ReactNode;
  speed?: number;
  direction?: "up" | "down" | "left" | "right";
  className?: string;
  offset?: number;
}

/**
 * Parallax scrolling wrapper — children move at a different speed than scroll.
 *
 * Usage:
 * ```tsx
 * <ParallaxSection speed={0.5}>
 *   <p>This moves slower than scroll</p>
 * </ParallaxSection>
 *
 * <ParallaxSection speed={-0.3} direction="down">
 *   <p>This moves opposite direction</p>
 * </ParallaxSection>
 * ```
 */
export function ParallaxSection({
  children,
  speed = 0.5,
  direction = "up",
  className = "",
  offset = 0.3,
}: ParallaxSectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const factor = direction === "down" ? -speed : speed;
  const xFactor = direction === "left" ? -speed : direction === "right" ? speed : 0;
  const yFactor = direction === "up" || direction === "down" ? speed : 0;

  const y = useTransform(
    scrollYProgress,
    [0, 1],
    [offset * 200 * (direction === "down" ? -factor : factor), -offset * 200 * factor],
  );

  const x = useTransform(
    scrollYProgress,
    [0, 1],
    [offset * 200 * (direction === "left" ? -xFactor : direction === "right" ? xFactor : 0), 0],
  );

  return (
    <motion.div
      ref={ref}
      style={{ y: xFactor === 0 ? y : 0, x: xFactor !== 0 ? x : 0 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Background parallax — moves much slower than foreground (for decorative elements)
 */
export function ParallaxBackground({
  children,
  speed = 0.15,
  className = "",
}: {
  children: React.ReactNode;
  speed?: number;
  className?: string;
}) {
  return (
    <ParallaxSection speed={speed} direction="up" offset={0.1} className={className}>
      {children}
    </ParallaxSection>
  );
}

/**
 * Gradient that shifts based on scroll position
 */
export function ScrollGradient({
  className = "",
}: {
  className?: string;
}) {
  const { scrollYProgress } = useScroll();
  const hue = useTransform(scrollYProgress, [0, 1], [260, 320]);
  const saturation = useTransform(scrollYProgress, [0, 1], [40, 70]);

  return (
    <motion.div
      className={`fixed inset-0 pointer-events-none z-0 ${className}`}
      style={{
        background: `linear-gradient(135deg, hsla(260,40%,20%,0.3), hsla(320,70%,15%,0.2))`,
        opacity: 0.5,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(135deg, hsla(${hue},${saturation},20%,0.3), transparent)`,
        }}
      />
    </motion.div>
  );
}
