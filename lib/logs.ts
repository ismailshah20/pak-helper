import { logger } from "@/lib/logger";
// ═══════════════════════════════════════════════════════════════════════════════
// PakHelper Task & Logging System
//
// NOTE: "use client" was intentionally removed because this module is imported
// by both client components (Dashboard, AIWorkspace) AND server-side code
// (form-filler.ts, jobAutoFill.ts). The safeRead/safeWrite helpers already
// guard against server-side use of localStorage with typeof window checks.
// ═══════════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════════
// Provides a localStorage-backed store for:
//   - Tasks (running, completed, failed)
//   - Browser automation logs
//   - AI API call logs
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Types ───────────────────────────────────────────────────────────────────

export type TaskStatus = "running" | "completed" | "failed";
export type TaskCategory =
  | "browser"
  | "ai"
  | "form"
  | "job"
  | "chat"
  | "cv"
  | "university"
  | "scrape"
  | "search";

export interface Task {
  id: string;
  type: TaskCategory;
  title: string;
  description: string;
  status: TaskStatus;
  progress: number; // 0–100, only meaningful for "running"
  startedAt: string;
  completedAt?: string;
  error?: string;
  metadata?: Record<string, string>;
}

export type LogLevel = "info" | "warn" | "error" | "debug";

export interface LogEntry {
  id: string;
  taskId: string;
  type: "browser" | "ai";
  level: LogLevel;
  message: string;
  timestamp: string;
  details?: string;
}

// ─── Storage keys ─────────────────────────────────────────────────────────────

const TASKS_KEY = "pakhelper_tasks";
const LOGS_KEY = "pakhelper_logs";
const MAX_TASKS = 100;
const MAX_LOGS = 500;

// ─── Generic storage helpers ──────────────────────────────────────────────────

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    logger.warn("[logs] localStorage write failed:", key, e);
  }
}

// ─── Task storage ─────────────────────────────────────────────────────────────

export function getTasks(): Task[] {
  return safeRead<Task[]>(TASKS_KEY, []);
}

export function getRunningTasks(): Task[] {
  return getTasks().filter((t) => t.status === "running");
}

export function getCompletedTasks(): Task[] {
  return getTasks().filter((t) => t.status === "completed");
}

export function getFailedTasks(): Task[] {
  return getTasks().filter((t) => t.status === "failed");
}

export function startTask(task: Omit<Task, "startedAt">): void {
  const tasks = getTasks();
  const newTask: Task = {
    ...task,
    startedAt: new Date().toISOString(),
  };
  tasks.unshift(newTask);
  // Trim old tasks
  if (tasks.length > MAX_TASKS) tasks.length = MAX_TASKS;
  safeWrite(TASKS_KEY, tasks);
}

export function completeTask(
  id: string,
  metadata?: Record<string, string>,
): void {
  const tasks = getTasks();
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx === -1) return;
  tasks[idx] = {
    ...tasks[idx],
    status: "completed",
    progress: 100,
    completedAt: new Date().toISOString(),
    ...(metadata ? { metadata: { ...tasks[idx].metadata, ...metadata } } : {}),
  };
  safeWrite(TASKS_KEY, tasks);
}

export function failTask(id: string, error: string): void {
  const tasks = getTasks();
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx === -1) return;
  tasks[idx] = {
    ...tasks[idx],
    status: "failed",
    completedAt: new Date().toISOString(),
    error,
  };
  safeWrite(TASKS_KEY, tasks);
}

export function updateTaskProgress(id: string, progress: number): void {
  const tasks = getTasks();
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx === -1) return;
  tasks[idx].progress = Math.max(0, Math.min(100, progress));
  safeWrite(TASKS_KEY, tasks);
}

export function deleteTask(id: string): void {
  const tasks = getTasks().filter((t) => t.id !== id);
  safeWrite(TASKS_KEY, tasks);
}

export function clearTasks(status?: TaskStatus): void {
  if (status) {
    const tasks = getTasks().filter((t) => t.status !== status);
    safeWrite(TASKS_KEY, tasks);
  } else {
    safeWrite(TASKS_KEY, []);
  }
}

// ─── Log storage ──────────────────────────────────────────────────────────────

export function getLogs(type?: "browser" | "ai"): LogEntry[] {
  const logs = safeRead<LogEntry[]>(LOGS_KEY, []);
  return type ? logs.filter((l) => l.type === type) : logs;
}

export function getBrowserLogs(): LogEntry[] {
  return getLogs("browser");
}

export function getAILogs(): LogEntry[] {
  return getLogs("ai");
}

export function addLog(
  entry: Omit<LogEntry, "id" | "timestamp">,
): void {
  const logs = safeRead<LogEntry[]>(LOGS_KEY, []);
  logs.unshift({
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  });
  if (logs.length > MAX_LOGS) logs.length = MAX_LOGS;
  safeWrite(LOGS_KEY, logs);
}

export function addBrowserLog(
  level: LogLevel,
  message: string,
  taskId: string,
  details?: string,
): void {
  addLog({ taskId, type: "browser", level, message, details });
}

export function addAILog(
  level: LogLevel,
  message: string,
  taskId: string,
  details?: string,
): void {
  addLog({ taskId, type: "ai", level, message, details });
}

export function clearLogs(type?: "browser" | "ai"): void {
  if (type) {
    const logs = getLogs().filter((l) => l.type !== type);
    safeWrite(LOGS_KEY, logs);
  } else {
    safeWrite(LOGS_KEY, []);
  }
}

// ─── Convenience: create a task + log in one shot ────────────────────────────

export function createBrowserTask(
  title: string,
  description: string,
): string {
  const id = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  startTask({ id, type: "browser", title, description, status: "running", progress: 0 });
  addBrowserLog("info", `Started: ${title}`, id, description);
  return id;
}

export function createAITask(title: string, description: string): string {
  const id = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  startTask({ id, type: "ai", title, description, status: "running", progress: 0 });
  addAILog("info", `Started: ${title}`, id, description);
  return id;
}

// ─── Seed sample data for demo purposes ───────────────────────────────────────

export function seedSampleData(): void {
  const existing = getTasks();
  if (existing.length > 0) return; // Don't overwrite

  const now = Date.now();

  // Completed tasks
  const sampleTasks: Task[] = [
    {
      id: "sample-c1",
      type: "browser",
      title: "NADRA CNIC Renewal",
      description: "Filled CNIC renewal form on nadra.gov.pk",
      status: "completed",
      progress: 100,
      startedAt: new Date(now - 60000 * 35).toISOString(),
      completedAt: new Date(now - 60000 * 30).toISOString(),
      metadata: { fieldsFilled: "12", site: "nadra.gov.pk" },
    },
    {
      id: "sample-c2",
      type: "browser",
      title: "FAST University Admission",
      description: "Filled FAST NUCES admission form",
      status: "completed",
      progress: 100,
      startedAt: new Date(now - 60000 * 120).toISOString(),
      completedAt: new Date(now - 60000 * 115).toISOString(),
      metadata: { fieldsFilled: "18", site: "admissions.nu.edu.pk" },
    },
    {
      id: "sample-c3",
      type: "ai",
      title: "CV Enhancement",
      description: "AI-improved experience section for Software Engineer CV",
      status: "completed",
      progress: 100,
      startedAt: new Date(now - 3600000 * 3).toISOString(),
      completedAt: new Date(now - 3600000 * 3 + 60000 * 2).toISOString(),
    },
    {
      id: "sample-c4",
      type: "job",
      title: "Job Search — React Developer",
      description: "Searched LinkedIn, Rozee.pk, Mustakbil.com for React roles",
      status: "completed",
      progress: 100,
      startedAt: new Date(now - 3600000 * 8).toISOString(),
      completedAt: new Date(now - 3600000 * 8 + 60000 * 5).toISOString(),
      metadata: { results: "12 jobs found" },
    },
    {
      id: "sample-c5",
      type: "form",
      title: "Passport Application Form",
      description: "Filled DGIP passport renewal form",
      status: "completed",
      progress: 100,
      startedAt: new Date(now - 86400000).toISOString(),
      completedAt: new Date(now - 86400000 + 60000 * 8).toISOString(),
      metadata: { fieldsFilled: "15", site: "dgip.gov.pk" },
    },
    {
      id: "sample-c6",
      type: "university",
      title: "NUST Admissions Check",
      description: "Checked NUST UG admissions 2026 for CS program",
      status: "completed",
      progress: 100,
      startedAt: new Date(now - 86400000 * 2).toISOString(),
      completedAt: new Date(now - 86400000 * 2 + 60000 * 3).toISOString(),
    },
    // Running tasks
    {
      id: "sample-r1",
      type: "browser",
      title: "Scraping Job Form Fields",
      description: "Extracting form fields from linkedin.com/jobs/view/12345...",
      status: "running",
      progress: 65,
      startedAt: new Date(now - 60000 * 2).toISOString(),
    },
    {
      id: "sample-r2",
      type: "ai",
      title: "Generating Cover Letter",
      description: "AI generating personalized cover letter for Senior Dev role",
      status: "running",
      progress: 42,
      startedAt: new Date(now - 60000 * 5).toISOString(),
    },
    // Failed tasks
    {
      id: "sample-f1",
      type: "browser",
      title: "Rozee.pk Auto-Apply",
      description: "Attempted auto-apply for Software Engineer at Systems Ltd",
      status: "failed",
      progress: 30,
      startedAt: new Date(now - 3600000 * 4).toISOString(),
      completedAt: new Date(now - 3600000 * 4 + 60000 * 3).toISOString(),
      error: "Login required — cannot proceed without authentication",
    },
    {
      id: "sample-f2",
      type: "ai",
      title: "FBR Tax Form Enhancement",
      description: "AI enhancement of tax return form data",
      status: "failed",
      progress: 10,
      startedAt: new Date(now - 3600000 * 6).toISOString(),
      completedAt: new Date(now - 3600000 * 6 + 60000).toISOString(),
      error: "Gemini API timeout after 30s",
    },
  ];

  safeWrite(TASKS_KEY, sampleTasks);

  // Sample logs
  const sampleLogs: LogEntry[] = [
    { id: "log-s1", taskId: "sample-r1", type: "browser", level: "info", message: "Navigated to linkedin.com/jobs/view/12345", timestamp: new Date(now - 120000).toISOString(), details: "Page loaded in 2.4s" },
    { id: "log-s2", taskId: "sample-r1", type: "browser", level: "info", message: "Form fields detected: 8 inputs, 2 selects", timestamp: new Date(now - 118000).toISOString() },
    { id: "log-s3", taskId: "sample-r1", type: "browser", level: "warn", message: "ReCAPTCHA detected on page — may require manual intervention", timestamp: new Date(now - 116000).toISOString() },
    { id: "log-s4", taskId: "sample-r1", type: "browser", level: "info", message: "Extracting field metadata (name, label, type, required)...", timestamp: new Date(now - 114000).toISOString() },
    { id: "log-s5", taskId: "sample-r2", type: "ai", level: "info", message: "Cover letter generation started — model: gemini-2.5-flash", timestamp: new Date(now - 300000).toISOString() },
    { id: "log-s6", taskId: "sample-r2", type: "ai", level: "info", message: "Profile context loaded: name, skills, experience (3 entries)", timestamp: new Date(now - 298000).toISOString() },
    { id: "log-s7", taskId: "sample-r2", type: "ai", level: "info", message: "Generating paragraph 1/3...", timestamp: new Date(now - 296000).toISOString() },
    { id: "log-s8", taskId: "sample-r2", type: "ai", level: "debug", message: "Token usage: prompt=847, completion=128 (so far)", timestamp: new Date(now - 294000).toISOString() },
    { id: "log-s9", taskId: "sample-c1", type: "browser", level: "info", message: "Launched headless Chromium (viewport: 1280x720)", timestamp: new Date(now - 2100000).toISOString() },
    { id: "log-s10", taskId: "sample-c1", type: "browser", level: "info", message: "Navigated to nadra.gov.pk — page loaded in 3.1s", timestamp: new Date(now - 2095000).toISOString() },
    { id: "log-s11", taskId: "sample-c1", type: "browser", level: "info", message: "CNIC Renewal form selected from service list", timestamp: new Date(now - 2090000).toISOString() },
    { id: "log-s12", taskId: "sample-c1", type: "browser", level: "info", message: "Filled 12/12 fields successfully ✅", timestamp: new Date(now - 2080000).toISOString() },
    { id: "log-s13", taskId: "sample-c1", type: "browser", level: "info", message: "Screenshot saved to screenshots/cnic-renewal-12345.png", timestamp: new Date(now - 2075000).toISOString() },
    { id: "log-s14", taskId: "sample-f1", type: "browser", level: "error", message: "Login wall detected — redirect to sign-in page", timestamp: new Date(now - 14400000).toISOString(), details: "URL redirected to rozee.pk/login — cannot automate beyond login" },
    { id: "log-s15", taskId: "sample-f1", type: "browser", level: "warn", message: "Aborting — login required for site", timestamp: new Date(now - 14399000).toISOString() },
    { id: "log-s16", taskId: "sample-f2", type: "ai", level: "error", message: "Gemini API error: timeout (30s exceeded)", timestamp: new Date(now - 21600000).toISOString(), details: "Request: enhance FBR tax form data. Timeout after 30000ms" },
    { id: "log-s17", taskId: "sample-c3", type: "ai", level: "info", message: "CV section enhancement requested: experience", timestamp: new Date(now - 10800000).toISOString() },
    { id: "log-s18", taskId: "sample-c3", type: "ai", level: "info", message: "Gemini response received (tokens: 384)", timestamp: new Date(now - 10780000).toISOString() },
    { id: "log-s19", taskId: "sample-c4", type: "ai", level: "info", message: "Search query: React Developer Lahore Pakistan 2025", timestamp: new Date(now - 28800000).toISOString() },
    { id: "log-s20", taskId: "sample-c4", type: "ai", level: "info", message: "You.com API returned 15 results, filtered to 12 unique jobs", timestamp: new Date(now - 28750000).toISOString() },
  ];

  safeWrite(LOGS_KEY, sampleLogs);
}
