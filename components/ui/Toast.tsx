/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Premium Toast Notification Component
 *
 * Features:
 * - 5 variants: success, error, warning, info, loading
 * - Glass card with backdrop blur
 * - Slide-in from right animation
 * - Progress bar for auto-dismiss countdown
 * - Beautiful matching icons per variant
 * - Action button support
 * - Dismiss button
 * ═══════════════════════════════════════════════════════════════════════════════
 */

"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Loader2,
  X,
  Sparkles,
  Zap,
} from "lucide-react";
import type { Toast as ToastType } from "@/lib/toast";

// ─── Variant Config ──────────────────────────────────────────────────────────

const VARIANT_CONFIG = {
  success: {
    icon: CheckCircle2,
    gradient: "from-emerald-600/20 to-emerald-500/5",
    border: "border-emerald-500/30",
    iconColor: "text-emerald-400",
    glowColor: "shadow-emerald-500/10",
    progressColor: "from-emerald-500 to-emerald-400",
    badgeBg: "bg-emerald-500/15",
    badgeBorder: "border-emerald-500/30",
    badgeText: "text-emerald-400",
  },
  error: {
    icon: XCircle,
    gradient: "from-rose-600/20 to-rose-500/5",
    border: "border-rose-500/30",
    iconColor: "text-rose-400",
    glowColor: "shadow-rose-500/10",
    progressColor: "from-rose-500 to-rose-400",
    badgeBg: "bg-rose-500/15",
    badgeBorder: "border-rose-500/30",
    badgeText: "text-rose-400",
  },
  warning: {
    icon: AlertTriangle,
    gradient: "from-amber-600/20 to-amber-500/5",
    border: "border-amber-500/30",
    iconColor: "text-amber-400",
    glowColor: "shadow-amber-500/10",
    progressColor: "from-amber-500 to-amber-400",
    badgeBg: "bg-amber-500/15",
    badgeBorder: "border-amber-500/30",
    badgeText: "text-amber-400",
  },
  info: {
    icon: Info,
    gradient: "from-blue-600/20 to-blue-500/5",
    border: "border-blue-500/30",
    iconColor: "text-blue-400",
    glowColor: "shadow-blue-500/10",
    progressColor: "from-blue-500 to-cyan-400",
    badgeBg: "bg-blue-500/15",
    badgeBorder: "border-blue-500/30",
    badgeText: "text-blue-400",
  },
  loading: {
    icon: Loader2,
    gradient: "from-purple-600/20 to-purple-500/5",
    border: "border-purple-500/30",
    iconColor: "text-purple-400",
    glowColor: "shadow-purple-500/10",
    progressColor: "from-purple-500 to-pink-400",
    badgeBg: "bg-purple-500/15",
    badgeBorder: "border-purple-500/30",
    badgeText: "text-purple-400",
  },
};

// ─── Toast Component ────────────────────────────────────────────────────────

export function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastType;
  onDismiss: (id: string) => void;
}) {
  const config = VARIANT_CONFIG[toast.variant];
  const Icon = config.icon;
  const [progress, setProgress] = useState(100);
  const isAutoDismiss = toast.duration && toast.duration > 0;

  // Progress bar animation for auto-dismiss
  useEffect(() => {
    if (!isAutoDismiss) return;

    const duration = toast.duration!;
    const interval = 33; // ~30fps
    const step = (interval / duration) * 100;
    let current = 100;

    const timer = setInterval(() => {
      current -= step;
      if (current <= 0) {
        clearInterval(timer);
        setProgress(0);
      } else {
        setProgress(current);
      }
    }, interval);

    return () => clearInterval(timer);
  }, [toast.duration, isAutoDismiss]);

  // Loading spinner rotation
  const isRotating = toast.variant === "loading";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 80, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 80, scale: 0.95, transition: { duration: 0.2 } }}
      transition={{
        type: "spring",
        stiffness: 380,
        damping: 28,
        mass: 0.8,
      }}
      className={`relative overflow-hidden rounded-2xl border ${config.border} ${config.glowColor} shadow-2xl backdrop-blur-2xl`}
      style={{
        background: `linear-gradient(135deg, rgba(15,23,42,0.95) 0%, rgba(15,23,42,0.85) 100%)`,
        WebkitBackdropFilter: "blur(24px)",
      }}
    >
      {/* Top accent bar */}
      <div className={`h-0.5 w-full bg-gradient-to-r ${config.progressColor}`} />

      <div className="relative p-4 pr-12">
        {/* Decorative glow blob */}
        <div
          className={`absolute -top-8 -right-8 w-20 h-20 rounded-full blur-2xl opacity-30 ${config.iconColor.replace("text-", "bg-").replace("-400", "-500/20")}`}
        />

        <div className="relative z-10 flex items-start gap-3">
          {/* Icon */}
          <div
            className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ${config.badgeBg} ${config.badgeBorder} border`}
          >
            {isRotating ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              >
                <Icon className={`w-4.5 h-4.5 ${config.iconColor}`} />
              </motion.div>
            ) : (
              <Icon className={`w-4.5 h-4.5 ${config.iconColor}`} />
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <p className="text-sm font-bold text-white truncate">
                {toast.title}
              </p>
              <span
                className={`shrink-0 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${config.badgeBg} ${config.badgeBorder} ${config.badgeText}`}
              >
                {toast.variant}
              </span>
            </div>
            {toast.description && (
              <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                {toast.description}
              </p>
            )}

            {/* Action button */}
            {toast.action && (
              <motion.button
                type="button"
                onClick={toast.action.onClick}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className={`mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border ${config.badgeBg} ${config.badgeBorder} ${config.badgeText} hover:opacity-80 transition-all`}
              >
                <Zap className="w-3 h-3" />
                {toast.action.label}
              </motion.button>
            )}
          </div>

          {/* Dismiss button */}
          <motion.button
            type="button"
            onClick={() => onDismiss(toast.id)}
            whileTap={{ scale: 0.85 }}
            className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-lg text-slate-500 hover:text-white hover:bg-slate-800/60 transition-all"
          >
            <X className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </div>

      {/* Progress bar for auto-dismiss */}
      {isAutoDismiss && (
        <div className="h-[2px] bg-slate-800/60 mx-4 mb-3 rounded-full overflow-hidden">
          <motion.div
            className={`h-full rounded-full bg-gradient-to-r ${config.progressColor}`}
            style={{ width: `${progress}%` }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.03, ease: "linear" }}
          />
        </div>
      )}

      {/* Corner shimmer glow */}
      <div
        className={`absolute -bottom-10 -left-10 w-16 h-16 rounded-full blur-xl opacity-20 pointer-events-none ${config.iconColor.replace("text-", "bg-").replace("-400", "-500/10")}`}
      />
    </motion.div>
  );
}
