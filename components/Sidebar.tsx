"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  MessageCircle,
  Briefcase,
  FileText,
  FileCode,
  Bot,
  ClipboardCheck,
  UserCircle,
  DollarSign,
  Mail,
  LogOut,
  Sparkles,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
  Settings,
  Search,
  HardDrive,
  Zap,
  Layers,
  ChevronRight,
  ArrowLeftRight,
  CheckCircle2,
  TrendingUp,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface SidebarSection {
  label: string;
  icon: React.ElementType;
  items: SidebarItem[];
  color: string;
}

interface SidebarItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
  shortcut?: string;
}

interface Workspace {
  id: string;
  name: string;
  initials: string;
  color: string;
}

// ─── Sidebar Data ────────────────────────────────────────────────────────────

const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    label: "Main",
    icon: Layers,
    color: "from-teal-500 to-emerald-500",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, shortcut: "1" },
      { label: "Chat", href: "/chat", icon: MessageCircle, badge: 2, shortcut: "2" },
      { label: "Jobs", href: "/jobs", icon: Briefcase, shortcut: "3" },
      { label: "Applications", href: "/applications", icon: FileText, shortcut: "4" },
    ],
  },
  {
    label: "Tools",
    icon: Zap,
    color: "from-violet-500 to-purple-500",
    items: [
      { label: "CV Builder", href: "/cv", icon: FileCode, shortcut: "5" },
      { label: "AI Workspace", href: "/workspace", icon: Bot, shortcut: "6" },
      { label: "Review", href: "/review", icon: ClipboardCheck, shortcut: "7" },
    ],
  },
  {
    label: "Account",
    icon: UserCircle,
    color: "from-amber-500 to-orange-500",
    items: [
      { label: "Profile", href: "/profile", icon: UserCircle, shortcut: "8" },
      { label: "Pricing", href: "/pricing", icon: DollarSign, shortcut: "9" },
      { label: "Contact", href: "/contact", icon: Mail, shortcut: "0" },
    ],
  },
];

const WORKSPACES: Workspace[] = [
  { id: "personal", name: "Personal", initials: "P", color: "from-teal-500 to-emerald-500" },
  { id: "work", name: "Work", initials: "W", color: "from-violet-500 to-purple-500" },
  { id: "team", name: "Team", initials: "T", color: "from-blue-500 to-cyan-500" },
];

const STORAGE_TOTAL = 500;
const STORAGE_USED = 187;

// ─── Motion Variants ─────────────────────────────────────────────────────────

const sidebarSpring = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
  mass: 0.8,
};

const tooltipVariants = {
  hidden: { opacity: 0, x: -6, scale: 0.96 },
  visible: { opacity: 1, x: 0, scale: 1, transition: { duration: 0.15, ease: [0.16, 1, 0.3, 1] } },
  exit: { opacity: 0, x: -6, scale: 0.96, transition: { duration: 0.1, ease: "easeOut" } },
};

const sectionVariants = {
  hidden: { height: 0, opacity: 0 },
  visible: { height: "auto", opacity: 1, transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } },
  exit: { height: 0, opacity: 0, transition: { duration: 0.2, ease: "easeInOut" } },
};

const itemVariants = {
  hidden: { opacity: 0, x: -8 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { delay: i * 0.03, duration: 0.2, ease: [0.16, 1, 0.3, 1] },
  }),
};

// ═══════════════════════════════════════════════════════════════════════════════
// TOOLTIP
// ═══════════════════════════════════════════════════════════════════════════════

function Tooltip({ children, label, shortcut, show }: { children: React.ReactNode; label: string; shortcut?: string; show: boolean }) {
  return (
    <div className="relative group/tooltip">
      {children}
      <AnimatePresence>
        {show && (
          <motion.div
            variants={tooltipVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute left-full ml-2.5 top-1/2 -translate-y-1/2 pointer-events-none z-50 flex items-center gap-2"
          >
            <div className="bg-surface/95 backdrop-blur-xl text-[11px] font-semibold text-white px-2.5 py-1.5 rounded-lg border border-white/[0.08] shadow-xl whitespace-nowrap flex items-center gap-2">
              <span>{label}</span>
              {shortcut && (
                <span className="text-[9px] text-white/30 bg-white/[0.06] px-1.5 py-0.5 rounded border border-white/[0.06]">
                  Alt+{shortcut}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// WORKSPACE SELECTOR
// ═══════════════════════════════════════════════════════════════════════════════

function WorkspaceSelector({ collapsed }: { collapsed: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(WORKSPACES[0]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2.5 w-full rounded-lg transition-all duration-200 group ${
          collapsed
            ? "justify-center p-2 hover:bg-white/[0.04]"
            : "px-2.5 py-2 hover:bg-white/[0.04]"
        }`}
        aria-label={`Current workspace: ${active.name}`}
      >
        <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${active.color} flex items-center justify-center text-white text-[10px] font-bold shadow-lg shrink-0 group-hover:scale-105 transition-transform`}>
          {active.initials}
        </div>
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden"
            >
              <span className="text-[12px] font-bold text-white/80 truncate group-hover:text-white transition-colors">
                {active.name}
              </span>
              <ChevronDown className={`w-3 h-3 text-white/30 transition-transform duration-200 shrink-0 ${isOpen ? "rotate-180" : ""}`} />
            </motion.div>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className={`absolute ${collapsed ? "left-full ml-2 top-0" : "left-0 top-full mt-1"} z-20 w-44 rounded-xl border border-white/[0.08] bg-surface/95 backdrop-blur-2xl shadow-2xl overflow-hidden`}
            >
              <div className="p-1 space-y-0.5">
                {WORKSPACES.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => { setActive(ws); setIsOpen(false); }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                      ws.id === active.id
                        ? "bg-white/[0.06] text-white"
                        : "text-white/50 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-md bg-gradient-to-br ${ws.color} flex items-center justify-center text-white text-[9px] font-bold shrink-0`}>
                      {ws.initials}
                    </div>
                    <span className="flex-1 text-left">{ws.name}</span>
                    {ws.id === active.id && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
                    )}
                  </button>
                ))}
              </div>
              <div className="p-1 border-t border-white/[0.06]">
                <button className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[10px] font-medium text-white/40 hover:text-white hover:bg-white/[0.04] transition-all">
                  <ArrowLeftRight className="w-3 h-3" />
                  Manage Workspaces
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STORAGE INDICATOR
// ═══════════════════════════════════════════════════════════════════════════════

function StorageIndicator({ collapsed }: { collapsed: boolean }) {
  const percentage = Math.round((STORAGE_USED / STORAGE_TOTAL) * 100);
  const isNearLimit = percentage > 80;

  return (
    <div className={`${collapsed ? "px-1.5" : "px-2.5"} py-2`}>
      <div className={`rounded-lg ${collapsed ? "p-1" : "p-2.5"} bg-white/[0.03] border border-white/[0.04]`}>
        <div className="flex items-center gap-2">
          <div className={`${isNearLimit ? "text-amber-400" : "text-white/40"} shrink-0`}>
            <HardDrive className={collapsed ? "w-4 h-4" : "w-3.5 h-3.5"} />
          </div>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="flex-1 min-w-0 overflow-hidden"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] font-semibold text-white/30 uppercase tracking-wider">Storage</span>
                  <span className="text-[9px] font-medium text-white/40">{STORAGE_USED}MB / {STORAGE_TOTAL}MB</span>
                </div>
                <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                    className={`h-full rounded-full ${
                      isNearLimit
                        ? "bg-gradient-to-r from-amber-500 to-orange-500"
                        : "bg-gradient-to-r from-teal-500 to-emerald-500"
                    }`}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {collapsed && (
          <div className="mt-1 h-0.5 rounded-full bg-white/[0.06] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
              className={`h-full rounded-full ${
                isNearLimit
                  ? "bg-gradient-to-r from-amber-500 to-orange-500"
                  : "bg-gradient-to-r from-teal-500 to-emerald-500"
              }`}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// NAV ITEM
// ═══════════════════════════════════════════════════════════════════════════════

function NavItem({
  item,
  isActive,
  collapsed,
  onNavigate,
}: {
  item: SidebarItem;
  isActive: boolean;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;

  return (
    <Tooltip label={item.label} shortcut={item.shortcut} show={collapsed}>
      <Link
        href={item.href}
        onClick={onNavigate}
        className={`group relative flex items-center gap-3 rounded-lg transition-all duration-200 ${
          collapsed
            ? "justify-center w-10 h-10 mx-auto"
            : "px-2.5 py-2"
        } ${isActive ? "text-white" : "text-white/40 hover:text-white/70"}`}
      >
        {/* Active gradient background */}
        {isActive && (
          <motion.div
            layoutId="sidebar-active-bg"
            transition={{ type: "spring", stiffness: 400, damping: 35 }}
            className={`absolute inset-0 rounded-lg bg-gradient-to-r from-primary/15 via-primary/10 to-transparent border border-primary/20 ${
              collapsed ? "mx-auto w-10" : ""
            }`}
          />
        )}

        {/* Active indicator bar */}
        {isActive && !collapsed && (
          <motion.div
            layoutId="sidebar-active-indicator"
            transition={{ type: "spring", stiffness: 400, damping: 35 }}
            className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full bg-gradient-to-b from-primary to-accent"
          />
        )}

        {/* AI Glow on hover */}
        <div className={`sidebar-item-active-glow ${isActive ? "show" : ""} group-hover:opacity-100`} />

        {/* Icon */}
        <div className="relative z-10 flex items-center justify-center transition-all duration-300">
          <motion.div
            whileHover={{ scale: 1.15 }}
            transition={{ duration: 0.2 }}
            className={`${isActive ? "text-primary" : "text-white/40 group-hover:text-white/70"} transition-colors duration-200`}
          >
            <Icon className="w-[18px] h-[18px]" />
          </motion.div>

          {/* Icon glow on active */}
          {isActive && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 rounded-full bg-primary/20 blur-md"
            />
          )}
        </div>

        {/* Label */}
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.12 }}
              className="relative z-10 text-[13px] font-medium truncate flex-1"
            >
              {item.label}
            </motion.span>
          )}
        </AnimatePresence>

        {/* Badge */}
        {item.badge && !collapsed && (
          <span className="relative z-10 ml-auto bg-primary/15 text-primary text-[9px] font-bold px-1.5 py-0.5 rounded-full border border-primary/25 min-w-[18px] text-center">
            {item.badge}
          </span>
        )}

        {/* Shortcut hint */}
        {item.shortcut && !collapsed && !isActive && (
          <span className="relative z-10 text-[9px] text-white/15 font-medium">{item.shortcut}</span>
        )}

        {/* Active dot (collapsed mode) */}
        {isActive && collapsed && (
          <motion.div
            layoutId="sidebar-active-dot"
            transition={{ type: "spring", stiffness: 400, damping: 35 }}
            className="absolute -right-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-primary"
          />
        )}
      </Link>
    </Tooltip>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SIDEBAR SECTION (EXPANDABLE GROUP)
// ═══════════════════════════════════════════════════════════════════════════════

function SidebarNavSection({
  section,
  collapsed,
  activePath,
  onNavigate,
  defaultExpanded,
}: {
  section: SidebarSection;
  collapsed: boolean;
  activePath: string;
  onNavigate: () => void;
  defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const SectionIcon = section.icon;

  // Auto-expand if any item in this section is active
  useEffect(() => {
    if (section.items.some((item) => item.href === activePath)) {
      setExpanded(true);
    }
  }, [activePath, section.items]);

  return (
    <div className="mb-0.5">
      {/* Section header */}
      <button
        type="button"
        onClick={() => !collapsed && setExpanded(!expanded)}
        className={`flex items-center w-full transition-all duration-200 group ${
          collapsed
            ? "justify-center py-2"
            : "justify-between px-2.5 py-1.5 hover:bg-white/[0.03] rounded-lg"
        }`}
      >
        {collapsed ? (
          <div className="w-6 h-px bg-white/[0.06]" />
        ) : (
          <>
            <div className="flex items-center gap-2">
              <SectionIcon className="w-3 h-3 text-white/20" />
              <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/20">
                {section.label}
              </span>
            </div>
            <motion.div
              animate={{ rotate: expanded ? 0 : -90 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown className="w-3 h-3 text-white/20" />
            </motion.div>
          </>
        )}
      </button>

      {/* Items */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            variants={!collapsed ? sectionVariants : undefined}
            initial={!collapsed ? "hidden" : undefined}
            animate={!collapsed ? "visible" : undefined}
            exit={!collapsed ? "exit" : undefined}
            className="overflow-hidden"
          >
            <div className={`${collapsed ? "space-y-0.5 py-1" : "space-y-0.5 px-1"}`}>
              {section.items.map((item, i) => (
                <motion.div
                  key={item.href}
                  custom={i}
                  variants={!collapsed ? itemVariants : undefined}
                  initial={!collapsed ? "hidden" : undefined}
                  animate={!collapsed ? "visible" : undefined}
                >
                  <NavItem
                    item={item}
                    isActive={activePath === item.href}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROFILE CARD
// ═══════════════════════════════════════════════════════════════════════════════

function ProfileCard({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={`${collapsed ? "px-1.5" : "px-2.5"} pb-1`}>
      <Link
        href="/profile"
        className={`group relative flex items-center gap-3 rounded-xl transition-all duration-300 ${
          collapsed
            ? "justify-center p-2 hover:bg-white/[0.04]"
            : "px-2.5 py-2 hover:bg-white/[0.04]"
        }`}
      >
        {/* Avatar with status */}
        <div className="relative shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-[11px] font-bold shadow-lg shadow-primary/20 group-hover:shadow-primary/40 transition-all duration-300 group-hover:scale-105">
            PK
          </div>
          <motion.span
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#05070A]"
          />
        </div>

        {/* Info */}
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="flex-1 min-w-0 overflow-hidden"
            >
              <p className="text-[12px] font-bold text-white truncate group-hover:text-primary transition-colors">
                Ali Khan
              </p>
              <p className="text-[9px] text-white/30 truncate">
                ali@example.com
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stats pill (non-collapsed) */}
        {!collapsed && (
          <div className="flex items-center gap-1.5 bg-primary/10 border border-primary/20 rounded-full px-2 py-0.5">
            <TrendingUp className="w-2.5 h-2.5 text-primary" />
            <span className="text-[9px] font-bold text-primary">Pro</span>
          </div>
        )}
      </Link>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN SIDEBAR COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

interface SidebarProps {
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
}

export default function Sidebar({ defaultCollapsed, onCollapsedChange }: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("sidebar-collapsed");
        if (saved !== null) return saved === "true";
      } catch {}
    }
    return defaultCollapsed ?? false;
  });
  const [hovered, setHovered] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const navRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Handle hydration
  useEffect(() => {
    setMounted(true);
  }, []);

  // Auto-expand on hover when collapsed
  const effectiveCollapsed = collapsed && !hovered;

  // Toggle collapse
  const toggleCollapsed = useCallback(() => {
    const newState = !collapsed;
    setCollapsed(newState);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("sidebar-collapsed", String(newState));
      } catch {}
    }
    onCollapsedChange?.(newState);
  }, [collapsed, onCollapsedChange]);

  // Keyboard shortcuts (Alt + number)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const key = e.key;
      // Flatten all items with shortcuts
      const allItems = SIDEBAR_SECTIONS.flatMap((s) => s.items).filter((i) => i.shortcut);
      const matched = allItems.find((i) => i.shortcut === key);
      if (matched) {
        e.preventDefault();
        router.push(matched.href);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Filter sections/items by search (MUST be before the early return — React Rules of Hooks)
  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return SIDEBAR_SECTIONS;
    const q = searchQuery.toLowerCase();
    return SIDEBAR_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.href.toLowerCase().includes(q)
      ),
    })).filter((s) => s.items.length > 0);
  }, [searchQuery]);

  // Don't render until mounted (SSR hydration)
  if (!mounted) {
    const width = effectiveCollapsed ? 64 : 220;
    return <div className="sidebar-spacer" style={{ width }} />;
  }

  // Calculate spacer width for the actual render
  const spacerWidth = effectiveCollapsed ? 64 : 220;

  return (
    <>
      {/* Spacer for the fixed sidebar */}
      <div
        className="sidebar-spacer"
        style={{ width: spacerWidth, minHeight: "100vh" }}
      />

      {/* Floating Sidebar */}
      <motion.aside
        onMouseEnter={() => collapsed && setHovered(true)}
        onMouseLeave={() => { setHovered(false); setSearchQuery(""); }}
        animate={{ width: effectiveCollapsed ? 64 : 220 }}
        transition={sidebarSpring}
        className="sidebar-floating"
      >
        {/* Animated gradient border */}
        <div className="sidebar-gradient-border" />

        {/* AI Glow beam */}
        <div className="sidebar-ai-glow" />

        {/* ── Logo + Collapse Toggle ──────────────────────────────── */}
        <div
          className={`flex items-center shrink-0 border-b border-white/[0.06] ${
            effectiveCollapsed ? "justify-center py-3" : "justify-between px-3 py-2.5"
          }`}
        >
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="relative">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/25 group-hover:shadow-primary/40 transition-all duration-300">
                <motion.div
                  whileHover={{ rotate: 12, scale: 1.1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 10 }}
                >
                  <Sparkles className="h-3.5 w-3.5 text-white" />
                </motion.div>
              </div>
              <div className="absolute -inset-1 rounded-lg bg-primary/20 blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </div>
            <AnimatePresence initial={false}>
              {!effectiveCollapsed && (
                <motion.span
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: 0.12 }}
                  className="text-sm font-extrabold text-white tracking-tight"
                >
                  PakHelper
                </motion.span>
              )}
            </AnimatePresence>
          </Link>

          {/* Collapse button */}
          <AnimatePresence initial={false}>
            {!effectiveCollapsed && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                onClick={toggleCollapsed}
                className="w-6 h-6 flex items-center justify-center rounded-md text-white/30 hover:text-white hover:bg-white/[0.06] transition-all duration-200"
                aria-label="Collapse sidebar"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Expand button (collapsed mode) */}
          {effectiveCollapsed && (
            <div className="absolute -right-3 top-3 z-50">
              <motion.button
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={toggleCollapsed}
                className="w-6 h-6 flex items-center justify-center rounded-full bg-surface border border-white/[0.08] text-white/40 hover:text-white hover:bg-white/[0.06] transition-all duration-200 shadow-lg"
                aria-label="Expand sidebar"
              >
                <PanelRightOpen className="w-3 h-3" />
              </motion.button>
            </div>
          )}
        </div>

        {/* ── Workspace Selector ─────────────────────────────────── */}
        <div className={`${effectiveCollapsed ? "px-1.5 pt-2" : "px-2 pt-2 pb-1"}`}>
          <WorkspaceSelector collapsed={effectiveCollapsed} />
        </div>

        {/* ── Search (expanded only) ─────────────────────────────── */}
        <AnimatePresence>
          {!effectiveCollapsed && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="px-2 py-1.5"
            >
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-white/20" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter..."
                  className="w-full bg-white/[0.04] border border-white/[0.06] rounded-lg pl-7 pr-2 py-1.5 text-[11px] text-white/60 placeholder:text-white/20 outline-none focus:border-primary/30 focus:bg-white/[0.06] transition-all"
                  spellCheck={false}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Navigation ─────────────────────────────────────────── */}
        <nav
          ref={navRef}
          className="flex-1 overflow-y-auto overflow-x-hidden py-1 scrollbar-none"
        >
          {filteredSections.map((section) => (
            <SidebarNavSection
              key={section.label}
              section={section}
              collapsed={effectiveCollapsed}
              activePath={pathname}
              onNavigate={() => setSearchQuery("")}
              defaultExpanded={!searchQuery.trim()}
            />
          ))}

          {/* No results state */}
          {filteredSections.length === 0 && !effectiveCollapsed && (
            <div className="px-4 py-8 text-center">
              <Search className="w-5 h-5 text-white/10 mx-auto mb-2" />
              <p className="text-[11px] text-white/20">No results found</p>
            </div>
          )}
        </nav>

        {/* ── Bottom Section ─────────────────────────────────────── */}
        <div className="shrink-0">
          {/* Storage Indicator */}
          <StorageIndicator collapsed={effectiveCollapsed} />

          {/* Divider */}
          <div className="mx-2.5 h-px bg-white/[0.06]" />

          {/* Profile + Logout */}
          <div className={`${effectiveCollapsed ? "px-0" : "px-0"} py-2 space-y-0.5`}>
            <ProfileCard collapsed={effectiveCollapsed} />

            {/* Logout */}
            <Tooltip label="Sign Out" show={effectiveCollapsed}>
              <button
                type="button"
                className={`group relative flex items-center gap-3 rounded-lg transition-all duration-200 ${
                  effectiveCollapsed
                    ? "justify-center w-10 h-10 mx-auto"
                    : "w-full px-2.5 py-2"
                } text-white/30 hover:text-rose-400 hover:bg-rose-500/5`}
              >
                <div className="absolute inset-0 rounded-lg bg-rose-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                <motion.div whileHover={{ scale: 1.1 }} transition={{ duration: 0.2 }} className="relative z-10">
                  <LogOut className="w-[18px] h-[18px]" />
                </motion.div>
                <AnimatePresence initial={false}>
                  {!effectiveCollapsed && (
                    <motion.span
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -4 }}
                      transition={{ duration: 0.12 }}
                      className="relative z-10 text-[13px] font-medium"
                    >
                      Sign Out
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </Tooltip>
          </div>
        </div>
      </motion.aside>
    </>
  );
}
