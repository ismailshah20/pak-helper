/**
 * POST /api/browser
 *
 * Unified Browser Automation API — execute a single browser action and get
 * structured JSON back.
 *
 * Request body:
 *   {
 *     "action": "search",          // Required — one of: launch, close, navigate,
 *                                  //   search, click, type, upload, screenshot,
 *                                  //   extractText, extractLinks
 *     "url": "https://...",        // For action: navigate
 *     "query": "React jobs",       // For action: search
 *     "selector": "button#submit", // For action: click, type, upload
 *     "value": "Hello",            // For action: type
 *     "filePath": "/path/to.pdf",  // For action: upload
 *     "fullPage": true             // Optional, for action: screenshot
 *   }
 *
 * Response:
 *   {
 *     "success": true,
 *     "action": "search",
 *     "data": { ... },       // Action-specific result payload
 *     "durationMs": 3421
 *   }
 *
 * ─── Session management ─────────────────────────────────────────────────────
 * Because each POST is stateless, the API launches the browser on the first
 * action and keeps it alive via a module-level Map keyed by session ID. Pass
 * the same sessionId on subsequent calls to reuse the browser instance.
 *
 *   // First call — no sessionId
 *   POST /api/browser  { "action": "launch" }
 *   // → { sessionId: "abc123" }
 *
 *   // Subsequent calls — reuse the same session
 *   POST /api/browser  { "action": "search", "sessionId": "abc123", "query": "..." }
 *
 *   // Close when done
 *   POST /api/browser  { "action": "close", "sessionId": "abc123" }
 */

import { NextRequest, NextResponse } from "next/server";
import {
  BrowserService,
  dispatchAction,
  SUPPORTED_ACTIONS,
  type BrowserAction,
  type BrowserActionResponse,
} from "@/lib/browser-service";
import { logger } from "@/lib/logger";

// ─── In-memory session store ─────────────────────────────────────────────────
// This survives across requests within the same server process.
// In production with multiple instances, this should be replaced with
// a shared store (Redis, DB, etc.).

const sessions = new Map<string, BrowserService>();

function getOrCreateSession(sessionId?: string | null): {
  service: BrowserService;
  id: string;
  isNew: boolean;
} {
  if (sessionId && sessions.has(sessionId)) {
    return { service: sessions.get(sessionId)!, id: sessionId, isNew: false };
  }

  const id = `browser-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const service = new BrowserService();
  sessions.set(id, service);
  return { service, id, isNew: true };
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/browser
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  const startTime = performance.now();

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { action, sessionId: rawSessionId, ...params } = body;

    // ── Validate action ─────────────────────────────────────────────────────
    if (!action || typeof action !== "string") {
      return NextResponse.json(
        {
          success: false,
          action: null,
          error: "action (string) is required. Supported actions: " +
            Object.keys(SUPPORTED_ACTIONS).join(", "),
        },
        { status: 400 },
      );
    }

    const normalizedAction = action.trim() as BrowserAction;

    if (!SUPPORTED_ACTIONS[normalizedAction]) {
      return NextResponse.json(
        {
          success: false,
          action: normalizedAction,
          error: `Unknown action "${normalizedAction}". Supported: ${Object.keys(SUPPORTED_ACTIONS).join(", ")}`,
        },
        { status: 400 },
      );
    }

    // ── Validate required params for the action ──────────────────────────────
    const actionMeta = SUPPORTED_ACTIONS[normalizedAction];
    if (actionMeta.params.length > 0) {
      for (const param of actionMeta.params) {
        const val = params[param];
        if (val === undefined || val === null || (typeof val === "string" && val.trim() === "")) {
          return NextResponse.json(
            {
              success: false,
              action: normalizedAction,
              error: `Missing required parameter "${param}" for action "${normalizedAction}"`,
            },
            { status: 400 },
          );
        }
      }
    }

    // ── Validate URL format for navigate action ─────────────────────────────
    if (normalizedAction === "navigate") {
      try {
        new URL(params.url as string);
      } catch {
        return NextResponse.json(
          {
            success: false,
            action: "navigate",
            error: `Invalid URL: "${params.url}"`,
          },
          { status: 400 },
        );
      }
    }

    // ── Get or create session ───────────────────────────────────────────────
    const sessionId = rawSessionId as string | undefined;

    // For "launch", always create a new session (don't reuse)
    let service: BrowserService;
    let sid: string;
    let isNew: boolean;

    if (normalizedAction === "launch") {
      const session = getOrCreateSession(undefined);
      service = session.service;
      sid = session.id;
      isNew = session.isNew;
    } else {
      const session = getOrCreateSession(sessionId);
      service = session.service;
      sid = session.id;
      isNew = session.isNew;
    }

    // ── Auto-launch if not running (except for "launch" action itself) ──────
    if (normalizedAction !== "launch" && !service.isRunning()) {
      const launchResult = await service.launchBrowser();
      if (!launchResult.success) {
        return NextResponse.json(
          {
            success: false,
            action: normalizedAction,
            sessionId: sid,
            error: `Browser not running and auto-launch failed: ${launchResult.error}`,
          },
          { status: 500 },
        );
      }
    }

    // ── Dispatch the action ─────────────────────────────────────────────────
    const response: BrowserActionResponse = await dispatchAction(
      service,
      normalizedAction,
      params as Record<string, unknown>,
    );

    // ── Auto-close on "close" action and clean up session ───────────────────
    if (normalizedAction === "close") {
      sessions.delete(sid);
    }

    // ── Clean up orphaned sessions older than 5 minutes ─────────────────────
    if (isNew || normalizedAction === "launch") {
      // Schedule cleanup of sessions that have been idle too long
      // (This runs inline but only cleans up sessions that aren't this one)
      cleanupStaleSessions(sid);
    }

    const totalDuration = Math.round(performance.now() - startTime);

    return NextResponse.json({
      ...response,
      sessionId: sid,
      durationMs: totalDuration,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/browser] Unhandled error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        action: null,
        sessionId: null,
        error: `Server error: ${errMsg}`,
        durationMs: Math.round(performance.now() - startTime),
      },
      { status: 500 },
    );
  }
}

// ─── Session cleanup helper ───────────────────────────────────────────────────

/** Remove any sessions whose browser is no longer running (orphaned). */
function cleanupStaleSessions(activeSessionId: string): void {
  for (const [id, service] of sessions.entries()) {
    if (id === activeSessionId) continue;
    if (!service.isRunning()) {
      sessions.delete(id);
    }
  }
}
