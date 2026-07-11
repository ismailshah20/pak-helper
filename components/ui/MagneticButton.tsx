"use client";

import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  radius?: number;
  as?: "button" | "div" | "a";
  href?: string;
  onClick?: () => void;
}

/**
 * Wraps children with a magnetic hover effect — follows the cursor position.
 *
 * Usage:
 * ```tsx
 * <MagneticButton strength={0.4}>
 *   <button>Hover me</button>
 * </MagneticButton>
 * ```
 */
export function MagneticButton({
  children,
  className = "",
  strength = 0.3,
  radius = 200,
  as: Tag = "div",
  href,
  onClick,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dist = Math.sqrt(
        Math.pow(e.clientX - centerX, 2) + Math.pow(e.clientY - centerY, 2),
      );

      if (dist < radius) {
        setIsHovered(true);
        const pull = (1 - dist / radius) * strength;
        setPosition({
          x: (e.clientX - centerX) * pull,
          y: (e.clientY - centerY) * pull,
        });
      } else {
        setIsHovered(false);
        setPosition({ x: 0, y: 0 });
      }
    };

    const handleMouseLeave = () => {
      setIsHovered(false);
      setPosition({ x: 0, y: 0 });
    };

    el.addEventListener("mousemove", handleMouseMove);
    el.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      el.removeEventListener("mousemove", handleMouseMove);
      el.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [strength, radius]);

  return (
    <motion.div
      ref={ref as React.Ref<HTMLDivElement>}
      className={className}
      animate={{
        x: position.x,
        y: position.y,
        scale: isHovered ? 1.02 : 1,
      }}
      transition={{
        type: "spring",
        stiffness: 150,
        damping: 15,
        mass: 0.1,
      }}
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
    >
      {children}
    </motion.div>
  );
}
