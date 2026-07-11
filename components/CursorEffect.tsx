"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, useMotionValue, useSpring, type MotionValue } from "framer-motion";

/**
 * Custom cursor with magnetic hover effect and trail.
 * Place this once in your root layout.
 *
 * Usage:
 * ```tsx
 * <CursorEffect />
 * ```
 *
 * Add `data-cursor-hover` to any element to make the cursor enlarge on hover.
 * Add `data-cursor-magnetic` to any element to add magnetic pull.
 */
export function CursorEffect() {
  const [isVisible, setIsVisible] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isClicking, setIsClicking] = useState(false);
  const [isTouch, setIsTouch] = useState(false);

  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);
  const cursorScale = useMotionValue(1);

  // Spring physics for smooth cursor movement
  const springX = useSpring(cursorX, { stiffness: 500, damping: 28, mass: 0.5 });
  const springY = useSpring(cursorY, { stiffness: 500, damping: 28, mass: 0.5 });

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);

      const target = e.target as HTMLElement;
      const hoverTarget = target.closest("[data-cursor-hover]");
      const magneticTarget = target.closest("[data-cursor-magnetic]");

      if (hoverTarget) {
        setIsHovering(true);
        cursorScale.set(1.8);
      } else {
        setIsHovering(false);
        cursorScale.set(1);
      }

      // Magnetic pull
      if (magneticTarget) {
        const rect = magneticTarget.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const distX = e.clientX - centerX;
        const distY = e.clientY - centerY;
        const pull = 0.15;
        cursorX.set(e.clientX + distX * pull);
        cursorY.set(e.clientY + distY * pull);
      }
    },
    [cursorX, cursorY, cursorScale],
  );

  const handleMouseDown = useCallback(() => {
    setIsClicking(true);
    cursorScale.set(0.85);
  }, [cursorScale]);

  const handleMouseUp = useCallback(() => {
    setIsClicking(false);
    cursorScale.set(isHovering ? 1.8 : 1);
  }, [cursorScale, isHovering]);

  useEffect(() => {
    if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
      setIsTouch(true);
      return;
    }

    setIsVisible(true);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [handleMouseMove, handleMouseDown, handleMouseUp]);

  if (isTouch || !isVisible) return null;

  return (
    <>
      {/* Main cursor */}
      <motion.div
        className="fixed top-0 left-0 pointer-events-none z-[9999] mix-blend-difference"
        style={{
          x: springX,
          y: springY,
          translateX: "-50%",
          translateY: "-50%",
          scale: cursorScale,
        }}
      >
        <motion.div
          className="rounded-full bg-white"
          style={{
            width: isHovering ? 48 : 16,
            height: isHovering ? 48 : 16,
            opacity: isHovering ? 0.9 : 0.5,
            transition: "width 0.3s ease-out, height 0.3s ease-out, opacity 0.3s ease-out",
          }}
        />
      </motion.div>

      {/* Cursor ring */}
      <motion.div
        className="fixed top-0 left-0 pointer-events-none z-[9998]"
        style={{
          x: springX,
          y: springY,
          translateX: "-50%",
          translateY: "-50%",
          scale: cursorScale,
        }}
      >
        <motion.div
          className="rounded-full border border-white"
          style={{
            width: isHovering ? 72 : 32,
            height: isHovering ? 72 : 32,
            opacity: isHovering ? 0.4 : 0.15,
            transition: "width 0.4s ease-out, height 0.4s ease-out, opacity 0.4s ease-out",
          }}
        />
      </motion.div>

      {/* Cursor trail dots */}
      {Array.from({ length: 4 }).map((_, i) => (
        <CursorDot key={i} index={i} cursorX={cursorX} cursorY={cursorY} />
      ))}
    </>
  );
}

/**
 * Individual trailing dot behind the cursor
 */
function CursorDot({
  index,
  cursorX,
  cursorY,
}: {
  index: number;
  cursorX: MotionValue<number>;
  cursorY: MotionValue<number>;
}) {
  const x = useSpring(cursorX as unknown as number, {
    stiffness: 300 - index * 30,
    damping: 30 + index * 5,
    mass: 0.5 + index * 0.2,
  });
  const y = useSpring(cursorY as unknown as number, {
    stiffness: 300 - index * 30,
    damping: 30 + index * 5,
    mass: 0.5 + index * 0.2,
  });

  return (
    <motion.div
      className="fixed top-0 left-0 pointer-events-none z-[9997]"
      style={{
        x,
        y,
        translateX: "-50%",
        translateY: "-50%",
      }}
    >
      <div
        className="rounded-full bg-primary/20"
        style={{
          width: 6 - index,
          height: 6 - index,
          opacity: 0.3 - index * 0.06,
        }}
      />
    </motion.div>
  );
}
