/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Premium Success Animations
 *
 * Application submitted · Resume uploaded · Profile updated · Saved successfully
 * Celebrate with motion · Professional · Elegant
 * ═══════════════════════════════════════════════════════════════════════════════
 */

"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload, User, Save, Sparkles,
  ArrowRight, PartyPopper,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export type SuccessType =
  | "application"  // Job / form submitted 🎉
  | "resume"       // CV / resume uploaded
  | "profile"      // Profile updated
  | "saved";       // Saved successfully

interface SuccessAnimationProps {
  /** Type of success – determines icon, colors, and message defaults */
  type: SuccessType;
  /** Override the default title */
  title?: string;
  /** Override the default description */
  description?: string;
  /** Optional primary action */
  action?: {
    label: string;
    onClick: () => void;
  };
  /** Optional secondary action */
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  /** Optional className */
  className?: string;
  /** Reference number / ID to display (e.g. application #) */
  reference?: string;
  /** Auto-dismiss after ms (0 = no auto-dismiss) */
  autoDismiss?: number;
  /** Called when auto-dismiss or manual close fires */
  onDismiss?: () => void;
}

// ─── Type configs ───────────────────────────────────────────────────────────

interface TypeConfig {
  icon: React.ElementType;
  accentColor: string;
  gradient: string;
  borderColor: string;
  bgGradient: string;
  particleColor: string;
  defaultTitle: string;
  defaultDescription: string;
}

const TYPE_CONFIGS: Record<SuccessType, TypeConfig> = {
  application: {
    icon: PartyPopper,
    accentColor: "teal",
    gradient: "from-teal-500/20 to-emerald-500/10",
    borderColor: "border-teal-500/25",
    bgGradient: "from-teal-500/10 via-emerald-500/5 to-transparent",
    particleColor: "#14b8a6",
    defaultTitle: "Application Submitted! 🎉",
    defaultDescription: "Your application has been sent successfully. The employer will review your profile and get back to you.",
  },
  resume: {
    icon: Upload,
    accentColor: "blue",
    gradient: "from-blue-500/20 to-indigo-500/10",
    borderColor: "border-blue-500/25",
    bgGradient: "from-blue-500/10 via-indigo-500/5 to-transparent",
    particleColor: "#3b82f6",
    defaultTitle: "Resume Uploaded! 📄",
    defaultDescription: "Your resume has been uploaded and processed. It's now ready to be used in applications.",
  },
  profile: {
    icon: User,
    accentColor: "amber",
    gradient: "from-amber-500/20 to-orange-500/10",
    borderColor: "border-amber-500/25",
    bgGradient: "from-amber-500/10 via-orange-500/5 to-transparent",
    particleColor: "#f59e0b",
    defaultTitle: "Profile Updated! ✨",
    defaultDescription: "Your profile changes have been saved. Your next application will reflect these updates.",
  },
  saved: {
    icon: Save,
    accentColor: "violet",
    gradient: "from-violet-500/20 to-purple-500/10",
    borderColor: "border-violet-500/25",
    bgGradient: "from-violet-500/10 via-purple-500/5 to-transparent",
    particleColor: "#8b5cf6",
    defaultTitle: "Saved Successfully! ✅",
    defaultDescription: "Everything has been saved. You can continue where you left off anytime.",
  },
};

// ─── Confetti particles ─────────────────────────────────────────────────────

interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  rotation: number;
  shape: "circle" | "star";
}

function generateParticles(color: string, count = 20): Particle[] {
  return Array.from({ length: count }).map((_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: 2 + Math.random() * 4,
    color,
    delay: Math.random() * 0.3,
    duration: 1 + Math.random() * 0.8,
    rotation: Math.random() * 360,
    shape: (Math.random() > 0.5 ? "circle" : "star") as "circle" | "star",
  }));
}

function ConfettiBurst({ color, isVisible }: { color: string; isVisible: boolean }) {
  const particles = useRef(generateParticles(color));

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {particles.current.map((p) => (
            <motion.div
              key={p.id}
              className="absolute"
              initial={{
                x: "50%",
                y: "50%",
                scale: 0,
                opacity: 1,
                rotate: 0,
              }}
              animate={{
                x: `${p.x}%`,
                y: `${p.y}%`,
                scale: [0, 1.2, 0.8, 1],
                opacity: [1, 1, 0.8, 0],
                rotate: p.rotation * (Math.random() > 0.5 ? 1 : -1),
              }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              {p.shape === "circle" ? (
                <div
                  className="rounded-full"
                  style={{
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.color,
                  }}
                />
              ) : (
                <svg
                  width={p.size * 2.5}
                  height={p.size * 2.5}
                  viewBox="0 0 24 24"
                  fill={p.color}
                  style={{ transform: `rotate(${p.rotation}deg)` }}
                >
                  <polygon points="12,2 15,9 22,9 16,14 18,22 12,17 6,22 8,14 2,9 9,9" />
                </svg>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </AnimatePresence>
  );
}

// ─── Animated Checkmark SVG ─────────────────────────────────────────────────

function AnimatedCheckmark({
  color,
  delay = 0.3,
}: {
  color: string;
  delay?: number;
}) {
  return (
    <motion.svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      initial={{ scale: 0, rotate: -15 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{
        type: "spring",
        stiffness: 260,
        damping: 18,
        delay,
      }}
    >
      {/* Background circle */}
      <motion.circle
        cx="32"
        cy="32"
        r="28"
        fill="none"
        stroke={color}
        strokeWidth="3"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.5, delay: delay + 0.1 }}
      />
      {/* Checkmark */}
      <motion.path
        d="M20 32 L28 40 L44 24"
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.4, delay: delay + 0.35, ease: "easeOut" }}
      />
      {/* Inner glow dot */}
      <motion.circle
        cx="32"
        cy="32"
        r="14"
        fill={color}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.08 }}
        transition={{ duration: 0.4, delay: delay + 0.2 }}
      />
    </motion.svg>
  );
}

// ─── Ring burst (expanding rings) ───────────────────────────────────────────

function RingBurst({ color, isVisible }: { color: string; isVisible: boolean }) {
  return (
    <AnimatePresence>
      {isVisible && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="absolute rounded-full"
              style={{ border: `1px solid ${color}` }}
              initial={{ width: 40, height: 40, opacity: 0.5 }}
              animate={{
                width: [40, 200],
                height: [40, 200],
                opacity: [0.5, 0],
              }}
              transition={{
                duration: 1.2,
                delay: 0.2 + i * 0.15,
                ease: "easeOut",
              }}
            />
          ))}
        </div>
      )}
    </AnimatePresence>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function SuccessAnimation({
  type,
  title,
  description,
  action,
  secondaryAction,
  className = "",
  reference,
  autoDismiss = 0,
  onDismiss,
}: SuccessAnimationProps) {
  const [visible, setVisible] = useState(true);
  const [showContent, setShowContent] = useState(false);
  const cfg = TYPE_CONFIGS[type];
  const Icon = cfg.icon;

  // Staggered content reveal
  useEffect(() => {
    const t = setTimeout(() => setShowContent(true), 200);
    return () => clearTimeout(t);
  }, []);

  // Auto-dismiss
  useEffect(() => {
    if (autoDismiss <= 0) return;
    const t = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onDismiss?.(), 300);
    }, autoDismiss);
    return () => clearTimeout(t);
  }, [autoDismiss, onDismiss]);

  // Manual dismiss
  const handleDismiss = () => {
    setVisible(false);
    setTimeout(() => onDismiss?.(), 300);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 25,
          }}
          className={`relative overflow-hidden rounded-2xl border ${cfg.borderColor} bg-gradient-to-br from-slate-900/90 to-slate-950/90 backdrop-blur-2xl shadow-2xl ${className}`}
        >
          {/* Background gradient glow */}
          <div
            className={`absolute inset-0 bg-gradient-to-br ${cfg.bgGradient} opacity-60`}
          />
          <div
            className={`absolute -top-24 -right-24 w-48 h-48 rounded-full bg-gradient-to-br ${cfg.gradient} blur-3xl pointer-events-none`}
          />
          <div
            className={`absolute -bottom-16 -left-16 w-36 h-36 rounded-full bg-gradient-to-br ${cfg.gradient} blur-3xl pointer-events-none`}
          />

          {/* Confetti burst */}
          <ConfettiBurst color={cfg.particleColor} isVisible={showContent} />

          {/* Ring burst */}
          <RingBurst color={cfg.particleColor} isVisible={showContent} />

          {/* Grid overlay */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.015]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />

          {/* Content */}
          <div className="relative z-10 flex flex-col items-center text-center p-8 sm:p-10">
            {/* Animated icon */}
            <motion.div
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 15,
                delay: 0.05,
              }}
              className="relative mb-5"
            >
              {/* Animated ring behind */}
              <motion.div
                className={`absolute -inset-3 rounded-full border-2 ${cfg.borderColor} opacity-30`}
                animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.1, 0.3] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              />
              {/* Icon */}
              <motion.div
                className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${cfg.gradient} border ${cfg.borderColor} flex items-center justify-center shadow-xl`}
                animate={{ y: [0, -3, 0] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
              >
                <motion.div
                  animate={{ rotate: [0, -5, 5, -5, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                >
                  <Icon className="w-7 h-7 text-white" />
                </motion.div>
              </motion.div>
            </motion.div>

            {/* Animated SVG checkmark ring */}
            <AnimatePresence>
              {showContent && (
                <motion.div
                  className="absolute"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  style={{ top: "20%", right: "25%" }}
                >
                  <AnimatedCheckmark color={cfg.particleColor} delay={0.1} />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Staggered text */}
            <AnimatePresence>
              {showContent && (
                <>
                  {/* Title */}
                  <motion.h3
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15, duration: 0.4 }}
                    className="text-xl sm:text-2xl font-extrabold text-white leading-tight"
                  >
                    {title || cfg.defaultTitle}
                  </motion.h3>

                  {/* Sparkle dots under title */}
                  <motion.div
                    className="flex gap-1 mt-2"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.25 }}
                  >
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className="w-1 h-1 rounded-full"
                        style={{ backgroundColor: cfg.particleColor }}
                        animate={{ scale: [1, 1.5, 1], opacity: [0.4, 1, 0.4] }}
                        transition={{
                          duration: 1,
                          repeat: Infinity,
                          delay: i * 0.15,
                        }}
                      />
                    ))}
                  </motion.div>

                  {/* Description */}
                  <motion.p
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2, duration: 0.4 }}
                    className="text-sm text-slate-400 mt-3 max-w-sm leading-relaxed"
                  >
                    {description || cfg.defaultDescription}
                  </motion.p>

                  {/* Reference number */}
                  {reference && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3, duration: 0.3 }}
                      className="mt-4 px-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06]"
                    >
                      <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                        Reference
                      </span>
                      <p className="text-sm font-mono font-bold text-teal-400 mt-0.5 tracking-wider">
                        {reference}
                      </p>
                    </motion.div>
                  )}

                  {/* Actions */}
                  {(action || secondaryAction) && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.35, duration: 0.3 }}
                      className="flex flex-col sm:flex-row items-center gap-3 mt-6 w-full max-w-xs"
                    >
                      {action && (
                        <motion.button
                          type="button"
                          onClick={action.onClick}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.97 }}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-sm font-bold px-5 py-3 shadow-lg shadow-teal-600/25 transition-all"
                        >
                          <Sparkles className="w-4 h-4" />
                          {action.label}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </motion.button>
                      )}
                      {secondaryAction && (
                        <motion.button
                          type="button"
                          onClick={secondaryAction.onClick}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.97 }}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.06] text-sm font-semibold px-5 py-3 transition-all"
                        >
                          {secondaryAction.label}
                        </motion.button>
                      )}
                    </motion.div>
                  )}

                  {/* Dismiss hint */}
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5, duration: 0.3 }}
                    className="mt-5 text-[10px] text-slate-600 cursor-pointer hover:text-slate-400 transition-colors"
                    onClick={handleDismiss}
                  >
                    Click anywhere to dismiss
                  </motion.p>
                </>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
