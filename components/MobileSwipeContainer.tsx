"use client";

import { useState, type ReactNode } from "react";
import { motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";

// ─── Types ───────────────────────────────────────────────────────────────────

interface SwipeContainerProps {
  children: ReactNode;
  /** Direction of swipe (default: "horizontal") */
  direction?: "horizontal" | "vertical";
  /** Snap threshold as fraction of container (0-1, default: 0.25) */
  snapThreshold?: number;
  /** Max drag distance in px (default: 80) */
  maxDrag?: number;
  /** Callback when swiped past threshold */
  onSwipeComplete?: (direction: "left" | "right" | "up" | "down") => void;
  /** Show pull indicator (default: true) */
  showIndicator?: boolean;
  /** Enable rubber band effect (default: true) */
  rubberBand?: boolean;
  /** Spring stiffness (default: 300) */
  stiffness?: number;
  /** Spring damping (default: 30) */
  damping?: number;
  /** Pull to refresh style (default: false) */
  pullToRefresh?: boolean;
  /** Callback when pulled to refresh */
  onRefresh?: () => void;
  className?: string;
}

// ─── Pull Indicator ──────────────────────────────────────────────────────────

function PullIndicator({ progress, direction }: { progress: number; direction: "horizontal" | "vertical" }) {
  const isVertical = direction === "vertical";
  const show = progress > 0.05;

  if (!show) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: Math.min(progress * 3, 1) }}
      className={`absolute flex items-center justify-center pointer-events-none z-10 ${
        isVertical
          ? "left-1/2 -translate-x-1/2 top-4"
          : "top-1/2 -translate-y-1/2 left-4"
      }`}
    >
      <motion.div
        animate={{
          rotate: progress > 0.8 ? 180 : 0,
          scale: progress > 0.8 ? 1.2 : 1,
        }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className={`w-8 h-8 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center backdrop-blur-xl ${
          isVertical ? "" : ""
        }`}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-white/60 transition-transform ${
            isVertical ? "" : "rotate-90"
          }`}
        >
          <path d="M5 12h14" />
          <path d="M12 5l7 7-7 7" />
        </svg>
      </motion.div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SWIPE CONTAINER
// ═══════════════════════════════════════════════════════════════════════════════

export default function MobileSwipeContainer({
  children,
  direction = "horizontal",
  snapThreshold = 0.25,
  maxDrag = 80,
  onSwipeComplete,
  showIndicator = true,
  rubberBand = true,
  stiffness = 300,
  damping = 30,
  pullToRefresh = false,
  onRefresh,
  className = "",
}: SwipeContainerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [showRefresh, setShowRefresh] = useState(false);

  // Motion values
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);

  // Rubber band resistance
  const rubberX = useTransform(dragX, (value) => {
    if (!rubberBand) return value;
    const threshold = maxDrag * 0.6;
    if (Math.abs(value) < threshold) return value;
    const sign = value > 0 ? 1 : -1;
    const excess = Math.abs(value) - threshold;
    return sign * (threshold + excess * 0.3);
  });

  const rubberY = useTransform(dragY, (value) => {
    if (!rubberBand) return value;
    const threshold = maxDrag * 0.6;
    if (Math.abs(value) < threshold) return value;
    const sign = value > 0 ? 1 : -1;
    const excess = Math.abs(value) - threshold;
    return sign * (threshold + excess * 0.3);
  });

  const handleDragStart = () => {
    setIsDragging(true);
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    setIsDragging(false);

    const offset =
      direction === "horizontal" ? info.offset.x : info.offset.y;
    const velocity =
      direction === "horizontal" ? info.velocity.x : info.velocity.y;

    // Check pull-to-refresh
    if (pullToRefresh && offset > maxDrag * 0.8 && velocity > 100) {
      setShowRefresh(true);
      setTimeout(() => {
        onRefresh?.();
        setShowRefresh(false);
      }, 500);
      return;
    }

    // Check swipe complete
    const threshold = maxDrag * snapThreshold;
    if (Math.abs(offset) > threshold || Math.abs(velocity) > 300) {
      const swipeDir =
        direction === "horizontal"
          ? offset > 0
            ? "right"
            : "left"
          : offset > 0
          ? "down"
          : "up";
      onSwipeComplete?.(swipeDir);
    }
  };

  // Compute dynamic style
  const motionStyle =
    direction === "horizontal"
      ? { x: rubberX }
      : { x: 0, y: rubberY };

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Pull indicator */}
      {showIndicator && (
        <PullIndicator
          progress={
            direction === "horizontal"
              ? Math.abs(dragX.get()) / maxDrag
              : Math.abs(dragY.get()) / maxDrag
          }
          direction={direction}
        />
      )}

      {/* Refresh indicator */}
      <AnimateRefresh show={showRefresh} />

      {/* Draggable content */}
      <motion.div
        drag={direction === "horizontal" ? "x" : "y"}
        dragElastic={rubberBand ? 0.3 : 0}
        dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }}
        dragMomentum={false}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        style={motionStyle}
        whileTap={{ cursor: "grabbing" }}
        className={`${isDragging ? "cursor-grabbing" : ""} touch-pan-y`}
      >
        {/* Scale feedback on drag */}
        <motion.div
          animate={{
            scale: isDragging ? 0.98 : 1,
          }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
}

// ─── Refresh Indicator ───────────────────────────────────────────────────────

function AnimateRefresh({ show }: { show: boolean }) {
  if (!show) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="absolute top-4 left-1/2 -translate-x-1/2 z-20"
    >
      <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.08] border border-white/[0.1] backdrop-blur-xl">
        {/* Spinning loader */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
          className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent"
        />
        <span className="text-xs font-medium text-white/80">Refreshing...</span>
      </div>
    </motion.div>
  );
}
