/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * lib/rate-limiter.ts — In-Memory IP-based Rate Limiter
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Uses a sliding-window approach per IP address.
 *
 * IMPORTANT: This is in-memory only, so limits reset on server restart and
 * are NOT shared across multiple server instances (Vercel edge functions,
 * multiple pods, etc.). For production multi-instance deployments, swap in
 * @upstash/ratelimit or a Redis-backed limiter.
 *
 * Usage:
 *   import { rateLimit } from "@/lib/rate-limiter";
 *
 *   const { allowed, retryAfter } = rateLimit(req, 5, 60_000);
 *   if (!allowed) return retryAfterResponse(retryAfter);
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";

// ─── Types ───────────────────────────────────────────────────────────────────

interface RateLimitEntry {
  /** Timestamps of requests within the window (milliseconds) */
  timestamps: number[];
}

// ─── In-memory store ─────────────────────────────────────────────────────────

/** Map<"ip:route", RateLimitEntry> */
const store = new Map<string, RateLimitEntry>();

// ─── Cleanup stale entries every 5 minutes ───────────────────────────────────

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanupStaleEntries(): void {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, entry] of store.entries()) {
    // Remove entries with no recent activity
    if (entry.timestamps.length === 0 || now - entry.timestamps[entry.timestamps.length - 1] > CLEANUP_INTERVAL_MS) {
      store.delete(key);
    }
  }
}

// ─── Extract client IP from request ──────────────────────────────────────────

function getClientIp(req: NextRequest): string {
  // Check Vercel / proxy headers first
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    // x-forwarded-for can be "client, proxy1, proxy2" — take the first
    return forwarded.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp;
  // Fall back to a pseudo-IP (won't be accurate behind proxies without headers)
  return "127.0.0.1";
}

// ─── Rate limit check ────────────────────────────────────────────────────────

export interface RateLimitResult {
  /** Whether the request is allowed through */
  allowed: boolean;
  /** Remaining requests in the current window */
  remaining: number;
  /** Milliseconds until the window resets */
  resetInMs: number;
  /** Seconds until the client should retry (only set when !allowed) */
  retryAfter?: number;
}

/**
 * Check if a request should be rate-limited.
 *
 * @param req      - The incoming NextRequest
 * @param limit    - Maximum number of requests allowed in the window
 * @param windowMs - Window duration in milliseconds (default: 60_000 = 1 minute)
 * @param prefix   - Optional prefix to separate rate limit buckets (default: auto-detected from URL)
 */
export function rateLimit(
  req: NextRequest,
  limit: number,
  windowMs: number = 60_000,
  prefix?: string,
): RateLimitResult {
  // Auto-detect prefix from pathname
  const pathname = req.nextUrl?.pathname ?? "/";
  const bucketPrefix = prefix ?? pathname;

  const ip = getClientIp(req);
  const key = `${ip}:${bucketPrefix}`;
  const now = Date.now();

  // Get or create entry
  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(key, entry);
  }

  // Remove timestamps outside the window
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs);

  // Check if limit exceeded
  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0];
    const resetInMs = windowMs - (now - oldest);
    return {
      allowed: false,
      remaining: 0,
      resetInMs,
      retryAfter: Math.ceil(resetInMs / 1000),
    };
  }

  // Allow the request — record it
  entry.timestamps.push(now);

  // Periodic cleanup
  cleanupStaleEntries();

  return {
    allowed: true,
    remaining: limit - entry.timestamps.length,
    resetInMs: windowMs - (now - entry.timestamps[0]),
  };
}

// ─── Convenience: build a 429 response ───────────────────────────────────────

/**
 * Build a 429 Too Many Requests response from a rate limit result.
 */
export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    {
      success: false,
      message: `Too many requests. Please try again in ${result.retryAfter ?? 60} seconds.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfter ?? 60),
        "X-RateLimit-Limit": "0",
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil((Date.now() + result.resetInMs) / 1000)),
      },
    },
  );
}

/**
 * Convenience: check rate limit and return early response if exceeded.
 * Returns null if the request is allowed, or a 429 response if blocked.
 */
export function checkRateLimit(
  req: NextRequest,
  limit: number,
  windowMs?: number,
): NextResponse | null {
  const result = rateLimit(req, limit, windowMs);
  if (!result.allowed) {
    return rateLimitResponse(result);
  }
  return null;
}
