"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

// ─── Variants ───────────────────────────────────────────────────────────────

export type CardVariant = "glass" | "elevated" | "interactive" | "accent" | "outline";
export type CardPadding = "sm" | "md" | "lg";
export type BorderAnimation = "gradient" | "pulse" | "none";

interface CardProps {
  variant?: CardVariant;
  padding?: CardPadding;
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  animated?: boolean;
  accent?: "violet" | "teal" | "blue" | "amber" | "purple" | "rose";
  onClick?: () => void;
  as?: "div" | "motion.div";
  /** Show gradient border animation */
  gradientBorder?: boolean;
  /** Enable 3D parallax tilt effect (follows mouse) */
  parallax?: boolean;
  /** Enable cursor-following glow spot on hover */
  glowOnHover?: boolean;
  /** Animated border style */
  borderAnimation?: BorderAnimation;
}

// ─── Variant Styles ─────────────────────────────────────────────────────────

const VARIANT_CLASSES: Record<CardVariant, string> = {
  glass:
    "border border-[rgba(255,255,255,0.06)] bg-[rgba(9,11,20,0.6)] backdrop-blur-2xl",
  elevated:
    "border border-[rgba(255,255,255,0.05)] bg-gradient-to-br from-[#141A2E]/90 to-[#090B14]/40 shadow-premium",
  interactive:
    "border border-[rgba(255,255,255,0.06)] bg-[rgba(9,11,20,0.6)] backdrop-blur-2xl cursor-pointer",
  accent:
    "border border-primary/20 bg-gradient-to-br from-primary/10 to-accent/5 backdrop-blur-2xl",
  outline:
    "border border-[rgba(255,255,255,0.08)] bg-transparent",
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

const ACCENT_GRADIENTS: Record<string, string> = {
  violet: "from-primary/10 via-accent/5 to-background/60",
  teal: "from-accent/10 via-primary/5 to-background/60",
  blue: "from-blue-500/10 via-cyan-500/5 to-background/60",
  amber: "from-amber-500/10 via-orange-500/5 to-background/60",
  purple: "from-purple-500/10 via-violet-500/5 to-background/60",
  rose: "from-rose-500/10 via-pink-500/5 to-background/60",
};

// ═══════════════════════════════════════════════════════════════════════════════
// PARALLAX TILT HOOK
// ═══════════════════════════════════════════════════════════════════════════════

function useParallaxTilt(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);

  const springRotateX = useSpring(rotateX, { stiffness: 200, damping: 25 });
  const springRotateY = useSpring(rotateY, { stiffness: 200, damping: 25 });

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!enabled) return;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxTilt = 6; // degrees
      const tiltX = ((e.clientY - centerY) / (rect.height / 2)) * -maxTilt;
      const tiltY = ((e.clientX - centerX) / (rect.width / 2)) * maxTilt;
      rotateX.set(tiltX);
      rotateY.set(tiltY);
    },
    [enabled, rotateX, rotateY],
  );

  const handleMouseLeave = useCallback(() => {
    rotateX.set(0);
    rotateY.set(0);
  }, [rotateX, rotateY]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    el.addEventListener("mousemove", handleMouseMove);
    el.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      el.removeEventListener("mousemove", handleMouseMove);
      el.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [enabled, handleMouseMove, handleMouseLeave]);

  return { ref, rotateX: springRotateX, rotateY: springRotateY };
}

// ═══════════════════════════════════════════════════════════════════════════════
// CARD COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function Card({
  variant = "glass",
  padding = "md",
  children,
  className = "",
  hover = true,
  animated = false,
  accent,
  onClick,
  as = "div",
  gradientBorder = false,
  parallax = false,
  glowOnHover = false,
  borderAnimation = "none",
}: CardProps) {
  const variantCls = VARIANT_CLASSES[variant];
  const paddingCls = PADDING_CLASSES[padding];
  const { ref: tiltRef, rotateX, rotateY } = useParallaxTilt(parallax);

  // ── Glow spot position ─────────────────────────────────────────────
  const [glowPos, setGlowPos] = useState({ x: 50, y: 50 });
  const [isGlowVisible, setIsGlowVisible] = useState(false);

  const handleGlowMove = useCallback((e: React.MouseEvent) => {
    if (!glowOnHover) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setGlowPos({ x, y });
  }, [glowOnHover]);

  // ── Border animation class ─────────────────────────────────────────
  const borderAnimateClass =
    borderAnimation === "gradient"
      ? "border-animate-gradient"
      : borderAnimation === "pulse"
        ? "border-animate-pulse"
        : "";

  // ── Deprecated `animated` prop maps to borderAnimation ─────────────
  const depAnimatedClass = animated && borderAnimation === "none"
    ? "animate-border-glow"
    : "";

  // ── Hover lift classes ─────────────────────────────────────────────
  // Interactive variant already has its own hover behavior
  const hoverClasses =
    hover && variant !== "interactive"
      ? "transition-all duration-300 hover:border-white/10 hover:shadow-premium-lg"
      : "";

  // ── Gradient background for accent ─────────────────────────────────
  const accentBg = accent
    ? `bg-gradient-to-br ${ACCENT_GRADIENTS[accent]}`
    : "";

  // ── Base classes ───────────────────────────────────────────────────
  const baseClasses = [
    "relative rounded-2xl overflow-hidden",
    "shadow-[0_2px_20px_-4px_rgba(0,0,0,0.3),0_8px_40px_-8px_rgba(0,0,0,0.2)]",
    variantCls,
    paddingCls,
    hoverClasses,
    accentBg,
    depAnimatedClass,
    borderAnimateClass,
    gradientBorder ? "gradient-border-card" : "",
    parallax ? "cursor-default" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ── Tilt transform (only when parallax enabled) ───────────────────
  const tiltStyle = parallax
    ? { rotateX: rotateX as any, rotateY: rotateY as any }
    : {};

  // ── Shared content ─────────────────────────────────────────────────
  const content = (
    <>
      {/* Animated gradient border overlay */}
      {gradientBorder && (
        <div
          className="absolute inset-0 rounded-2xl pointer-events-none z-0"
          style={{
            padding: "1px",
            background:
              "linear-gradient(135deg, rgba(124, 58, 237, 0.5), rgba(45, 212, 191, 0.3), rgba(124, 58, 237, 0.15))",
            WebkitMask:
              "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
          }}
        />
      )}

      {/* Animated spinning gradient border ring */}
      {borderAnimation === "gradient" && !gradientBorder && (
        <div
          className="absolute inset-0 rounded-2xl pointer-events-none z-0"
          style={{
            padding: "1px",
            background:
              "conic-gradient(from var(--angle, 0deg), rgba(124,58,237,0.5), rgba(45,212,191,0.3), rgba(168,85,247,0.5), rgba(124,58,237,0.2), rgba(124,58,237,0.5))",
            WebkitMask:
              "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
          }}
        />
      )}

      {/* Corner glow bubbles */}
      {variant === "interactive" && (
        <>
          <motion.div
            className="absolute -top-24 -right-24 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none"
            initial={{ opacity: 0, scale: 0.5 }}
            whileHover={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          />
          <motion.div
            className="absolute -bottom-20 -left-20 w-36 h-36 bg-accent/5 rounded-full blur-3xl pointer-events-none"
            initial={{ opacity: 0, scale: 0.5 }}
            whileHover={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.05 }}
          />
        </>
      )}

      {/* Cursor-following glow spot */}
      {glowOnHover && (
        <motion.div
          className="absolute pointer-events-none z-0 rounded-full blur-3xl"
          style={{
            width: "300px",
            height: "300px",
            background:
              variant === "accent"
                ? "radial-gradient(circle, rgba(124,58,237,0.08) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(45,212,191,0.06) 0%, transparent 70%)",
            transform: "translate(-50%, -50%)",
          }}
          animate={{
            left: `${glowPos.x}%`,
            top: `${glowPos.y}%`,
            opacity: isGlowVisible ? 1 : 0,
          }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      )}

      {/* Inner depth shadow layer */}
      <div
        className="absolute inset-0 rounded-2xl pointer-events-none z-0"
        style={{
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.03), inset 0 -1px 0 rgba(0,0,0,0.2)",
        }}
      />

      {/* Content */}
      <div className="relative z-10">{children}</div>
    </>
  );

  // ── Motion wrapper for hover lift ──────────────────────────────────
  const liftWhileHover = hover && variant !== "interactive" ? { y: -3 } : {};
  const liftTransition = {
    type: "spring" as const,
    stiffness: 300,
    damping: 20,
    mass: 0.8,
  };

  // ── Wrap with parallax tilt if enabled ────────────────────────────
  const wrappedContent = parallax ? (
    <motion.div
      ref={tiltRef as React.Ref<HTMLDivElement>}
      style={{
        ...tiltStyle,
        transformStyle: "preserve-3d" as any,
        perspective: 800,
      }}
      className="w-full h-full"
    >
      {content}
    </motion.div>
  ) : (
    content
  );

  // ── Render as clickable button ─────────────────────────────────────
  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        className={`${baseClasses} group text-left w-full`}
        whileHover={liftWhileHover}
        transition={liftTransition}
        onMouseMove={handleGlowMove}
        onMouseEnter={() => { setIsGlowVisible(true); }}
        onMouseLeave={() => { setIsGlowVisible(false); }}
      >
        {wrappedContent}
      </motion.button>
    );
  }

  // ── Render as motion.div ───────────────────────────────────────────
  if (as === "motion.div") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-50px" }}
        className={`${baseClasses} group`}
        whileHover={liftWhileHover}
        transition={liftTransition}
        onMouseMove={handleGlowMove}
        onMouseEnter={() => { setIsGlowVisible(true); }}
        onMouseLeave={() => { setIsGlowVisible(false); }}
      >
        {wrappedContent}
      </motion.div>
    );
  }

  // ── Render as plain div ────────────────────────────────────────────
  return (
    <motion.div
      className={`${baseClasses} group`}
      whileHover={liftWhileHover}
      transition={liftTransition}
      onMouseMove={handleGlowMove}
      onMouseEnter={() => { setIsGlowVisible(true); }}
      onMouseLeave={() => { setIsGlowVisible(false); }}
    >
      {wrappedContent}
    </motion.div>
  );
}
