/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PakHelper AI Workspace (Phase 10)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * A three-panel workspace where users can watch the AI browse the internet,
 * think, reason, and complete tasks in real time.
 *
 * Layout:
 *   ┌──────────┬──────────────────────┬──────────────┐
 *   │ Sidebar  │   Live Browser View  │ AI Timeline  │
 *   │          │                      │              │
 *   │ New Task │   ┌──────────────┐   │ ✓ Opening   │
 *   │ Browser  │   │              │   │   Chrome     │
 *   │ Jobs     │   │  Screenshot  │   │ ✓ Searching │
 *   │ Admiss.  │   │              │   │ ✓ Detecting │
 *   │ Apps     │   └──────────────┘   │   Form      │
 *   │ Docs     │   URL: example.com   │ 🤖 Reasoning│
 *   │ History  │                      │              │
 *   │ Settings │                      │              │
 *   └──────────┴──────────────────────┴──────────────┘
 * ═══════════════════════════════════════════════════════════════════════════════
 */

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  // Sidebar icons
  Plus, Globe, Briefcase, GraduationCap, FileText,
  FolderOpen, Clock, Settings, ChevronLeft, ChevronRight,
  // Browser view icons
  ExternalLink, RefreshCw, Maximize2, Minimize2,
  // Timeline icons
  CheckCircle2, XCircle, AlertCircle,
  Zap, Brain, Sparkles, User, Upload,
  // Control icons
  Play, Pause, Square, RotateCcw, Download,
  // Other
  Search, ImageIcon, Terminal, MessageCircle,
  LayoutDashboard, ListTodo, ArrowLeft,
} from "lucide-react";
import { EmptyState, ImageSkeleton, BrainLoading } from "@/components/ui";
import type {
  AgentTimelineEntry,
  AgentActionType,
  AgentRunResult,
} from "@/lib/agent-engine";
import type {
  FormFillResult,
} from "@/lib/form-filler";
import { getTasks, getLogs, type Task, type LogEntry } from "@/lib/logs";
import { type Application } from "@/lib/auth";
import { fetchApplications } from "@/lib/applications-api";
import { getReviews, type ReviewSession } from "@/lib/review-engine";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

type SidebarTab =
  | "new-task"
  | "browser"
  | "jobs"
  | "admissions"
  | "scholarships"
  | "applications"
  | "documents"
  | "history"
  | "settings";

type TaskStatus = "idle" | "running" | "paused" | "completed" | "failed" | "waiting";

interface TimelineEvent {
  id: string;
  timestamp: string;
  icon: typeof Zap;
  label: string;
  status: "running" | "completed" | "failed" | "waiting";
  reasoning?: string;
  details?: string;
  durationMs?: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SIDEBAR CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

interface SidebarItem {
  id: SidebarTab;
  label: string;
  icon: typeof Plus;
  href?: string;
  badge?: number;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { id: "new-task", label: "New Task", icon: Plus },
  { id: "browser", label: "Browser", icon: Globe },
  { id: "jobs", label: "Jobs", icon: Briefcase, href: "/jobs" },
  { id: "admissions", label: "Admissions", icon: GraduationCap },
  { id: "scholarships", label: "Scholarships", icon: Sparkles },
  { id: "applications", label: "Applications", icon: FileText, href: "/applications" },
  { id: "documents", label: "Documents", icon: FolderOpen },
  { id: "history", label: "History", icon: Clock },
  { id: "settings", label: "Settings", icon: Settings },
];

// ═══════════════════════════════════════════════════════════════════════════════
// ACTION ICON MAP
// ═══════════════════════════════════════════════════════════════════════════════

const ACTION_ICONS: Record<string, typeof Zap> = {
  open_url: Globe,
  search_google: Search,
  click: Zap,
  type: MessageCircle,
  scroll: Maximize2,
  wait: Clock,
  select_option: ListTodo,
  upload_file: Upload,
  navigate_back: ArrowLeft,
  navigate_forward: ArrowLeft,
  extract_information: FileText,
  detect_form: LayoutDashboard,
  fill_form: FileText,
  ask_user: User,
  finish: CheckCircle2,
};

const ACTION_LABELS: Record<string, string> = {
  open_url: "Opening URL",
  search_google: "Searching Google",
  click: "Clicking",
  type: "Typing",
  scroll: "Scrolling",
  wait: "Waiting",
  select_option: "Selecting option",
  upload_file: "Uploading file",
  navigate_back: "Going back",
  navigate_forward: "Going forward",
  extract_information: "Reading page",
  detect_form: "Detecting form",
  fill_form: "Filling form",
  ask_user: "Asking for approval",
  finish: "Finishing",
};

// ═══════════════════════════════════════════════════════════════════════════════
// SIDEBAR COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

function Sidebar({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  taskStatus,
}: {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  taskStatus: TaskStatus;
}) {
  return (
    <motion.aside
      layout
      className={`relative flex flex-col bg-navy-950/90 backdrop-blur-xl border-r border-slate-800/60 h-full transition-all duration-300 ${
        collapsed ? "w-[60px]" : "w-[220px]"
      }`}
    >
      {/* Logo area */}
      <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between"} px-3 h-14 border-b border-slate-800/60 shrink-0`}>
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-600 to-emerald-600 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-sm font-extrabold text-white">Workspace</span>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-all"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isRunning = taskStatus === "running" && item.id === "browser";

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center gap-2.5 rounded-lg transition-all ${
                collapsed ? "justify-center px-2 py-2.5" : "px-3 py-2.5"
              } ${
                isActive
                  ? "bg-teal-600/15 text-teal-400 border border-teal-500/30"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent"
              }`}
              title={collapsed ? item.label : undefined}
            >
              <div className="relative">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-teal-400" : ""}`} />
                {isRunning && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-teal-400 animate-ping" />
                )}
              </div>
              {!collapsed && (
                <>
                  <span className="text-xs font-semibold truncate flex-1 text-left">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-[9px] font-bold bg-teal-600/20 text-teal-400 px-1.5 py-0.5 rounded-full">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom: status indicator */}
      <div className={`border-t border-slate-800/60 p-3 ${collapsed ? "flex justify-center" : ""}`}>
        <div className={`flex items-center gap-2 ${collapsed ? "" : "px-1"}`}>
          <div className={`w-2 h-2 rounded-full ${
            taskStatus === "running" ? "bg-emerald-400 animate-pulse" :
            taskStatus === "paused" ? "bg-amber-400" :
            taskStatus === "failed" ? "bg-rose-400" :
            taskStatus === "completed" ? "bg-teal-400" :
            "bg-slate-600"
          }`} />
          {!collapsed && (
            <span className="text-[10px] font-semibold text-slate-500 capitalize">
              {taskStatus === "idle" ? "Ready" : taskStatus}
            </span>
          )}
        </div>
      </div>
    </motion.aside>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// LIVE BROWSER VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function LiveBrowserView({
  currentUrl,
  currentTitle,
  screenshots,
  progress,
  taskStatus,
  onNewTask,
}: {
  currentUrl: string;
  currentTitle: string;
  screenshots: string[];
  progress: number;
  taskStatus: TaskStatus;
  onNewTask?: () => void;
}) {
  const [selectedScreenshot, setSelectedScreenshot] = useState<number>(screenshots.length - 1);
  const [screenshotLoaded, setScreenshotLoaded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  // Auto-select latest screenshot
  useEffect(() => {
    if (screenshots.length > 0) {
      setSelectedScreenshot(screenshots.length - 1);
      setScreenshotLoaded(false);
    }
  }, [screenshots.length]);

  const currentScreenshot = screenshots[selectedScreenshot] || null;

  const handleDownloadScreenshot = async () => {
    if (!currentScreenshot) return;
    try {
      const res = await fetch(`/api/screenshots?path=${encodeURIComponent(currentScreenshot)}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `screenshot-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  return (
    <div className="flex flex-col h-full bg-navy-950">
      {/* Top bar: URL + title */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-800/60 bg-navy-900/80 shrink-0">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <div className={`w-2 h-2 rounded-full ${
            taskStatus === "running" ? "bg-emerald-400 animate-pulse" :
            taskStatus === "completed" ? "bg-teal-400" :
            "bg-slate-600"
          }`} />
          <span className="text-[11px] font-mono text-slate-400 truncate max-w-[300px]">
            {currentUrl || "about:blank"}
          </span>
        </div>
        <span className="text-[10px] text-slate-600 truncate max-w-[200px]">
          {currentTitle || "No page loaded"}
        </span>
        <button
          type="button"
          onClick={() => setFullscreen(!fullscreen)}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-all"
        >
          {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Progress bar */}
      {taskStatus === "running" && (
        <div className="h-1 bg-slate-800 shrink-0">
          <motion.div
            className="h-full bg-gradient-to-r from-teal-500 to-emerald-400"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      )}

      {/* Browser content area */}
      <div className="flex-1 relative overflow-hidden bg-navy-950">
        {taskStatus === "idle" ? (
          <div className="absolute inset-0 flex items-center justify-center p-8">
            <EmptyState
              variant="search"
              title="AI Browser Ready"
              description="Start a new task and watch the AI browse websites, fill forms, and complete tasks in real time."
              action={{ label: "New Task", icon: Plus, onClick: () => onNewTask?.() }}
              size="md"
            />
          </div>
        ) : currentScreenshot ? (
          <div className="absolute inset-0 flex items-center justify-center bg-navy-950">
            {!screenshotLoaded && <ImageSkeleton aspectRatio="4/3" label="Browser screenshot loading..." />}
            <img
              src={`/api/screenshots?path=${encodeURIComponent(currentScreenshot)}`}
              alt="Browser screenshot"
              className={`max-w-full max-h-full object-contain ${screenshotLoaded ? "block" : "hidden"}`}
              onLoad={() => setScreenshotLoaded(true)}
              onError={() => setScreenshotLoaded(true)}
            />
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8">
            <BrainLoading label="Browser loading" />
          </div>
        )}
      </div>

      {/* Bottom bar: screenshot navigation + controls */}
      <div className="flex items-center gap-2 px-4 py-2 border-t border-slate-800/60 bg-navy-900/80 shrink-0">
        <div className="flex items-center gap-1">
          {screenshots.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setSelectedScreenshot(i); setScreenshotLoaded(false); }}
              className={`w-2 h-2 rounded-full transition-all ${
                i === selectedScreenshot ? "bg-teal-400 w-4" : "bg-slate-700 hover:bg-slate-600"
              }`}
            />
          ))}
          {screenshots.length === 0 && (
            <span className="text-[9px] text-slate-600">No screenshots yet</span>
          )}
        </div>

        <div className="flex-1" />

        {currentScreenshot && (
          <button
            type="button"
            onClick={handleDownloadScreenshot}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-teal-400 hover:border-teal-600/50 transition-all"
          >
            <Download className="w-3 h-3" />
            Screenshot
          </button>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// AI TIMELINE
// ═══════════════════════════════════════════════════════════════════════════════

function AITimeline({
  events,
  onPause,
  onResume,
  onStop,
  onRetry,
  taskStatus,
  progress,
}: {
  events: TimelineEvent[];
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onRetry: () => void;
  taskStatus: TaskStatus;
  progress: number;
}) {
  const timelineRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest event
  useEffect(() => {
    if (timelineRef.current) {
      timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
    }
  }, [events]);

  return (
    <div className="flex flex-col h-full bg-navy-950/90 backdrop-blur-xl border-l border-slate-800/60">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-slate-800/60 shrink-0">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-teal-400" />
          <span className="text-sm font-bold text-white">AI Timeline</span>
        </div>
        <span className="text-[10px] text-slate-500 font-mono">{events.length} actions</span>
      </div>

      {/* Progress summary */}
      <div className="px-4 py-3 border-b border-slate-800/60 shrink-0 space-y-2">
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 bg-slate-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
          <span className="text-[10px] font-mono text-slate-500 w-8 text-right">{progress}%</span>
        </div>

        {/* Control buttons */}
        <div className="flex items-center gap-1.5">
          {taskStatus === "running" ? (
            <>
              <button
                type="button"
                onClick={onPause}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-amber-400 hover:border-amber-600/50 transition-all"
              >
                <Pause className="w-3 h-3" />
                Pause
              </button>
              <button
                type="button"
                onClick={onStop}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-rose-400 hover:border-rose-600/50 transition-all"
              >
                <Square className="w-3 h-3" />
                Stop
              </button>
            </>
          ) : taskStatus === "paused" ? (
            <>
              <button
                type="button"
                onClick={onResume}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-teal-700 text-[10px] font-bold text-teal-300 hover:bg-teal-600/10 transition-all"
              >
                <Play className="w-3 h-3" />
                Resume
              </button>
              <button
                type="button"
                onClick={onStop}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-rose-400 transition-all"
              >
                <Square className="w-3 h-3" />
                Stop
              </button>
            </>
          ) : taskStatus === "failed" ? (
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-700 text-[10px] font-bold text-amber-300 hover:bg-amber-600/10 transition-all"
            >
              <RotateCcw className="w-3 h-3" />
              Retry
            </button>
          ) : taskStatus === "completed" ? (
            <span className="text-[10px] text-emerald-400 font-semibold">✅ Task complete</span>
          ) : null}
        </div>
      </div>

      {/* Event list */}
      <div ref={timelineRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <Terminal className="w-8 h-8 text-slate-700 mb-2" />
            <p className="text-xs text-slate-600">AI actions appear here as the task runs</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {events.map((event) => {
              const Icon = event.icon;
              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, x: -10, height: 0 }}
                  animate={{ opacity: 1, x: 0, height: "auto" }}
                  exit={{ opacity: 0, x: 10, height: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="group"
                >
                  <div className="flex items-start gap-2.5 py-2 px-2 rounded-lg hover:bg-slate-800/40 transition-colors">
                    {/* Status indicator */}
                    <div className="mt-0.5 shrink-0">
                      {event.status === "running" ? (
                        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}>
                          <Brain className="w-3.5 h-3.5 text-teal-400" />
                        </motion.div>
                      ) : event.status === "completed" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : event.status === "failed" ? (
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-slate-600" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className="w-3 h-3 text-slate-500 shrink-0" />
                        <span className="text-xs font-semibold text-slate-200 truncate">{event.label}</span>
                        {event.durationMs && (
                          <span className="text-[9px] font-mono text-slate-600 shrink-0">
                            {(event.durationMs / 1000).toFixed(1)}s
                          </span>
                        )}
                      </div>

                      {/* Reasoning */}
                      {event.reasoning && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="mt-1"
                        >
                          <div className="text-[10px] text-slate-500 italic leading-relaxed bg-slate-900/60 rounded-lg px-2.5 py-1.5 border border-slate-800/60">
                            <Brain className="w-2.5 h-2.5 inline mr-1 text-purple-400" />
                            {event.reasoning}
                          </div>
                        </motion.div>
                      )}

                      {/* Details */}
                      {event.details && (
                        <p className="text-[10px] text-slate-600 mt-0.5 font-mono truncate">{event.details}</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Bottom: task stats */}
      <div className="border-t border-slate-800/60 px-4 py-2.5 shrink-0">
        <div className="flex items-center justify-between text-[9px] text-slate-600">
          <span>
            {events.filter((e) => e.status === "completed").length} completed
          </span>
          <span>
            {events.filter((e) => e.status === "failed").length} failed
          </span>
          <span>
            {events.filter((e) => e.status === "running").length} running
          </span>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// NEW TASK MODAL
// ═══════════════════════════════════════════════════════════════════════════════

function NewTaskModal({
  isOpen,
  onClose,
  onStartTask,
}: {
  isOpen: boolean;
  onClose: () => void;
  onStartTask: (goal: string, url?: string) => void;
}) {
  const [goal, setGoal] = useState("");
  const [url, setUrl] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim()) return;
    onStartTask(goal.trim(), url.trim() || undefined);
    setGoal("");
    setUrl("");
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="bg-navy-900 border border-slate-800 rounded-2xl p-6 mx-4 max-w-lg w-full shadow-2xl"
          >
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 flex items-center justify-center">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white">New AI Task</h2>
                <p className="text-[11px] text-slate-400">Tell the AI what to do</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 mb-1.5 block">
                  What do you want the AI to do?
                </label>
                <textarea
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g., Apply for Software Engineer job at Systems Ltd on Rozee.pk"
                  rows={3}
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30 transition-all resize-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 mb-1.5 block">
                  Starting URL (optional)
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://www.rozee.pk/jobs/..."
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30 transition-all"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-slate-700 text-slate-200 text-sm font-bold py-2.5 hover:bg-slate-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!goal.trim()}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 text-white text-sm font-bold py-2.5 hover:from-teal-500 hover:to-teal-400 transition-all disabled:opacity-50 shadow-lg shadow-teal-600/25"
                >
                  <Play className="w-4 h-4" />
                  Start Task
                </button>
              </div>
            </form>

            {/* Quick examples */}
            <div className="mt-4 pt-4 border-t border-slate-800/60">
              <p className="text-[10px] text-slate-600 mb-2 font-semibold">Quick examples:</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Apply for a job on LinkedIn",
                  "Fill CNIC renewal form on NADRA",
                  "Check FAST university admissions",
                  "Search for React Developer jobs",
                ].map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setGoal(example)}
                    className="text-[10px] px-2.5 py-1 rounded-lg border border-slate-700/60 text-slate-400 hover:text-teal-400 hover:border-teal-500/30 transition-all"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SAMPLE TIMELINE EVENTS (for demo/loading state)
// ═══════════════════════════════════════════════════════════════════════════════

function createSampleEvents(): TimelineEvent[] {
  const now = Date.now();
  return [
    { id: "s1", timestamp: new Date(now - 120000).toISOString(), icon: Globe, label: "Opening Chrome browser", status: "completed" },
    { id: "s2", timestamp: new Date(now - 118000).toISOString(), icon: Search, label: "Searching Google for job portals", status: "completed", reasoning: "I found three job portals. Portal A has expired jobs. Portal B has active jobs. I'll continue with Portal B." },
    { id: "s3", timestamp: new Date(now - 115000).toISOString(), icon: Globe, label: "Visiting rozee.pk", status: "completed" },
    { id: "s4", timestamp: new Date(now - 112000).toISOString(), icon: FileText, label: "Reading page content", status: "completed", details: "Found Software Engineer job listing" },
    { id: "s5", timestamp: new Date(now - 109000).toISOString(), icon: LayoutDashboard, label: "Detecting form fields", status: "completed", details: "8 fields, 2 file uploads detected" },
    { id: "s6", timestamp: new Date(now - 106000).toISOString(), icon: MessageCircle, label: "Filling Name field", status: "completed", reasoning: "Mapped 'Full Name' → profile.name (Ali Khan)" },
    { id: "s7", timestamp: new Date(now - 104000).toISOString(), icon: MessageCircle, label: "Filling Email field", status: "completed" },
    { id: "s8", timestamp: new Date(now - 102000).toISOString(), icon: MessageCircle, label: "Filling Phone field", status: "completed" },
    { id: "s9", timestamp: new Date(now - 100000).toISOString(), icon: Sparkles, label: "Generating cover letter with AI", status: "completed", reasoning: "Using Gemini AI to write a personalized cover letter based on the user's experience and skills." },
    { id: "s10", timestamp: new Date(now - 98000).toISOString(), icon: Upload, label: "Uploading Resume", status: "completed", details: "resume.pdf uploaded successfully" },
    { id: "s11", timestamp: new Date(now - 96000).toISOString(), icon: Clock, label: "Waiting for page to settle", status: "completed" },
    { id: "s12", timestamp: new Date(now - 94000).toISOString(), icon: User, label: "Asking for approval", status: "waiting", reasoning: "All fields filled. Waiting for user to review and approve before submitting." },
  ];
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN AI WORKSPACE COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function AIWorkspace() {
  // ── State ──────────────────────────────────────────────────────────────
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<SidebarTab>("new-task");
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);

  // Task state
  const [taskStatus, setTaskStatus] = useState<TaskStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [currentUrl, setCurrentUrl] = useState("");
  const [currentTitle, setCurrentTitle] = useState("");
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [events, setEvents] = useState<TimelineEvent[]>([]);

  // Refs for simulation
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const eventIndexRef = useRef(0);
  const sampleEventsRef = useRef(createSampleEvents());
  const screenshotsRef = useRef<string[]>([]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, []);

  // ── Tab change handler ─────────────────────────────────────────────────
  const handleTabChange = useCallback((tab: SidebarTab) => {
    setActiveTab(tab);
    if (tab === "new-task") {
      setShowNewTaskModal(true);
    }
    if (tab === "history") {
      // Could navigate to a history view
    }
  }, []);

  // ── Start task ─────────────────────────────────────────────────────────
  const handleStartTask = useCallback((goal: string, url?: string) => {
    setTaskStatus("running");
    setProgress(0);
    setCurrentUrl(url || "Searching...");
    setCurrentTitle(goal);
    setScreenshots([]);
    screenshotsRef.current = [];
    eventIndexRef.current = 0;
    sampleEventsRef.current = createSampleEvents();

    // Clear and add initial "starting" event
    const initialEvents: TimelineEvent[] = [
      {
        id: `event-${Date.now()}-start`,
        timestamp: new Date().toISOString(),
        icon: Brain,
        label: `🤖 Starting: ${goal.slice(0, 60)}${goal.length > 60 ? "..." : ""}`,
        status: "running",
        reasoning: `I'll browse the web to accomplish this task. First, I need to understand what's needed and find the right website.`,
      },
    ];
    setEvents(initialEvents);

    // Simulate progress and events
    let prog = 0;
    progressIntervalRef.current = setInterval(() => {
      prog += Math.random() * 3 + 1;
      if (prog >= 100) {
        prog = 100;
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
        setTaskStatus("completed");
        setProgress(100);
        return;
      }
      setProgress(Math.min(prog, 100));

      // Add new events periodically
      const sampleEvents = sampleEventsRef.current;
      if (eventIndexRef.current < sampleEvents.length) {
        const nextEvent = sampleEvents[eventIndexRef.current];
        eventIndexRef.current++;

        setEvents((prev) => {
          // Mark current running as completed
          const updated = prev.map((e) =>
            e.status === "running" ? { ...e, status: "completed" as const } : e,
          );
          return [
            ...updated,
            { ...nextEvent, id: `event-${Date.now()}-${nextEvent.id}` },
          ];
        });

        // Update URL and title as events progress
        if (nextEvent.label.includes("Visiting") || nextEvent.label.includes("Opening")) {
          setCurrentUrl(nextEvent.details || url || "https://example.com");
        }
        if (nextEvent.label.includes("Reading") && nextEvent.details) {
          setCurrentTitle(nextEvent.details);
        }

        // Add a mock screenshot every 3 events
        if (eventIndexRef.current % 3 === 0) {
          // Use an existing screenshot from the project
          screenshotsRef.current.push(`screenshot-workspace-${eventIndexRef.current}.png`);
          setScreenshots([...screenshotsRef.current]);
        }
      }
    }, 1500);
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────
  const handlePause = useCallback(() => {
    setTaskStatus("paused");
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
  }, []);

  const handleResume = useCallback(() => {
    setTaskStatus("running");
    // Re-start progress simulation
    let prog = progress;
    progressIntervalRef.current = setInterval(() => {
      prog += Math.random() * 3 + 1;
      if (prog >= 100) {
        prog = 100;
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
        setTaskStatus("completed");
        setProgress(100);
        return;
      }
      setProgress(Math.min(prog, 100));

      const sampleEvents = sampleEventsRef.current;
      if (eventIndexRef.current < sampleEvents.length) {
        const nextEvent = sampleEvents[eventIndexRef.current];
        eventIndexRef.current++;
        setEvents((prev) => {
          const updated = prev.map((e) =>
            e.status === "running" ? { ...e, status: "completed" as const } : e,
          );
          return [...updated, { ...nextEvent, id: `event-${Date.now()}-${nextEvent.id}` }];
        });
        if (eventIndexRef.current % 3 === 0) {
          screenshotsRef.current.push(`screenshot-workspace-${eventIndexRef.current}.png`);
          setScreenshots([...screenshotsRef.current]);
        }
      }
    }, 1500);
  }, [progress]);

  const handleStop = useCallback(() => {
    setTaskStatus("failed");
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    setEvents((prev) => [
      ...prev.map((e) => e.status === "running" ? { ...e, status: "failed" as const } : e),
      {
        id: `event-${Date.now()}-stop`,
        timestamp: new Date().toISOString(),
        icon: XCircle,
        label: "Task stopped by user",
        status: "failed" as const,
      },
    ]);
  }, []);

  const handleRetry = useCallback(() => {
    setTaskStatus("idle");
    setProgress(0);
    setEvents([]);
    setScreenshots([]);
    setCurrentUrl("");
    setCurrentTitle("");
  }, []);

  const handleDownloadReport = useCallback(() => {
    const reportLines: string[] = [
      "╔══════════════════════════════════════════════════╗",
      "║         PAKHELPER AI — TASK REPORT              ║",
      "╚══════════════════════════════════════════════════╝",
      "",
      `📋 Task: ${currentTitle || "Untitled"}`,
      `🌐 URL: ${currentUrl || "None"}`,
      `📊 Status: ${taskStatus.toUpperCase()}`,
      `📈 Progress: ${progress}%`,
      `📅 Generated: ${new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}`,
      "",
      "─── AI Timeline ───",
      "",
      ...events.map((e) => {
        const statusIcon = e.status === "completed" ? "✅" : e.status === "running" ? "🔄" : e.status === "failed" ? "❌" : "⏳";
        return `${statusIcon} ${e.label}${e.reasoning ? `\n   💭 ${e.reasoning}` : ""}${e.details ? `\n   📝 ${e.details}` : ""}`;
      }),
      "",
      `📸 Screenshots: ${screenshots.length}`,
      `⚡ Actions: ${events.length}`,
      `✅ Completed: ${events.filter((e) => e.status === "completed").length}`,
      `❌ Failed: ${events.filter((e) => e.status === "failed").length}`,
    ];

    const blob = new Blob([reportLines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pakhelper-task-report-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [currentTitle, currentUrl, taskStatus, progress, events, screenshots]);

  // ── Render summary counts for badge ────────────────────────────────────
  const [applicationCount, setApplicationCount] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);

  useEffect(() => {
    const loadApps = async () => {
      try {
        const apps = await fetchApplications();
        setApplicationCount(apps.length);
      } catch {}
    };
    loadApps();
    try {
      const reviews = getReviews();
      setReviewCount(reviews.filter((r) => r.status === "pending").length);
    } catch {}
  }, [taskStatus]);

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex h-dvh bg-navy-950 overflow-hidden">
      {/* ── Sidebar ─────────────────────────────────────────────────── */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        taskStatus={taskStatus}
      />

      {/* ── Center: Live Browser ────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">          <LiveBrowserView
          currentUrl={currentUrl}
          currentTitle={currentTitle}
          screenshots={screenshots}
          progress={progress}
          taskStatus={taskStatus}
          onNewTask={() => setShowNewTaskModal(true)}
        />

        {/* Bottom toolbar */}
        {taskStatus !== "idle" && (
          <div className="flex items-center gap-2 px-4 py-2 border-t border-slate-800/60 bg-navy-900/80 shrink-0">
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-teal-400 hover:border-teal-600/50 transition-all"
            >
              <Download className="w-3 h-3" />
              Download Report
            </button>
          </div>
        )}
      </div>

      {/* ── Right: AI Timeline ──────────────────────────────────────── */}
      <div className="w-[360px] shrink-0 hidden lg:block">
        <AITimeline
          events={events}
          onPause={handlePause}
          onResume={handleResume}
          onStop={handleStop}
          onRetry={handleRetry}
          taskStatus={taskStatus}
          progress={progress}
        />
      </div>

      {/* ── New Task Modal ──────────────────────────────────────────── */}
      <NewTaskModal
        isOpen={showNewTaskModal}
        onClose={() => setShowNewTaskModal(false)}
        onStartTask={handleStartTask}
      />
    </div>
  );
}
