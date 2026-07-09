/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * lib/applications-api.ts — Client‑side Application API helper
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Each function tries the API first, then falls back to localStorage so the app
 * works both online (authenticated) and offline (guest / no connection).
 *
 * localStorage key: "pakhelper_applications"  (same as lib/auth.ts)
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import type { Application, AppStatus } from "@/lib/auth";

const API_BASE = "/api/applications";
const LS_KEY = "pakhelper_applications";

// ─── localStorage helpers ─────────────────────────────────────────────────────

function lsGet(): Application[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Application[]) : [];
  } catch {
    return [];
  }
}

function lsSet(apps: Application[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_KEY, JSON.stringify(apps));
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Fetch all applications — API first, localStorage fallback.
 */
export async function fetchApplications(): Promise<Application[]> {
  try {
    const res = await fetch(API_BASE, {
      method: "GET",
      credentials: "include",
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.applications)) {
        const apps = data.applications as Application[];
        lsSet(apps); // cache
        return apps;
      }
    }
  } catch {
    // offline — fall through
  }
  return lsGet();
}

/**
 * Create a new application — API first, localStorage fallback.
 */
export async function createApplication(
  app: Omit<Application, "id" | "appliedAt"> & { id?: string; appliedAt?: string },
): Promise<Application> {
  try {
    const res = await fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(app),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.application) {
        const created = data.application as Application;
        // Update localStorage cache
        const existing = lsGet().filter((a) => a.id !== created.id);
        lsSet([created, ...existing]);
        return created;
      }
    }
  } catch {
    // offline — fall through
  }

  // Fallback: save to localStorage only
  const fallback: Application = {
    id: app.id || crypto.randomUUID?.() || Math.random().toString(36).slice(2, 11),
    ...app,
    appliedAt: app.appliedAt || new Date().toISOString(),
  } as Application;

  const existing = lsGet().filter((a) => a.id !== fallback.id);
  lsSet([fallback, ...existing]);
  return fallback;
}

/**
 * Update an application's status (or other fields) — API first, localStorage fallback.
 */
export async function patchApplication(
  id: string,
  updates: Partial<Pick<Application, "status" | "appliedOnSite" | "title" | "company" | "location" | "salary" | "formType" | "url" | "referenceNumber" | "fields">>,
): Promise<void> {
  try {
    await fetch(`${API_BASE}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(updates),
    });
  } catch {
    // offline — fall through to localStorage
  }

  // Always update localStorage cache
  const apps = lsGet().map((a) => (a.id === id ? { ...a, ...updates } : a));
  lsSet(apps);
}

/**
 * Delete an application — API first, localStorage fallback.
 */
export async function deleteApplication(id: string): Promise<void> {
  try {
    await fetch(`${API_BASE}/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
  } catch {
    // offline — fall through to localStorage
  }

  // Always update localStorage cache
  const apps = lsGet().filter((a) => a.id !== id);
  lsSet(apps);
}
