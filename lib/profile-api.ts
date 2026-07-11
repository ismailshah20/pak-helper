/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * lib/profile-api.ts — Client‑side Profile API helper
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * API-first: tries the /api/profile endpoint, falls back to localStorage cache.
 * localStorage is never the source of truth for logged-in users.
 *
 * Key difference from lib/auth.ts getProfile()/saveProfile():
 *   - auth.ts   → synchronous, localStorage-only
 *   - profile-api.ts → async, API-first with localStorage as cache
 *
 * For server-side code (submission-engine, etc.), import from lib/auth.ts
 * which safely no-ops when typeof window === "undefined".
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import type { UserProfile } from "@/lib/auth";

const API_BASE = "/api/profile";
const LS_KEY = "pakhelper_profile";

// ─── localStorage helpers (cache only) ────────────────────────────────────────

function cacheGet(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function cacheSet(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(profile));
  } catch {
    // non-critical cache write
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Fetch the user profile — API first, localStorage cache fallback.
 */
export async function fetchProfile(): Promise<UserProfile | null> {
  try {
    const res = await fetch(API_BASE, {
      method: "GET",
      credentials: "include",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        profile?: Record<string, unknown>;
      };
      if (data.success && data.profile) {
        const p: UserProfile = {
          name: (data.profile.name as string) || "",
          email: (data.profile.email as string) || "",
          phone: (data.profile.phone as string) || "",
          city: (data.profile.city as string) || "",
          profession: (data.profile.profession as string) || "",
          createdAt: (data.profile.createdAt as string) || new Date().toISOString(),
        };
        cacheSet(p); // update cache
        return p;
      }
    }
  } catch {
    // Offline or network error — fall through to cache
  }

  // Fall back to localStorage cache
  return cacheGet();
}

/**
 * Save the user profile — API first, always update localStorage cache.
 * Returns true if the API call succeeded, false otherwise.
 */
export async function saveProfile(profile: UserProfile): Promise<boolean> {
  // Always update localStorage cache first (offline-first)
  cacheSet(profile);

  try {
    const res = await fetch(API_BASE, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: profile.name || undefined,
        email: profile.email || undefined,
        phone: profile.phone || undefined,
        city: profile.city || undefined,
        profession: profile.profession || undefined,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { success?: boolean };
      return data.success === true;
    }
    return false;
  } catch {
    // Offline — already cached locally
    return false;
  }
}
