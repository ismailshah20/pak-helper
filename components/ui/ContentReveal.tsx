"use client";

import { motion } from "framer-motion";
import { EASING } from "@/lib/animations";

type RevealDirection = "up" | "down" | "left" | "right" | "scale" | "none";

interface ContentRevealProps {
  children: React.ReactNode;
  direction?: RevealDirection;
  delay?: number;
  duration?: number;
  distance?: number;
  once?: boolean;
  margin?: string;
  className?: string;
  blur?: boolean;
  as?: "div" | "span";
}

const directionMap: Record<
  RevealDirection,
  { x?: number; y?: number; scale?: number }
> = {
  up: { y: 40 },
  down: { y: -40 },
  left: { x: 40 },
  right: { x: -40 },
  scale: { scale: 0.92 },
  none: {},
};

/**
 * Scroll-triggered content reveal with configurable direction.
 *
 * Usage:
 * ```tsx
 * <ContentReveal direction="up">
 *   <p>This fades up when scrolled into view</p>
 * </ContentReveal>
 *
 * <ContentReveal direction="left" delay={0.2} blur>
 *   <p>Slides in from left with blur</p>
 * </ContentReveal>
 * ```
 */
export function ContentReveal({
  children,
  direction = "up",
  delay = 0,
  duration = 0.5,
  distance = 40,
  once = true,
  margin = "-50px",
  className = "",
  blur = false,
  as = "div",
}: ContentRevealProps) {
  const dir = directionMap[direction];
  const initial = {
    opacity: 0,
    x: dir.x ? (dir.x / 40) * distance : 0,
    y: dir.y ? (dir.y / 40) * distance : 0,
    scale: dir.scale ?? 1,
    filter: blur ? "blur(8px)" : "blur(0px)",
  };

  const animate = {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
  };

  const MotionTag = as === "span" ? motion.span : motion.div;

  return (
    <MotionTag
      initial={initial}
      whileInView={animate}
      viewport={{ once, margin }}
      transition={{ duration, ease: EASING.premium, delay }}
      className={className}
    >
      {children}
    </MotionTag>
  );
}

/**
 * Sequential reveal — items reveal one after another based on index.
 */
export function SequentialReveal({
  children,
  index = 0,
  baseDelay = 0.05,
  direction = "up",
  className = "",
}: {
  children: React.ReactNode;
  index: number;
  baseDelay?: number;
  direction?: RevealDirection;
  className?: string;
}) {
  return (
    <ContentReveal
      direction={direction}
      delay={index * baseDelay}
      className={className}
    >
      {children}
    </ContentReveal>
  );
}

/**
 * Split text reveal — animates words/sentences in
 */
export function TextReveal({
  text,
  as: Tag = "p",
  className = "",
  delay = 0,
}: {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  delay?: number;
}) {
  const words = text.split(" ");

  return (
    <Tag className={className}>
      {words.map((word, i) => (
        <motion.span
          key={i}
          className="inline-block"
          initial={{ opacity: 0, y: 20, rotateX: -90 }}
          whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
          viewport={{ once: true }}
          transition={{
            duration: 0.4,
            ease: EASING.premium,
            delay: delay + i * 0.03,
          }}
        >
          {word}
          {i < words.length - 1 ? "\u00A0" : ""}
        </motion.span>
      ))}
    </Tag>
  );
}
