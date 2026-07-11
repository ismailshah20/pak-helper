import { type Variants, type Transition } from "framer-motion";
import { useRef, useEffect, useState, useCallback, type RefObject } from "react";

// ═══════════════════════════════════════════════════════════════════════════════
// EASING CURVES — Premium feel
// ═══════════════════════════════════════════════════════════════════════════════

export const EASING = {
  /** Smooth, premium ease-out — use for most enter animations */
  premium: [0.16, 1, 0.3, 1] as [number, number, number, number],
  /** Spring-like, bouncy — use for playful elements */
  springy: [0.34, 1.56, 0.64, 1] as [number, number, number, number],
  /** Smooth deceleration */
  smooth: [0.25, 0.1, 0.25, 1] as [number, number, number, number],
  /** Sharp enter, long tail */
  sharp: [0.4, 0, 0.6, 1] as [number, number, number, number],
  /** Entrance with slight overshoot */
  entrance: [0.175, 0.885, 0.32, 1.275] as [number, number, number, number],
  /** Natural movement */
  natural: [0.45, 0.05, 0.55, 0.95] as [number, number, number, number],
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// TRANSITION PRESETS
// ═══════════════════════════════════════════════════════════════════════════════

export const TRANSITION = {
  /** Fast, snappy enter */
  fast: { duration: 0.2, ease: EASING.premium } as Transition,
  /** Default enter */
  default: { duration: 0.4, ease: EASING.premium } as Transition,
  /** Slow, deliberate */
  slow: { duration: 0.6, ease: EASING.premium } as Transition,
  /** Spring for interactive elements */
  spring: { type: "spring" as const, stiffness: 300, damping: 22, mass: 0.8 } as Transition,
  /** Soft spring */
  softSpring: { type: "spring" as const, stiffness: 200, damping: 18, mass: 0.6 } as Transition,
  /** Bouncy spring for attention */
  bouncy: { type: "spring" as const, stiffness: 400, damping: 15, mass: 0.5 } as Transition,
  /** Stagger delay generator */
  stagger: (delayPerChild: number = 0.05) => ({ staggerChildren: delayPerChild }) as Transition,
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// VARIANT PRESETS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Fade in from bottom — most common content reveal
 */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: EASING.premium },
  },
};

/**
 * Fade in from top (dropdowns, modals)
 */
export const fadeDown: Variants = {
  hidden: { opacity: 0, y: -16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: EASING.premium },
  },
};

/**
 * Scale in (badges, pills, modals)
 */
export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.35, ease: EASING.springy },
  },
};

/**
 * Slide in from left (sidebar items)
 */
export const slideLeft: Variants = {
  hidden: { opacity: 0, x: -16 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.35, ease: EASING.premium },
  },
};

/**
 * Slide in from right (panels, drawers)
 */
export const slideRight: Variants = {
  hidden: { opacity: 0, x: 24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.35, ease: EASING.premium },
  },
};

/**
 * Stagger container — parent for staggered children
 */
export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

/**
 * Stagger item — child of staggerContainer
 */
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: EASING.premium },
  },
};

/**
 * Stagger item that scales in
 */
export const staggerScale: Variants = {
  hidden: { opacity: 0, scale: 0.92, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.35, ease: EASING.springy },
  },
};

/**
 * Page enter / exit transition
 */
export const pageTransition: Variants = {
  initial: { opacity: 0, y: 20, scale: 0.98 },
  enter: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.5, ease: EASING.premium },
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.98,
    transition: { duration: 0.3, ease: EASING.premium },
  },
};

/**
 * Card hover (scale + lift)
 */
export const cardHover = {
  rest: { scale: 1, y: 0 },
  hover: {
    scale: 1.02,
    y: -4,
    transition: { duration: 0.3, ease: EASING.premium },
  },
  tap: {
    scale: 0.98,
    y: -1,
    transition: { duration: 0.15, ease: EASING.premium },
  },
};

/**
 * Button press
 */
export const buttonPress = {
  rest: { scale: 1 },
  hover: { scale: 1.03, transition: { duration: 0.2, ease: EASING.premium } },
  tap: { scale: 0.96, transition: { duration: 0.1, ease: EASING.premium } },
};

/**
 * Glow pulse (infinite)
 */
export const glowPulse: Variants = {
  animate: {
    boxShadow: [
      "0 0 20px rgba(124, 58, 237, 0.08)",
      "0 0 40px rgba(124, 58, 237, 0.16)",
      "0 0 20px rgba(124, 58, 237, 0.08)",
    ],
    transition: {
      duration: 3,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

/**
 * Float animation (infinite)
 */
export const float: Variants = {
  animate: {
    y: [0, -10, 0],
    rotate: [0, 0.5, -0.5, 0],
    transition: {
      duration: 6,
      repeat: Infinity,
      ease: EASING.natural,
    },
  },
};

/**
 * Breathing scale (infinite)
 */
export const breathe: Variants = {
  animate: {
    scale: [1, 1.05, 1],
    opacity: [0.7, 1, 0.7],
    transition: {
      duration: 3,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

/**
 * Skeleton shimmer
 */
export const shimmer: Variants = {
  animate: {
    backgroundPosition: ["-200% center", "200% center"],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: "linear",
    },
  },
};

/**
 * Rotate (infinite, for loading spinners)
 */
export const spin: Variants = {
  animate: {
    rotate: 360,
    transition: {
      duration: 1.5,
      repeat: Infinity,
      ease: "linear",
    },
  },
};

/**
 * Notification badge bounce
 */
export const badgeBounce: Variants = {
  initial: { scale: 0 },
  animate: {
    scale: [0, 1.3, 0.85, 1],
    transition: { duration: 0.5, ease: EASING.springy },
  },
};

/**
 * Accordion expand/collapse
 */
export const accordion: Variants = {
  collapsed: { height: 0, opacity: 0, overflow: "hidden" },
  expanded: {
    height: "auto",
    opacity: 1,
    overflow: "hidden",
    transition: { duration: 0.3, ease: EASING.premium },
  },
};

/**
 * List item add/remove
 */
export const listItem: Variants = {
  hidden: { opacity: 0, x: -20, height: 0 },
  visible: {
    opacity: 1,
    x: 0,
    height: "auto",
    transition: { duration: 0.3, ease: EASING.premium },
  },
  exit: {
    opacity: 0,
    x: 20,
    height: 0,
    transition: { duration: 0.2, ease: EASING.premium },
  },
};

/**
 * Notification toast slide
 */
export const toastSlide: Variants = {
  hidden: { opacity: 0, x: 80, scale: 0.92 },
  visible: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.4, ease: EASING.springy },
  },
  exit: {
    opacity: 0,
    x: 80,
    scale: 0.92,
    transition: { duration: 0.3, ease: EASING.premium },
  },
};

/**
 * Progress bar fill
 */
export const progressFill = (width: number) => ({
  hidden: { width: "0%" },
  visible: {
    width: `${width}%`,
    transition: { duration: 0.8, ease: EASING.premium, delay: 0.2 },
  },
});

/**
 * Magnetic hover effect (returns spring physics values)
 */
export const magneticHover = {
  rest: { x: 0, y: 0 },
  hover: { x: 0, y: 0 }, // Overridden dynamically
};

// ═══════════════════════════════════════════════════════════════════════════════
// HOOKS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Tracks mouse position relative to a ref element (for magnetic effects)
 */
export function useMousePosition() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [element, setElement] = useState<HTMLElement | null>(null);
  const ref = useCallback((node: HTMLElement | null) => {
    setElement(node);
  }, []);

  useEffect(() => {
    if (!element) return;
    const handleMouseMove = (e: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      setPosition({
        x: e.clientX - rect.left - rect.width / 2,
        y: e.clientY - rect.top - rect.height / 2,
      });
    };
    const handleMouseLeave = () => setPosition({ x: 0, y: 0 });
    element.addEventListener("mousemove", handleMouseMove);
    element.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      element.removeEventListener("mousemove", handleMouseMove);
      element.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [element]);

  return { ref, x: position.x, y: position.y };
}

/**
 * Tracks cursor position globally (for custom cursor)
 */
export function useGlobalMousePosition() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setPosition({ x: e.clientX, y: e.clientY });
    };
    const handleOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-cursor-hover]")) setIsHovering(true);
    };
    const handleOut = () => setIsHovering(false);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseover", handleOver);
    window.addEventListener("mouseout", handleOut);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseover", handleOver);
      window.removeEventListener("mouseout", handleOut);
    };
  }, []);

  return { ...position, isHovering };
}

/**
 * Detects when an element is in view (for scroll-triggered animations)
 */
export function useInViewport(
  options: { once?: boolean; margin?: string; threshold?: number } = { once: true, margin: "-50px" },
): [RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (options.once !== false) observer.unobserve(el);
        } else if (options.once === false) {
          setInView(false);
        }
      },
      { rootMargin: options.margin || "0px", threshold: options.threshold || 0 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [options.once, options.margin, options.threshold]);

  return [ref, inView];
}

/**
 * Animate a number from 0 to target
 */
export function useAnimatedCounter(
  target: number,
  duration: number = 1.5,
  delay: number = 0,
): number {
  const [count, setCount] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHasStarted(true);
          observer.unobserve(el);
        }
      },
      { rootMargin: "-50px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hasStarted) return;

    const startTime = performance.now() + delay * 1000;
    let rafId: number;

    const animate = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.min(elapsed / (duration * 1000), 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [hasStarted, target, duration, delay]);

  return count;
}

/**
 * Creates magnetic force values for an element following the cursor
 */
export function useMagneticEffect() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const distX = e.clientX - centerX;
      const distY = e.clientY - centerY;
      // Apply magnetic pull
      const pull = 0.3;
      setPosition({ x: distX * pull, y: distY * pull });
    };

    const handleMouseLeave = () => setPosition({ x: 0, y: 0 });

    el.addEventListener("mousemove", handleMouseMove);
    el.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      el.removeEventListener("mousemove", handleMouseMove);
      el.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return { ref, x: position.x, y: position.y };
}

/**
 * Parallax offset based on scroll position
 */
export function useParallax(speed: number = 0.5) {
  const [offset, setOffset] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleScroll = () => {
      const rect = el.getBoundingClientRect();
      const scrolled = window.innerHeight - rect.top;
      setOffset(scrolled * speed);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [speed]);

  return { ref, y: offset };
}

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generate staggered delay for list items
 */
export function staggerDelay(index: number, baseDelay: number = 0.05): number {
  return 0.1 + index * baseDelay;
}

/**
 * Distribute items into rows for staggered row-by-row reveal
 */
export function rowStagger(
  rowIndex: number,
  itemsPerRow: number,
  staggerPerRow: number = 0.1,
  staggerPerItem: number = 0.03,
): number {
  return 0.1 + rowIndex * staggerPerRow + (rowIndex % itemsPerRow) * staggerPerItem;
}
