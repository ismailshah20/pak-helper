/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * lib/logger.ts — Gated Logger
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Silences verbose console output in production by default.
 *   - logger.log / logger.warn / logger.error → gated behind NODE_ENV check
 *   - Set NEXT_PUBLIC_DEBUG=true to re-enable all logging in production
 *
 * In practice: console spam disappears from production builds (Vercel, etc.)
 * while staying visible during development.
 *
 * Usage:
 *   import { logger } from "@/lib/logger";
 *   logger.log("some debug info");
 *   logger.error("something bad", err);
 * ═══════════════════════════════════════════════════════════════════════════════
 */

// NODE_ENV is replaced at compile-time in both server and client bundles.
// NEXT_PUBLIC_DEBUG is available on the client side when prefixed with NEXT_PUBLIC_.
const IS_DEV =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_DEBUG === "true";

/**
 * Check whether logging is currently enabled.
 */
export function isLoggingEnabled(): boolean {
  return IS_DEV;
}

/**
 * Gated console.log — silent in production unless DEBUG=true.
 */
export function log(...args: any[]): void {
  if (IS_DEV) {
    // eslint-disable-next-line no-console
    console.log(...args);
  }
}

/**
 * Gated console.warn — silent in production unless DEBUG=true.
 */
export function warn(...args: any[]): void {
  if (IS_DEV) {
    // eslint-disable-next-line no-console
    console.warn(...args);
  }
}

/**
 * Gated console.error — silent in production unless DEBUG=true.
 */
export function error(...args: any[]): void {
  if (IS_DEV) {
    // eslint-disable-next-line no-console
    console.error(...args);
  }
}

/**
 * Convenience namespace export.
 *
 *   logger.log("hello");
 *   logger.error("fail", err);
 */
export const logger = { log, warn, error, isEnabled: isLoggingEnabled };
