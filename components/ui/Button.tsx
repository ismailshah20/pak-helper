"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Check, X, type LucideIcon } from "lucide-react";
import Link from "next/link";

// ─── Types ───────────────────────────────────────────────────────────────────

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "gradient" | "outline";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

interface ButtonBaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  success?: boolean;
  error?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  iconPosition?: "left" | "right";
  children: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
  noRipple?: boolean;
  shimmer?: boolean;
  /** Enable magnetic hover effect (default: true) */
  magnetic?: boolean;
  /** Magnetic pull strength (0-1, default: 0.25) */
  magneticStrength?: number;
}

type ButtonAsButton = ButtonBaseProps & {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: "button" | "submit" | "reset";
  href?: never;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonBaseProps | "onClick" | "type">;

type ButtonAsLink = ButtonBaseProps & {
  href: string;
  target?: string;
  rel?: string;
  onClick?: never;
  type?: never;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof ButtonBaseProps | "href" | "target" | "rel">;

type ButtonProps = ButtonAsButton | ButtonAsLink;

// ─── Variant styles ─────────────────────────────────────────────────────────

const VARIANT_STYLES: Record<ButtonVariant, {
  base: string;
  glow: string;
  active: string;
  disabledText: string;
}> = {
  primary: {
    base: "bg-primary text-white shadow-lg shadow-primary/25",
    glow: "hover:bg-primary-hover hover:shadow-primary/40",
    active: "",
    disabledText: "opacity-40 cursor-not-allowed saturate-50",
  },
  secondary: {
    base: "bg-surface text-white border border-border shadow-lg shadow-black/20",
    glow: "hover:bg-surface-elevated hover:border-primary/30",
    active: "",
    disabledText: "opacity-30 cursor-not-allowed",
  },
  danger: {
    base: "bg-danger/90 text-white shadow-lg shadow-danger/25",
    glow: "hover:bg-danger hover:shadow-danger/40",
    active: "",
    disabledText: "opacity-40 cursor-not-allowed",
  },
  ghost: {
    base: "text-text-secondary hover:text-white",
    glow: "hover:bg-white/[0.04]",
    active: "",
    disabledText: "opacity-30 cursor-not-allowed",
  },
  gradient: {
    base: "text-white shadow-lg",
    glow: "",
    active: "",
    disabledText: "opacity-40 cursor-not-allowed saturate-50",
  },
  outline: {
    base: "text-text-secondary border border-border hover:text-white shadow-lg shadow-black/10",
    glow: "hover:bg-white/[0.04] hover:border-primary/30",
    active: "",
    disabledText: "opacity-30 cursor-not-allowed",
  },
};

const SIZE_STYLES: Record<ButtonSize, {
  padding: string; text: string; iconSize: string; gap: string;
}> = {
  sm: { padding: "px-3 py-1.5", text: "text-[11px] font-bold", iconSize: "w-3.5 h-3.5", gap: "gap-1.5" },
  md: { padding: "px-4 py-2.5", text: "text-xs font-bold", iconSize: "w-4 h-4", gap: "gap-2" },
  lg: { padding: "px-5 py-3", text: "text-sm font-bold", iconSize: "w-4 h-4", gap: "gap-2" },
  xl: { padding: "px-6 py-3.5", text: "text-[15px] font-bold", iconSize: "w-5 h-5", gap: "gap-2.5" },
};

const GRADIENT_BG = "bg-gradient-to-r from-primary via-primary-hover to-accent";
const GRADIENT_HOVER = "hover:from-primary-hover hover:via-primary hover:to-accent-hover";
const GRADIENT_SHADOW = "shadow-primary/30 hover:shadow-primary/50";

// ─── Ripple ──────────────────────────────────────────────────────────────────

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

function RippleEffect({ ripples }: { ripples: Ripple[] }) {
  return (
    <>
      {ripples.map((ripple) => (
        <motion.span
          key={ripple.id}
          initial={{ width: 0, height: 0, opacity: 0.4, x: ripple.x, y: ripple.y }}
          animate={{
            width: ripple.size,
            height: ripple.size,
            opacity: 0,
            x: ripple.x - ripple.size / 2,
            y: ripple.y - ripple.size / 2,
          }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="absolute rounded-full bg-white/30 pointer-events-none"
          style={{ borderRadius: "50%", willChange: "width, height, opacity" }}
        />
      ))}
    </>
  );
}

// ─── Check / X circle burst ─────────────────────────────────────────────────

function StatusBurst({ type, iconSize }: { type: "success" | "error"; iconSize: string }) {
  const isSuccess = type === "success";
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.3, rotate: -45 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ type: "spring", stiffness: 400, damping: 18 }}
      className="relative flex items-center justify-center"
    >
      {/* Ring burst */}
      <motion.span
        initial={{ scale: 0, opacity: 0.6 }}
        animate={{ scale: 2.5, opacity: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={`absolute inset-0 rounded-full ${isSuccess ? "bg-emerald-400" : "bg-rose-400"}`}
      />
      {/* Background circle */}
      <span
        className={`absolute inset-0 rounded-full ${isSuccess ? "bg-emerald-500/20" : "bg-rose-500/20"}`}
      />
      {/* Icon */}
      {isSuccess ? (
        <Check className={`${iconSize} text-emerald-400 relative z-10`} />
      ) : (
        <X className={`${iconSize} text-rose-400 relative z-10`} />
      )}
    </motion.span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN BUTTON
// ═══════════════════════════════════════════════════════════════════════════════

export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    size = "lg",
    loading = false,
    success = false,
    error: hasError = false,
    disabled = false,
    icon: Icon,
    iconPosition = "left",
    children,
    className = "",
    fullWidth = false,
    noRipple = false,
    shimmer = true,
    magnetic = true,
    magneticStrength = 0.25,
    ...rest
  } = props;

  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [magnetPos, setMagnetPos] = useState({ x: 0, y: 0 });
  const [isMagnetHovered, setIsMagnetHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [iconHovered, setIconHovered] = useState(false);
  const buttonRef = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
  const rippleIdRef = useRef(0);

  const v = VARIANT_STYLES[variant];
  const s = SIZE_STYLES[size];
  const isDisabled = disabled || loading;
  const isLink = "href" in props && !!props.href;
  const showStatus = success || hasError;
  const showContent = !loading && !showStatus;

  // ── Magnetic hover effect ─────────────────────────────────────────────
  useEffect(() => {
    if (!magnetic || isDisabled) return;
    const el = buttonRef.current;
    if (!el) return;

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.sqrt(
        Math.pow(e.clientX - cx, 2) + Math.pow(e.clientY - cy, 2),
      );
      const radius = Math.max(rect.width, rect.height) * 2.5;
      if (dist < radius) {
        setIsMagnetHovered(true);
        const pull = (1 - dist / radius) * magneticStrength;
        setMagnetPos({
          x: (e.clientX - cx) * pull,
          y: (e.clientY - cy) * pull,
        });
      } else {
        setIsMagnetHovered(false);
        setMagnetPos({ x: 0, y: 0 });
      }
    };
    const handleLeave = () => {
      setIsMagnetHovered(false);
      setMagnetPos({ x: 0, y: 0 });
    };

    el.addEventListener("mousemove", handleMove);
    el.addEventListener("mouseleave", handleLeave);
    return () => {
      el.removeEventListener("mousemove", handleMove);
      el.removeEventListener("mouseleave", handleLeave);
    };
  }, [magnetic, magneticStrength, isDisabled]);

  // ── Ripple handler ────────────────────────────────────────────────────
  const handleRipple = useCallback((e: React.MouseEvent) => {
    if (noRipple || isDisabled) return;
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.2;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = ++rippleIdRef.current;
    setRipples((prev) => [...prev, { id, x, y, size }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 700);
  }, [noRipple, isDisabled]);

  // ── Icon rotation on hover ────────────────────────────────────────────
  const iconRotate = iconHovered ? 12 : 0;

  // ── Common classes ────────────────────────────────────────────────────
  const commonClasses = [
    "relative inline-flex items-center justify-center overflow-hidden",
    "outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "select-none",
    "transition-all duration-300",
    "rounded-xl",
    s.text,
    s.padding,
    s.gap,
    fullWidth ? "w-full" : "",
    v.base,
    !isDisabled ? v.glow : "",
    isDisabled ? v.disabledText : "",
    variant === "gradient" && !isDisabled ? `${GRADIENT_BG} ${GRADIENT_HOVER} ${GRADIENT_SHADOW}` : "",
    variant === "primary" && !isDisabled ? "hover:shadow-lg" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ── Shimmer overlay ───────────────────────────────────────────────────
  const shimmerOverlay = shimmer && variant !== "ghost" && !isDisabled ? (
    <span
      className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.1),transparent)] bg-[length:200%_100%] opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none animate-shimmer"
      aria-hidden="true"
    />
  ) : null;

  // ── Glow overlay ──────────────────────────────────────────────────────
  const glowOverlay = !isDisabled && (variant === "primary" || variant === "gradient" || variant === "danger") ? (
    <motion.span
      className="absolute -inset-1 rounded-xl bg-current blur-xl pointer-events-none"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={isMagnetHovered ? { opacity: 0.12, scale: 1.05 } : { opacity: 0, scale: 0.8 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      aria-hidden="true"
    />
  ) : null;

  // ── Loading spinner ───────────────────────────────────────────────────
  const spinner = (
    <motion.span
      key="spinner"
      initial={{ opacity: 0, scale: 0.5, rotate: -90 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.5 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
      className="flex items-center"
      aria-hidden="true"
    >
      <Loader2 className={`${s.iconSize} animate-spin`} />
    </motion.span>
  );

  // ── Content layout ────────────────────────────────────────────────────
  const content = (
    <motion.span
      className="relative z-10 flex items-center gap-2"
      animate={{ x: magnetPos.x, y: magnetPos.y }}
      transition={{ type: "spring", stiffness: 150, damping: 15, mass: 0.1 }}
    >
      {/* Ripples */}
      <AnimatePresence>
        {ripples.length > 0 && <RippleEffect ripples={ripples} />}
      </AnimatePresence>

      {/* Glow behind */}
      {glowOverlay}

      {/* Shimmer */}
      {shimmerOverlay}

      {/* Inner content */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.span
            key="loading"
            className="flex items-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {spinner}
            <span>{children}</span>
          </motion.span>
        ) : success ? (
          <motion.span
            key="success"
            className="flex items-center gap-2"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
          >
            <StatusBurst type="success" iconSize={s.iconSize} />
            <span>{children}</span>
          </motion.span>
        ) : hasError ? (
          <motion.span
            key="error"
            className="flex items-center gap-2"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
          >
            <motion.span
              className="flex items-center"
              animate={{ x: [0, -3, 3, -3, 3, 0] }}
              transition={{ duration: 0.4 }}
            >
              <StatusBurst type="error" iconSize={s.iconSize} />
            </motion.span>
            <span>{children}</span>
          </motion.span>
        ) : (
          <motion.span
            key="content"
            className="flex items-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {iconPosition === "left" && Icon && (
              <motion.span
                className="flex items-center shrink-0"
                animate={{ rotate: iconRotate, scale: isMagnetHovered ? 1.15 : 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 12 }}
                aria-hidden="true"
              >
                <Icon className={s.iconSize} />
              </motion.span>
            )}
            <span>{children}</span>
            {iconPosition === "right" && Icon && (
              <motion.span
                className="flex items-center shrink-0"
                animate={{ rotate: iconRotate, scale: isMagnetHovered ? 1.15 : 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 12 }}
                aria-hidden="true"
              >
                <Icon className={s.iconSize} />
              </motion.span>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  );

  // ── Spring press animation wrapper ────────────────────────────────────
  const pressAnim = isPressed && !isDisabled ? { scale: 0.97 } : { scale: 1 };

  // ── Render as Link ────────────────────────────────────────────────────
  if (isLink) {
    const { href, target, rel, ...linkRest } = props as ButtonAsLink;
    return (
      <Link
        ref={buttonRef as React.Ref<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        className={`group ${commonClasses}`}
        onClick={handleRipple as unknown as React.MouseEventHandler<HTMLAnchorElement>}
        onMouseEnter={() => { setIconHovered(true); setIsMagnetHovered(true); }}
        onMouseLeave={() => { setIconHovered(false); setIsMagnetHovered(false); setMagnetPos({ x: 0, y: 0 }); }}
        onMouseDown={() => setIsPressed(true)}
        onMouseUp={() => setIsPressed(false)}
        aria-disabled={isDisabled}
        tabIndex={isDisabled ? -1 : undefined}
        {...(linkRest as Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "target" | "rel">)}
      >
        <motion.span
          className="flex items-center justify-center"
          animate={pressAnim}
          transition={{ type: "spring", stiffness: 500, damping: 20 }}
        >
          {content}
        </motion.span>
      </Link>
    );
  }

  // ── Render as Button ──────────────────────────────────────────────────
  const { onClick, type = "button", ...buttonRest } = props as ButtonAsButton;

  return (
    <button
      ref={buttonRef as React.Ref<HTMLButtonElement>}
      type={type}
      disabled={isDisabled}
      className={`group ${commonClasses}`}
      onClick={(e) => {
        handleRipple(e);
        onClick?.(e);
      }}
      onMouseEnter={() => setIconHovered(true)}
      onMouseLeave={() => { setIconHovered(false); setIsMagnetHovered(false); setMagnetPos({ x: 0, y: 0 }); }}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      aria-busy={loading}
      {...(buttonRest as Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type" | "disabled" | "onClick">)}
    >
      <motion.span
        className="flex items-center justify-center"
        animate={pressAnim}
        transition={{ type: "spring", stiffness: 500, damping: 20 }}
      >
        {content}
      </motion.span>
    </button>
  );
}
