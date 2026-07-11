/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/agent/run
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Phase 7: Autonomous AI Decision Engine
 *
 * Accepts a user goal and optional URL, then runs the autonomous agent loop:
 *   Observe → Analyze → Reason → Plan → Execute → Verify → Repeat
 *
 * Streams progress via SSE (Server-Sent Events) so the frontend gets
 * real-time updates as each action is decided and executed.
 *
 * Request:
 *   POST /api/agent/run
 *   Content-Type: application/json
 *   {
 *     "goal": "Apply for this software engineer job",
 *     "url": "https://linkedin.com/jobs/view/12345",
 *     "userProfile": { "name": "Ali", "email": "ali@example.com" },
 *     "files": { "resume": "/path/to/resume.pdf" },
 *     "config": { "maxIterations": 20 }
 *   }
 *
 * Response (SSE stream):
 *   event: action
 *   data: { "iteration": 1, "action": "open_url", "result": { ... } }
 *
 *   event: action
 *   data: { "iteration": 2, "action": "detect_form", "result": { ... } }
 *
 *   event: complete
 *   data: { "success": true, "summary": "...", "timeline": [...] }
 *
 * Non-streaming response (if Accept header doesn't include text/event-stream):
 *   {
 *     "success": true,
 *     "summary": "Completed 8 actions in 3 iterations",
 *     "timeline": [...],
 *     ...
 *   }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { runAgentEngine } from "@/lib/agent-engine";
import type {
  AgentRunInput,
  AgentRunResult,
  AgentTimelineEntry,
  UserProfileData,
  FormFillerFiles,
  AgentEngineConfig,
} from "@/lib/agent-engine";
import { logger } from "@/lib/logger";

// ═══════════════════════════════════════════════════════════════════════════════
// SSE STREAMING
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Create an SSE stream encoder for progressively sending action updates.
 * Uses the Web Streams API (available in Edge Runtime and Node 18+).
 */
interface SSEWriter {
  write(event: string, data: unknown): void;
  close(): void;
  error(err: unknown): void;
}

function createSSEStream(): {
  stream: ReadableStream;
  writer: SSEWriter;
} {
  let controller: ReadableStreamDefaultController;
  const stream = new ReadableStream({
    start(ctrl) {
      controller = ctrl;
    },
  });

  const writer: SSEWriter = {
    write: (event: string, data: unknown) => {
      try {
        const encoder = new TextEncoder();
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      } catch {
        // Stream may have been closed
      }
    },
    close: () => {
      try { controller.close(); } catch {}
    },
    error: (err: unknown) => {
      try { controller.error(err); } catch {}
    },
  };

  return { stream, writer };
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/agent/run
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const {
      goal,
      url,
      userProfile,
      files,
      config: rawConfig,
      context: additionalContext,
    } = body;

    // ── Validate ─────────────────────────────────────────────────────────────
    if (!goal || typeof goal !== "string" || goal.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "goal (string) is required" },
        { status: 400 },
      );
    }

    // ── Parse optional params ────────────────────────────────────────────────
    const parsedUrl = typeof url === "string" ? url.trim() : undefined;
    const parsedProfile = (userProfile && typeof userProfile === "object")
      ? (userProfile as Record<string, unknown>)
      : {};
    const parsedFiles = (files && typeof files === "object")
      ? (files as Record<string, unknown>)
      : {};

    // Clean up profile to only include valid keys
    const cleanProfile: UserProfileData = {};
    if (typeof parsedProfile.name === "string") cleanProfile.name = parsedProfile.name;
    if (typeof parsedProfile.email === "string") cleanProfile.email = parsedProfile.email;
    if (typeof parsedProfile.phone === "string") cleanProfile.phone = parsedProfile.phone;
    if (typeof parsedProfile.city === "string") cleanProfile.city = parsedProfile.city;
    if (typeof parsedProfile.profession === "string") cleanProfile.profession = parsedProfile.profession;
    if (typeof parsedProfile.cnic === "string") cleanProfile.cnic = parsedProfile.cnic;
    if (typeof parsedProfile.education === "string") cleanProfile.education = parsedProfile.education;
    if (typeof parsedProfile.experience === "string") cleanProfile.experience = parsedProfile.experience;
    if (typeof parsedProfile.skills === "string") cleanProfile.skills = parsedProfile.skills;

    // Clean up files
    const cleanFiles: FormFillerFiles = {};
    if (typeof parsedFiles.resume === "string") cleanFiles.resume = parsedFiles.resume;
    if (typeof parsedFiles.photo === "string") cleanFiles.photo = parsedFiles.photo;
    if (typeof parsedFiles.transcript === "string") cleanFiles.transcript = parsedFiles.transcript;
    if (typeof parsedFiles.coverLetter === "string") cleanFiles.coverLetter = parsedFiles.coverLetter;
    if (Array.isArray(parsedFiles.certificates)) cleanFiles.certificates = parsedFiles.certificates.map(String);
    if (Array.isArray(parsedFiles.documents)) cleanFiles.documents = parsedFiles.documents.map(String);

    // Clean up config
    const cleanConfig: Partial<AgentEngineConfig> = {};
    if (rawConfig && typeof rawConfig === "object") {
      const c = rawConfig as Record<string, unknown>;
      if (typeof c.maxIterations === "number") cleanConfig.maxIterations = c.maxIterations;
      if (typeof c.headless === "boolean") cleanConfig.headless = c.headless;
      if (typeof c.actionTimeoutMs === "number") cleanConfig.actionTimeoutMs = c.actionTimeoutMs;
      if (typeof c.navigationTimeoutMs === "number") cleanConfig.navigationTimeoutMs = c.navigationTimeoutMs;
    }

    // ── Check if client wants SSE streaming ────────────────────────────────
    const acceptHeader = req.headers.get("accept") || "";
    const wantsSSE = acceptHeader.includes("text/event-stream");

    if (wantsSSE) {
      // ── SSE streaming mode ─────────────────────────────────────────────
      const { stream, writer } = createSSEStream();

      // Run the agent engine with progress callback that streams via SSE
      runAgentEngine(
        {
          goal: goal.trim(),
          url: parsedUrl,
          userProfile: cleanProfile,
          files: cleanFiles,
          context: typeof additionalContext === "string" ? additionalContext : undefined,
          config: cleanConfig,
        },
        (entry: AgentTimelineEntry) => {
          writer.write("action", entry);
        },
      )
        .then((result: AgentRunResult) => {
          writer.write("complete", result);
          writer.close();
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          writer.write("error", { message: msg });
          writer.close();
        });

      return new NextResponse(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }

    // ── Non-streaming mode ─────────────────────────────────────────────────
    const result = await runAgentEngine({
      goal: goal.trim(),
      url: parsedUrl,
      userProfile: cleanProfile,
      files: cleanFiles,
      context: typeof additionalContext === "string" ? additionalContext : undefined,
      config: cleanConfig,
    });

    return NextResponse.json(result);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/agent/run] Error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        summary: `Agent run failed: ${errMsg}`,
        timeline: [],
        actions: [],
        finalUrl: "",
        pageTitle: "",
        screenshots: [],
        needsUserApproval: false,
        errors: [errMsg],
        durationMs: 0,
        iterations: 0,
      },
      { status: 500 },
    );
  }
}

/**
 * GET /api/agent/run — return endpoint info.
 */
export async function GET() {
  return NextResponse.json({
    name: "PakHelper Autonomous AI Decision Engine",
    endpoint: "POST /api/agent/run",
    description:
      "Phase 7: Autonomous AI Decision Engine. Accepts a user goal and " +
      "optionally a starting URL, then runs the Observe→Analyze→Reason→Plan→" +
      "Execute→Verify loop using Gemini reasoning. Streams progress via SSE.",
    request: {
      goal: "string (required) — the user's task",
      url: "string (optional) — starting URL",
      userProfile: "object (optional) — { name, email, phone, city, ... }",
      files: "object (optional) — { resume, photo, certificates, ... }",
      config: "object (optional) — { maxIterations, headless, ... }",
    },
    response: {
      success: "boolean",
      summary: "string — human-readable summary",
      timeline: "AgentTimelineEntry[] — full action history",
      actions: "AgentAction[] — actions taken",
      finalUrl: "string",
      pageTitle: "string",
      screenshots: "string[] — screenshot paths",
      needsUserApproval: "boolean",
      approvalMessage: "string?",
      detectedForm: "DetectedFormResult?",
      formFillResult: "object?",
      errors: "string[]",
      durationMs: "number",
      iterations: "number",
      sessionId: "string? — database record ID",
    },
    sse_streaming: {
      description: "Set Accept: text/event-stream header for real-time progress updates",
      events: {
        action: "emitted after each action with iteration, action, result",
        complete: "emitted when the run completes with full AgentRunResult",
        error: "emitted on fatal error",
      },
    },
    actions: [
      "open_url", "search_google", "click", "type", "scroll", "wait",
      "select_option", "upload_file", "navigate_back", "navigate_forward",
      "extract_information", "detect_form", "fill_form", "ask_user", "finish",
    ],
    rules: [
      "NEVER submits forms automatically — always asks for user approval",
      "Detects loops (same action 3+ times)",
      "Recovers from failures automatically",
      "Max 30 iterations (configurable)",
      "All actions saved to database via Prisma",
      "No hardcoded website logic — pure AI reasoning",
    ],
  });
}
