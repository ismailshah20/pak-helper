"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Home,
  Briefcase,
  FileText,
  DollarSign,
  Mail,
  Menu,
  X,
  UserCircle,
  Zap,
  LayoutDashboard,
  FileCode,
  Bell,
  ChevronDown,
  LogOut,
  Settings,
  Search,
  Command,
  Sun,
  Moon,
  HelpCircle,
  MessageCircle,
  Bot,
  Layout,
  Users,
  Globe,
  Clock,
  Keyboard,
  ArrowRight,
  CheckCircle,
  Star,
  TrendingUp,
  ChevronRight,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  icon: React.ElementType;
  color: string;
  unread: boolean;
}

interface Workspace {
  id: string;
  name: string;
  icon: React.ElementType;
  color: string;
  active: boolean;
}

interface QuickAction {
  id: string;
  label: string;
  icon: React.ElementType;
  shortcut?: string;
  href?: string;
  action?: () => void;
}

interface ThemeOption {
  id: "light" | "dark" | "system";
  label: string;
  icon: React.ElementType;
}

// ─── Data ────────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  { name: "Home", href: "/", icon: Home },
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Jobs", href: "/jobs", icon: Briefcase },
  { name: "Applications", href: "/applications", icon: FileText },
  { name: "CV", href: "/cv", icon: FileCode },
  { name: "Pricing", href: "/pricing", icon: DollarSign },
  { name: "Contact", href: "/contact", icon: Mail },
];

const WORKSPACES: Workspace[] = [
  { id: "personal", name: "Personal", icon: UserCircle, color: "from-teal-500 to-emerald-500", active: true },
  { id: "work", name: "Work", icon: Briefcase, color: "from-violet-500 to-purple-500", active: false },
  { id: "team", name: "Team", icon: Users, color: "from-blue-500 to-cyan-500", active: false },
];

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  { id: "n1", title: "Job match found", desc: "3 new React Developer jobs in Lahore", time: "2m ago", icon: Briefcase, color: "teal", unread: true },
  { id: "n2", title: "Application submitted", desc: "Software Engineer at Systems Ltd", time: "1h ago", icon: FileText, color: "blue", unread: true },
  { id: "n3", title: "CV download ready", desc: "Your premium CV template is ready", time: "3h ago", icon: FileCode, color: "amber", unread: true },
  { id: "n4", title: "Profile view", desc: "Your profile was viewed by 3 recruiters", time: "5h ago", icon: UserCircle, color: "violet", unread: false },
  { id: "n5", title: "Interview reminder", desc: "Technical interview at 2:00 PM tomorrow", time: "1d ago", icon: Clock, color: "rose", unread: false },
];

const QUICK_ACTIONS: QuickAction[] = [
  { id: "qa1", label: "Open Chat", icon: MessageCircle, shortcut: "G C", href: "/chat" },
  { id: "qa2", label: "Build CV", icon: FileCode, shortcut: "G V", href: "/cv" },
  { id: "qa3", label: "Find Jobs", icon: Briefcase, shortcut: "G J", href: "/jobs" },
  { id: "qa4", label: "AI Workspace", icon: Bot, shortcut: "G W", href: "/workspace" },
  { id: "qa5", label: "Dashboard", icon: LayoutDashboard, shortcut: "G D", href: "/dashboard" },
  { id: "qa6", label: "Applications", icon: FileText, shortcut: "G A", href: "/applications" },
];

const SEARCH_SUGGESTIONS = [
  { label: "React Developer Jobs", icon: Briefcase },
  { label: "University Admission Forms", icon: FileText },
  { label: "CNIC Renewal Guide", icon: FileCode },
  { label: "CV Templates", icon: FileCode },
  { label: "Pakistan Job Market", icon: TrendingUp },
];

// ─── Motion Variants ─────────────────────────────────────────────────────────

const fadeInScale = {
  initial: { opacity: 0, scale: 0.95, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.15, ease: [0.16, 1, 0.3, 1] } },
  exit: { opacity: 0, scale: 0.95, y: -4, transition: { duration: 0.1, ease: "easeOut" } },
};

const slideDownList = {
  initial: { opacity: 0, y: -8, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } },
  exit: { opacity: 0, y: -8, scale: 0.97, transition: { duration: 0.15, ease: "easeOut" } },
};



// ═══════════════════════════════════════════════════════════════════════════════
// COMMAND PALETTE / SPOTLIGHT SEARCH
// ═══════════════════════════════════════════════════════════════════════════════

function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Filter quick actions based on query
  const filteredActions = useMemo(() => {
    if (!query.trim()) return QUICK_ACTIONS;
    const q = query.toLowerCase();
    return QUICK_ACTIONS.filter(
      (a) => a.label.toLowerCase().includes(q) || a.shortcut?.toLowerCase().includes(q)
    );
  }, [query]);

  const filteredSuggestions = useMemo(() => {
    if (!query.trim()) return SEARCH_SUGGESTIONS;
    const q = query.toLowerCase();
    return SEARCH_SUGGESTIONS.filter((s) => s.label.toLowerCase().includes(q));
  }, [query]);

  const allResults = useMemo(() => {
    const results: { type: "action" | "suggestion"; data: QuickAction | typeof SEARCH_SUGGESTIONS[0] }[] = [];
    filteredActions.forEach((a) => results.push({ type: "action", data: a }));
    filteredSuggestions.forEach((s) => results.push({ type: "suggestion", data: s }));
    return results;
  }, [filteredActions, filteredSuggestions]);

  // Reset on open/close
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % Math.max(allResults.length, 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + Math.max(allResults.length, 1)) % Math.max(allResults.length, 1));
      }
      if (e.key === "Enter" && allResults.length > 0) {
        e.preventDefault();
        const idx = Math.min(activeIndex, allResults.length - 1);
        const result = allResults[idx];
        if (result.type === "action") {
          const action = result.data as QuickAction;
          if (action.href) {
            router.push(action.href);
          }
          action.action?.();
        }
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, allResults, activeIndex, onClose]);

  // Scroll active index into view
  useEffect(() => {
    if (!resultsRef.current) return;
    const activeEl = resultsRef.current.querySelector(`[data-index="${activeIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="spotlight-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="spotlight-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input */}
            <div className="spotlight-input-wrapper">
              <Search className="w-5 h-5 text-white/30 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
                placeholder="Search pages, actions, or anything..."
                className="spotlight-input"
                spellCheck={false}
                autoComplete="off"
              />
              <div className="spotlight-shortcuts">
                <span className="spotlight-shortcut-key">ESC</span>
              </div>
            </div>

            {/* Results */}
            <div ref={resultsRef} className="max-h-[360px] overflow-y-auto p-2 space-y-0.5">
              {/* Quick Actions */}
              {filteredActions.length > 0 && (
                <div>
                  <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/20">
                    Quick Actions
                  </div>
                  {filteredActions.map((action, idx) => (                    <button
                          key={action.id}
                          data-index={idx}
                          onClick={() => {
                            if (action.href) router.push(action.href);
                            action.action?.();
                            onClose();
                          }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 ${
                        activeIndex === idx
                          ? "bg-white/[0.08] text-white"
                          : "text-white/60 hover:text-white hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        activeIndex === idx ? "bg-primary/20 text-primary" : "bg-white/[0.04] text-white/40"
                      }`}>
                        <action.icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="flex-1 text-left">{action.label}</span>
                      {action.shortcut && (
                        <span className="flex items-center gap-1 text-[10px] text-white/20">
                          {action.shortcut.split(" ").map((key, i) => (
                            <span key={i} className="spotlight-shortcut-key">{key}</span>
                          ))}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {/* Search Suggestions */}
              {filteredSuggestions.length > 0 && (
                <div>
                  <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/20">
                    {query ? "Search Suggestions" : "Popular Searches"}
                  </div>
                  {filteredSuggestions.map((suggestion, idx) => {
                    const globalIdx = filteredActions.length + idx;
                    return (
                      <button
                        key={suggestion.label}
                        data-index={globalIdx}
                        onClick={() => { setQuery(suggestion.label); onClose(); }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 ${
                          activeIndex === globalIdx
                            ? "bg-white/[0.08] text-white"
                            : "text-white/60 hover:text-white hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          activeIndex === globalIdx ? "bg-teal-500/20 text-teal-400" : "bg-white/[0.04] text-white/40"
                        }`}>
                          <suggestion.icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="flex-1 text-left">{suggestion.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-white/20" />
                      </button>
                    );
                  })}
                </div>
              )}

              {allResults.length === 0 && (
                <div className="py-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-3">
                    <Search className="w-5 h-5 text-white/20" />
                  </div>
                  <p className="text-sm text-white/30">No results found</p>
                  <p className="text-[11px] text-white/15 mt-1">Try a different search term</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/[0.06] bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-[10px] text-white/20">
                  <Keyboard className="w-3 h-3" />
                  <span>Navigate</span>
                  <span className="spotlight-shortcut-key">↑↓</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-white/20">
                  <span>Open</span>
                  <span className="spotlight-shortcut-key">↵</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-white/20">
                <span>Close</span>
                <span className="spotlight-shortcut-key">ESC</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPACT LOGO (mobile-optimized inline in header)
// ═══════════════════════════════════════════════════════════════════════════════
// Inline logo is used directly in the header to support responsive sizing.
// No separate AnimatedLogo component to avoid code duplication.

// ═══════════════════════════════════════════════════════════════════════════════
// SEARCH BUTTON
// ═══════════════════════════════════════════════════════════════════════════════

function SearchButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/[0.1] transition-all duration-200 min-w-[160px]"
    >
      <Search className="w-3.5 h-3.5 text-white/30 group-hover:text-white/50 transition-colors" />
      <span className="text-[11px] text-white/25 group-hover:text-white/40 transition-colors">Search...</span>
      <div className="flex items-center gap-0.5 ml-auto">
        <span className="spotlight-shortcut-key"><Command className="w-2.5 h-2.5" /></span>
        <span className="spotlight-shortcut-key">K</span>
      </div>
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DESKTOP NAV LINK
// ═══════════════════════════════════════════════════════════════════════════════

function DesktopNavLink({ href, name, icon: Icon, isActive }: { href: string; name: string; icon: React.ElementType; isActive: boolean }) {
  return (
    <Link
      href={href}
      className={`relative flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-all duration-200 group rounded-lg ${
        isActive
          ? "text-white"
          : "text-white/50 hover:text-white hover:bg-white/[0.04]"
      }`}
    >
      <Icon className="h-4 w-4 transition-all duration-300 group-hover:scale-110 group-hover:text-teal-400" />

      {/* Active indicator */}
      {isActive && (
        <motion.div
          layoutId="nav-active-line"
          className="absolute -bottom-[1px] left-3 right-3 h-[2px] rounded-full bg-gradient-to-r from-teal-400 to-emerald-400"
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
        />
      )}

      <span className="relative">
        {name}
        <span className="absolute -bottom-0.5 left-0 right-0 h-[1.5px] bg-gradient-to-r from-teal-400/60 to-emerald-400/60 rounded-full scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
      </span>

      {/* Active bg */}
      {isActive && (
        <div className="absolute inset-0 rounded-lg bg-white/[0.04] -z-10" />
      )}
    </Link>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// WORKSPACE SWITCHER
// ═══════════════════════════════════════════════════════════════════════════════

function WorkspaceSwitcher() {
  const [isOpen, setIsOpen] = useState(false);
  const activeWorkspace = WORKSPACES.find((w) => w.active) || WORKSPACES[0];
  const Icon = activeWorkspace.icon;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-white/[0.06] hover:bg-white/[0.04] hover:border-white/[0.1] transition-all duration-200 group"
        aria-label="Switch workspace"
      >
        <div className={`w-6 h-6 rounded-md bg-gradient-to-br ${activeWorkspace.color} flex items-center justify-center`}>
          <Icon className="w-3 h-3 text-white" />
        </div>
        <span className="text-xs font-semibold text-white/60 group-hover:text-white/80 transition-colors hidden sm:block">
          {activeWorkspace.name}
        </span>
        <ChevronDown className={`w-3 h-3 text-white/30 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <motion.div
              {...fadeInScale}
              className="absolute left-0 top-full mt-1.5 z-20 w-48 rounded-xl border border-white/[0.08] bg-surface/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-1.5 space-y-0.5">
                {WORKSPACES.map((ws) => {
                  const Icon = ws.icon;
                  const isActive = ws.active;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                        isActive
                          ? "bg-white/[0.06] text-white"
                          : "text-white/50 hover:text-white hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-md bg-gradient-to-br ${ws.color} flex items-center justify-center shrink-0`}>
                        <Icon className="w-3 h-3 text-white" />
                      </div>
                      <span className="flex-1 text-left">{ws.name}</span>
                      {isActive && (
                        <CheckCircle className="w-3.5 h-3.5 text-teal-400" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="p-1.5 border-t border-white/[0.06]">
                <button className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-white/50 hover:text-white hover:bg-white/[0.04] transition-all">
                  <Layout className="w-3.5 h-3.5" />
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
// NOTIFICATION CENTER
// ═══════════════════════════════════════════════════════════════════════════════

function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState(DEFAULT_NOTIFICATIONS);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const unreadCount = notifications.filter((n) => n.unread).length;
  const filteredNotifs = filter === "unread"
    ? notifications.filter((n) => n.unread)
    : notifications;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const toggleRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n))
    );
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-all duration-200"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-0.5 -right-0.5 w-[17px] h-[17px] rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-[7px] font-bold text-white flex items-center justify-center shadow-lg shadow-teal-500/30"
          >
            {unreadCount}
          </motion.span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <motion.div
              {...slideDownList}
              className="absolute right-0 top-full mt-1.5 z-20 w-80 rounded-xl border border-white/[0.08] bg-surface/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/25">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-[10px] font-semibold text-teal-400 hover:text-teal-300 transition-colors"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {/* Filter tabs */}
              <div className="flex gap-1 px-3 pt-2 pb-1">
                {(["all", "unread"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`text-[10px] font-semibold px-2.5 py-1 rounded-md transition-all ${
                      filter === f
                        ? "bg-white/[0.08] text-white"
                        : "text-white/40 hover:text-white/60 hover:bg-white/[0.04]"
                    }`}
                  >
                    {f === "all" ? "All" : `Unread (${unreadCount})`}
                  </button>
                ))}
              </div>

              {/* Notifications list */}
              <div className="max-h-[300px] overflow-y-auto p-1.5 space-y-0.5">
                {filteredNotifs.length > 0 ? (
                  filteredNotifs.map((notif) => {
                    const Icon = notif.icon;
                    const colorMap: Record<string, string> = {
                      teal: "bg-teal-500/10 text-teal-400 border-teal-500/20",
                      blue: "bg-blue-500/10 text-blue-400 border-blue-500/20",
                      amber: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                      violet: "bg-violet-500/10 text-violet-400 border-violet-500/20",
                      rose: "bg-rose-500/10 text-rose-400 border-rose-500/20",
                    };
                    const iconBg = colorMap[notif.color] || colorMap.teal;

                    return (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => toggleRead(notif.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg transition-all group ${
                          notif.unread
                            ? "bg-white/[0.03] hover:bg-white/[0.06]"
                            : "hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-transform group-hover:scale-105 ${iconBg}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className={`text-xs leading-snug ${notif.unread ? "font-semibold text-white" : "text-white/70"}`}>
                                {notif.title}
                              </p>
                              {notif.unread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-[10px] text-white/40 mt-0.5">{notif.desc}</p>
                            <p className="text-[9px] text-white/20 mt-0.5">{notif.time}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="py-6 text-center">
                    <div className="w-10 h-10 rounded-xl bg-white/[0.04] flex items-center justify-center mx-auto mb-2">
                      <CheckCircle className="w-5 h-5 text-teal-400" />
                    </div>
                    <p className="text-xs text-white/40">All caught up!</p>
                    <p className="text-[10px] text-white/20">No unread notifications</p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-2 border-t border-white/[0.06]">
                <button className="w-full text-center text-[10px] font-semibold text-teal-400 hover:text-teal-300 py-1.5 transition-colors rounded-lg hover:bg-white/[0.04]">
                  View all notifications →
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
// THEME SWITCH
// ═══════════════════════════════════════════════════════════════════════════════

const THEMES: ThemeOption[] = [
  { id: "dark", label: "Dark", icon: Moon },
  { id: "light", label: "Light", icon: Sun },
  { id: "system", label: "System", icon: Globe },
];

function ThemeSwitch() {
  const [currentTheme, setCurrentTheme] = useState<"dark" | "light" | "system">("dark");
  const [isOpen, setIsOpen] = useState(false);

  // Restore saved theme on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("theme") as "dark" | "light" | "system" | null;
      if (saved && ["dark", "light", "system"].includes(saved)) {
        setCurrentTheme(saved);
        applyTheme(saved);
      }
    } catch {}
  }, []);

  const cycleTheme = () => {
    const next = currentTheme === "dark" ? "light" : currentTheme === "light" ? "system" : "dark";
    setCurrentTheme(next);
    applyTheme(next);
  };

  const applyTheme = (theme: "dark" | "light" | "system") => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else if (theme === "light") {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    } else {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.classList.toggle("dark", prefersDark);
      root.style.colorScheme = prefersDark ? "dark" : "light";
    }
    try {
      localStorage.setItem("theme", theme);
    } catch {}
  };

  const Icon = THEMES.find((t) => t.id === currentTheme)?.icon || Moon;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => {
          if (e.shiftKey) {
            setIsOpen(!isOpen);
          } else {
            cycleTheme();
          }
        }}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-all duration-200"
        aria-label={`Theme: ${currentTheme}. Click to cycle, Shift+click for options.`}
        title={`Theme: ${currentTheme}`}
      >
        <motion.div
          key={currentTheme}
          initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        >
          <Icon className="h-[18px] w-[18px]" />
        </motion.div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <motion.div
              {...fadeInScale}
              className="absolute right-0 top-full mt-1.5 z-20 w-36 rounded-xl border border-white/[0.08] bg-surface/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-1 space-y-0.5">
                {THEMES.map((theme) => {
                  const ThemeIcon = theme.icon;
                  const isActive = currentTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => { setCurrentTheme(theme.id); applyTheme(theme.id); setIsOpen(false); }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                        isActive
                          ? "bg-white/[0.06] text-white"
                          : "text-white/50 hover:text-white hover:bg-white/[0.04]"
                      }`}
                    >
                      <ThemeIcon className="w-3.5 h-3.5" />
                      <span className="flex-1 text-left">{theme.label}</span>
                      {isActive && (
                        <CheckCircle className="w-3 h-3 text-teal-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROFILE DROPDOWN
// ═══════════════════════════════════════════════════════════════════════════════

function ProfileDropdown() {
  const [isOpen, setIsOpen] = useState(false);

  const profileItems = [
    { section: "Account", items: [
      { href: "/profile", icon: UserCircle, label: "Profile" },
      { href: "/settings", icon: Settings, label: "Settings" },
      { href: "/chat", icon: MessageCircle, label: "Chat History" },
    ]},
    { section: "Preferences", items: [
      { href: "/cv", icon: FileCode, label: "CV Templates" },
      { href: "/workspace", icon: Bot, label: "AI Workspace" },
    ]},
    { section: "Support", items: [
      { href: "/pricing", icon: Star, label: "Upgrade Plan" },
      { href: "/contact", icon: HelpCircle, label: "Help & Support" },
    ]},
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 group"
        aria-label="Profile menu"
      >
        <div className="relative">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-teal-500/20 group-hover:shadow-teal-500/40 transition-all duration-300 group-hover:scale-105">
            PK
          </div>
          {/* Online indicator with pulse */}
          <motion.span
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-background"
          />
        </div>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronDown className="w-3 h-3 text-white/40 group-hover:text-white/70 transition-colors hidden sm:block" />
        </motion.div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <motion.div
              {...slideDownList}
              className="absolute right-0 top-full mt-1.5 z-20 w-56 rounded-xl border border-white/[0.08] bg-surface/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
            >
              {/* User info */}
              <div className="p-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white text-sm font-bold shadow-lg shadow-teal-500/20">
                    PK
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">Ali Khan</p>
                    <p className="text-[10px] text-white/40 truncate">ali@example.com</p>
                  </div>
                </div>
                {/* Quick stats */}
                <div className="flex items-center gap-3 mt-3 pt-3 border-t border-white/[0.06]">
                  <div className="flex-1 text-center">
                    <p className="text-xs font-bold text-white">12</p>
                    <p className="text-[8px] text-white/30 uppercase tracking-wider">Applied</p>
                  </div>
                  <div className="w-px h-6 bg-white/[0.06]" />
                  <div className="flex-1 text-center">
                    <p className="text-xs font-bold text-teal-400">3</p>
                    <p className="text-[8px] text-white/30 uppercase tracking-wider">Interviews</p>
                  </div>
                  <div className="w-px h-6 bg-white/[0.06]" />
                  <div className="flex-1 text-center">
                    <p className="text-xs font-bold text-white">85%</p>
                    <p className="text-[8px] text-white/30 uppercase tracking-wider">Match</p>
                  </div>
                </div>
              </div>

              {/* Sections */}
              {profileItems.map(({ section, items }) => (
                <div key={section} className="p-1.5 border-b border-white/[0.06] last:border-b-0">
                  <div className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white/20">
                    {section}
                  </div>
                  {items.map(({ href, icon: Icon, label }) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-white/50 hover:text-white hover:bg-white/[0.06] transition-all group"
                    >
                      <Icon className="w-4 h-4 text-white/30 group-hover:text-teal-400 transition-colors" />
                      <span>{label}</span>
                      <ChevronRight className="w-3 h-3 ml-auto text-white/10 group-hover:text-white/30 transition-colors" />
                    </Link>
                  ))}
                </div>
              ))}

              {/* Sign Out */}
              <div className="p-1.5">
                <button
                  type="button"
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-white/50 hover:text-rose-400 hover:bg-rose-500/5 transition-all w-full group"
                >
                  <LogOut className="w-4 h-4 text-white/30 group-hover:text-rose-400 transition-colors" />
                  <span>Sign Out</span>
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
// MOBILE DRAWER
// ═══════════════════════════════════════════════════════════════════════════════

function MobileDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const pathname = usePathname();

  const drawerVariants = {
    closed: { x: "100%", transition: { type: "spring", damping: 30, stiffness: 300 } },
    open: { x: 0, transition: { type: "spring", damping: 30, stiffness: 300 } },
  };

  const overlayVariants = {
    closed: { opacity: 0, transition: { duration: 0.2 } },
    open: { opacity: 1, transition: { duration: 0.2 } },
  };

  const itemVariants = {
    closed: { opacity: 0, x: 20 },
    open: (i: number) => ({
      opacity: 1,
      x: 0,
      transition: { delay: i * 0.05, duration: 0.25, ease: "easeOut" },
    }),
  };

  const allNavItems = [
    ...NAV_ITEMS,
    { name: "Chat", href: "/chat", icon: MessageCircle },
    { name: "Workspace", href: "/workspace", icon: Bot },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            variants={overlayVariants}
            initial="closed"
            animate="open"
            exit="closed"
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          />

          <motion.div
            variants={drawerVariants}
            initial="closed"
            animate="open"
            exit="closed"
            className="fixed top-0 right-0 z-50 h-dvh w-[300px] max-w-[85vw] bg-surface/95 backdrop-blur-2xl border-l border-white/[0.08] shadow-2xl flex flex-col lg:hidden"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-5 h-16 border-b border-white/[0.06] shrink-0">
              <Link href="/" onClick={onClose} className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/25">
                  <Sparkles className="h-3.5 w-3.5 text-white" />
                </div>
                <span className="text-base font-extrabold text-white tracking-tight">PakHelper</span>
              </Link>
              <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-all">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Profile Preview */}
            <div className="px-5 py-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white text-sm font-bold">
                  PK
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">Ali Khan</p>
                  <p className="text-[10px] text-white/40">ali@example.com</p>
                </div>
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
              {/* Workspaces */}
              <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/20">
                Workspaces
              </div>
              {WORKSPACES.map((ws) => {
                const Icon = ws.icon;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all w-full ${
                      ws.active
                        ? "bg-teal-500/10 text-white border border-teal-500/30"
                        : "text-white/50 hover:bg-white/[0.04] hover:text-white border border-transparent"
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-md bg-gradient-to-br ${ws.color} flex items-center justify-center shrink-0`}>
                      <Icon className="w-3 h-3 text-white" />
                    </div>
                    <span>{ws.name}</span>
                    {ws.active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-teal-400" />}
                  </button>
                );
              })}

              <div className="py-2">
                <div className="h-px bg-white/[0.06]" />
              </div>

              {/* Navigation */}
              <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/20">
                Navigation
              </div>
              {allNavItems.map((item, i) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <motion.div key={item.href} custom={i} variants={itemVariants} initial="closed" animate="open">
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all ${
                        isActive
                          ? "bg-teal-500/10 text-white border border-teal-500/30"
                          : "text-white/50 hover:bg-white/[0.04] hover:text-white border border-transparent"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${isActive ? "text-teal-400" : ""}`} />
                      <span>{item.name}</span>
                      {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-teal-400" />}
                    </Link>
                  </motion.div>
                );
              })}
            </nav>

            {/* Bottom Actions */}
            <div className="px-3 py-4 border-t border-white/[0.06] space-y-2">
              <Link
                href="/chat"
                onClick={onClose}
                className="flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-600/25 active:scale-95 transition-all w-full"
              >
                <Zap className="h-4 w-4" />
                <span>AI Assistant</span>
              </Link>

              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] hover:bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-white/50 hover:text-white transition-all"
                >
                  <Sun className="h-4 w-4" />
                  <span>Theme</span>
                </button>
                <button
                  type="button"
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] hover:bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-white/50 hover:text-white transition-all"
                >
                  <Bell className="h-4 w-4" />
                  <span>Notifications</span>
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN HEADER COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const lastScrollY = useRef(0);

  // ── Scroll handler ────────────────────────────────────────────────────
  useEffect(() => {
    const onScroll = () => {
      const currentScrollY = window.scrollY;
      setScrolled(currentScrollY > 20);

      if (currentScrollY > 80) {
        if (currentScrollY > lastScrollY.current + 5) {
          setHidden(true);
        } else if (currentScrollY < lastScrollY.current - 5) {
          setHidden(false);
        }
      } else {
        setHidden(false);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // ── Close mobile drawer on route change ───────────────────────────────
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // ── Cmd+K / Ctrl+K keyboard shortcut ─────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <>
      {/* ═══ Floating Navbar ═══ */}
      <motion.header
        className={`navbar-floating ${scrolled ? "scrolled" : ""} ${hidden ? "hidden" : ""}`}
      >
        {/* Animated gradient border */}
        <div className="navbar-gradient-border" />

        {/* Inner content */}
        <div className="relative flex h-14 items-center justify-between px-3 sm:px-4">
          {/* Left: Logo (compact on mobile) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/" className="flex items-center gap-2 group shrink-0">
              {/* Logo icon */}
              <div className="relative w-8 h-8 sm:w-9 sm:h-9">
                <div className="w-full h-full rounded-lg sm:rounded-xl bg-gradient-to-br from-teal-400 via-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/25 group-hover:shadow-teal-500/50 transition-all duration-500 relative overflow-hidden">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                    className="absolute inset-0 bg-[conic-gradient(from_0deg,transparent,rgba(255,255,255,0.15),transparent,rgba(255,255,255,0.15),transparent)]"
                  />
                  <motion.div
                    whileHover={{ scale: 1.1, rotate: 12 }}
                    transition={{ type: "spring", stiffness: 300, damping: 10 }}
                    className="relative z-10"
                  >
                    <Sparkles className="h-4 w-4 sm:h-[18px] sm:w-[18px] text-white" />
                  </motion.div>
                </div>
                {/* Glow ring */}
                <motion.div
                  animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.6, 0.3] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute -inset-1.5 rounded-lg sm:rounded-xl bg-teal-500/20 blur-md -z-10"
                />
              </div>

              {/* Text (responsive sizing) */}
              <div className="flex flex-col min-w-0">
                <span className="text-base sm:text-lg font-extrabold text-white tracking-tight leading-none group-hover:text-teal-300 transition-colors duration-300">
                  PakHelper
                </span>
                <span className="text-[7px] sm:text-[8px] font-semibold text-teal-400/60 tracking-[0.15em] uppercase leading-none mt-0.5">
                  AI Assistant
                </span>
              </div>
            </Link>

            {/* Divider */}
            <div className="hidden sm:block w-px h-6 bg-white/[0.06]" />

            {/* Workspace Switcher (desktop) */}
            <div className="hidden sm:block">
              <WorkspaceSwitcher />
            </div>
          </div>

          {/* Center: Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 h-full">
            {NAV_ITEMS.map((item, i) => (
              <motion.div
                key={item.href}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.3, ease: "easeOut" }}
                className="h-full flex items-center"
              >
                <DesktopNavLink
                  href={item.href}
                  name={item.name}
                  icon={item.icon}
                  isActive={pathname === item.href}
                />
              </motion.div>
            ))}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* AI Search (desktop) */}
            <div className="hidden sm:block">
              <SearchButton onClick={() => setSpotlightOpen(true)} />
            </div>

            {/* Quick search icon (mobile) */}
            <button
              type="button"
              onClick={() => setSpotlightOpen(true)}
              className="sm:hidden flex h-9 w-9 items-center justify-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-all touch-target"
              aria-label="Search"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            {/* Theme Switch */}
            <ThemeSwitch />

            {/* Notification Center (desktop) */}
            <div className="hidden sm:block">
              <NotificationCenter />
            </div>

            {/* Profile Dropdown (desktop) */}
            <div className="hidden sm:block">
              <ProfileDropdown />
            </div>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              aria-label="Toggle menu"
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-all touch-target"
            >
              <AnimatePresence mode="wait">
                {mobileOpen ? (
                  <motion.div
                    key="close"
                    initial={{ rotate: -90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: 90, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <X className="h-5 w-5" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="menu"
                    initial={{ rotate: 90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: -90, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Menu className="h-5 w-5" />
                  </motion.div>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>
      </motion.header>

      {/* Spacer for fixed navbar (12px top margin + 56px navbar height) */}
      <div className="h-[68px]" />

      {/* Command Palette / Spotlight Search */}
      <CommandPalette isOpen={spotlightOpen} onClose={() => setSpotlightOpen(false)} />

      {/* Mobile Drawer */}
      <MobileDrawer isOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    </>
  );
}
