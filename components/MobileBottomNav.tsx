"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  MessageCircle,
  Briefcase,
  Sparkles,
  UserCircle,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface NavTab {
  id: string;
  label: string;
  href: string;
  icon: React.ElementType;
  activeIcon?: React.ElementType;
}

interface QuickActionItem {
  id: string;
  label: string;
  icon: React.ElementType;
  href?: string;
  action?: () => void;
}

// ─── Data ────────────────────────────────────────────────────────────────────

const NAV_TABS: NavTab[] = [
  { id: "dashboard", label: "Home", href: "/dashboard", icon: LayoutDashboard },
  { id: "jobs", label: "Jobs", href: "/jobs", icon: Briefcase },
  { id: "chat", label: "AI Chat", href: "/chat", icon: MessageCircle },
  { id: "cv", label: "CV", href: "/cv", icon: Sparkles },
  { id: "profile", label: "Profile", href: "/profile", icon: UserCircle },
];

const QUICK_ACTIONS: QuickActionItem[] = [
  { id: "qa1", label: "New Chat", icon: MessageCircle, href: "/chat" },
  { id: "qa2", label: "Search Jobs", icon: Briefcase, href: "/jobs" },
  { id: "qa3", label: "Build CV", icon: Sparkles, href: "/cv" },
  { id: "qa4", label: "AI Workspace", icon: Sparkles, href: "/workspace" },
];

// ─── IOS Tab Indicator ───────────────────────────────────────────────────────

function TabIndicator({ layoutId }: { layoutId: string }) {
  return (
    <motion.div
      layoutId={layoutId}
      transition={{ type: "spring", stiffness: 500, damping: 35, mass: 0.8 }}
      className="absolute -top-px left-1/2 -translate-x-1/2 w-10 h-[3px] rounded-full bg-gradient-to-r from-primary to-accent"
    />
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// QUICK ACTION SHEET (iOS-style action sheet)
// ═══════════════════════════════════════════════════════════════════════════════

function QuickActionSheet({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Sheet */}
          <motion.div
            initial={{ y: "100%", opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.5 }}
            transition={{ type: "spring", stiffness: 400, damping: 35, mass: 0.9 }}
            className="fixed bottom-0 left-0 right-0 z-[91] pb-safe rounded-t-3xl bg-surface/95 backdrop-blur-2xl border-t border-white/[0.08] shadow-2xl"
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            {/* Header */}
            <div className="px-6 pb-4">
              <h3 className="text-lg font-bold text-white">Quick Actions</h3>
              <p className="text-xs text-white/40 mt-0.5">What would you like to do?</p>
            </div>

            {/* Actions grid */}
            <div className="px-4 pb-6 grid grid-cols-4 gap-3">
              {QUICK_ACTIONS.map((action, i) => {
                const Icon = action.icon;
                return (
                  <motion.button
                    key={action.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * i, duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    type="button"
                    onClick={() => {
                      onClose();
                      if (action.href) router.push(action.href);
                      action.action?.();
                    }}
                    className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white/[0.04] active:bg-white/[0.08] transition-colors active:scale-95"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/10 border border-white/[0.06] flex items-center justify-center">
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-[10px] font-semibold text-white/60 text-center leading-tight">
                      {action.label}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {/* Cancel button (iOS-style) */}
            <div className="px-4 pb-8">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3.5 rounded-2xl bg-white/[0.06] active:bg-white/[0.1] text-sm font-semibold text-white transition-all active:scale-[0.98]"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN BOTTOM NAV COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function MobileBottomNav() {
  const pathname = usePathname();
  const [showActions, setShowActions] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Track keyboard visibility
  useEffect(() => {
    setMounted(true);
    const handleResize = () => {
      if (typeof window !== "undefined" && window.visualViewport) {
        const isKeyboard =
          window.visualViewport.height < window.innerHeight * 0.8;
        setKeyboardOpen(isKeyboard);
      }
    };
    window.visualViewport?.addEventListener("resize", handleResize);
    return () =>
      window.visualViewport?.removeEventListener("resize", handleResize);
  }, []);

  // Determine active tab index
  const activeIndex = NAV_TABS.findIndex((tab) => pathname === tab.href || pathname.startsWith(tab.href + "/"));

  // Hide on keyboard open
  if (keyboardOpen) return null;

  // Don't render on desktop (>= 768px) or before mount
  if (!mounted) return <div className="h-[72px] pb-safe md:hidden" />;

  return (
    <>
      {/* Spacer for fixed bottom nav */}
      <div className="h-[72px] pb-safe md:hidden" />

      {/* Bottom Nav Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 md:hidden"
        style={{
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
      >
        {/* Glass background */}
        <div className="relative">
          {/* Gradient top border */}
          <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />

          {/* Background with blur */}
          <div className="absolute inset-0 bg-background/80 backdrop-blur-2xl saturate-[1.8]" />
          <div className="absolute inset-0 bg-gradient-to-t from-background/40 to-transparent" />

          {/* Tab bar content */}
          <div className="relative flex items-center justify-around h-16 px-1 pb-0">
            {NAV_TABS.map((tab, i) => {
              const Icon = tab.icon;
              const isActive = i === activeIndex;

              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  className="relative flex flex-col items-center justify-center flex-1 h-full min-w-0 active:scale-90 transition-transform duration-150 touch-target"
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  aria-label={tab.label}
                  aria-current={isActive ? "page" : undefined}
                >
                  {/* Active indicator */}
                  {isActive && <TabIndicator layoutId="mobile-nav-indicator" />}

                  {/* Icon container */}
                  <div className="relative flex items-center justify-center w-7 h-7 mb-0.5">
                    <motion.div
                      animate={
                        isActive
                          ? { scale: 1, y: 0 }
                          : { scale: 0.9, y: 0 }
                      }
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                      className={`transition-colors duration-200 ${
                        isActive
                          ? "text-primary"
                          : "text-white/40"
                      }`}
                    >
                      <Icon className="w-[22px] h-[22px]" />
                    </motion.div>

                    {/* Icon glow on active */}
                    {isActive && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 }}
                        className="absolute inset-0 rounded-full bg-primary/20 blur-md"
                      />
                    )}
                  </div>

                  {/* Label */}
                  <motion.span
                    animate={{
                      color: isActive
                        ? "rgb(255, 255, 255)"
                        : "rgba(255, 255, 255, 0.35)",
                      fontSize: isActive ? "10px" : "9px",
                    }}
                    transition={{ duration: 0.2 }}
                    className="text-[10px] font-semibold tracking-tight leading-none"
                  >
                    {tab.label}
                  </motion.span>

                  {/* Active dot indicator */}
                  {isActive && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Quick Action Sheet */}
      <QuickActionSheet isOpen={showActions} onClose={() => setShowActions(false)} />
    </>
  );
}
