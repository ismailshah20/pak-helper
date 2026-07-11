/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PakHelper Autonomous AI Decision Engine (Phase 7)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Instead of following fixed rules, the AI continuously:
 *   1. OBSERVE  — Read current browser state, page content, form fields
 *   2. ANALYZE  — Understand what's on the page and what has been done
 *   3. REASON   — Use Gemini to think about the best next action
 *   4. PLAN     — Decide exactly one action (from 15 possible actions)
 *   5. EXECUTE  — Perform the action via BrowserEngine
 *   6. VERIFY   — Confirm the action had the expected effect
 *   7. REPEAT   — Until goal is achieved or human approval is needed
 *
 * Key principles:
 *   - No hardcoded website logic — ALL reasoning is AI-driven
 *   - Never submits forms automatically — always asks for human approval
 *   - Detects loops, detects failures, recovers automatically
 *   - Complete action history with reasoning saved
 *   - Everything persisted to database via Prisma
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { BrowserEngine } from "./browser";
import type { NavigationResult, ScreenshotResult, ExtractResult } from "./browser";
import { geminiChatOpenAI } from "./gemini";
import { detectForms } from "./form-detector/index";
import { intelligentAutoFill } from "./form-filler";
import type { FormFillerFiles, FormFillerConfig, UserProfileData, DetectedFormResult } from "./form-filler";
import { analyzeWebsite } from "./website-intelligence";
import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";
import { logger } from "@/lib/logger";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/** All possible actions the agent can decide to take */
export type AgentActionType =
  | "open_url"
  | "search_google"
  | "click"
  | "type"
  | "scroll"
  | "wait"
  | "select_option"
  | "upload_file"
  | "navigate_back"
  | "navigate_forward"
  | "extract_information"
  | "detect_form"
  | "fill_form"
  | "ask_user"
  | "finish";

/** A single action with its parameters */
export interface AgentAction {
  type: AgentActionType;
  reasoning: string;
  params: Record<string, unknown>;
  timestamp: string;
}

/** Result of executing an action */
export interface ActionResult {
  action: AgentAction;
  success: boolean;
  output: string;
  error?: string;
  durationMs: number;
  screenshot?: string;
}

/** Browser context snapshot passed to Gemini for reasoning */
export interface BrowserContext {
  url: string;
  title: string;
  visibleText: string;
  formCount: number;
  fieldCount: number;
  pageHeight: number;
  scrollPosition: number;
  /** Website Intelligence: classified page type + structured data */
  pageType?: string;
  pageOrg?: string;
  pageDeadline?: string;
  pageSalary?: string;
}

/** Agent engine configuration */
export interface AgentEngineConfig {
  /** Maximum loop iterations before forced finish (default: 30) */
  maxIterations: number;
  /** Maximum consecutive identical actions before loop detection (default: 3) */
  loopDetectionThreshold: number;
  /** Maximum retries for a failed action (default: 2) */
  maxRetries: number;
  /** Gemini model for reasoning (default: gemini-2.5-flash) */
  model: string;
  /** Whether to run browser headless (default: true) */
  headless: boolean;
  /** Viewport width (default: 1280) */
  viewportWidth: number;
  /** Viewport height (default: 720) */
  viewportHeight: number;
  /** Action timeout in ms (default: 15000) */
  actionTimeoutMs: number;
  /** Navigation timeout in ms (default: 30000) */
  navigationTimeoutMs: number;
}

/** Input to start an agent run */
export interface AgentRunInput {
  /** The user's high-level goal (e.g., "Apply for this job") */
  goal: string;
  /** Starting URL (optional) */
  url?: string;
  /** User profile data */
  userProfile?: UserProfileData;
  /** File paths for uploads */
  files?: FormFillerFiles;
  /** Additional context */
  context?: string;
  /** Engine config overrides */
  config?: Partial<AgentEngineConfig>;
  /** User ID for database persistence (optional) */
  userId?: string;
}

/** A single step in the agent's timeline */
export interface AgentTimelineEntry {
  iteration: number;
  action: AgentAction;
  result: ActionResult;
  timestamp: string;
}

/** Final result of an agent run */
export interface AgentRunResult {
  /** Whether the goal was achieved */
  success: boolean;
  /** Summary of what happened */
  summary: string;
  /** Full action timeline */
  timeline: AgentTimelineEntry[];
  /** The performed actions */
  actions: AgentAction[];
  /** Final browser URL */
  finalUrl: string;
  /** Final page title */
  pageTitle: string;
  /** Screenshot paths */
  screenshots: string[];
  /** Whether user approval is needed */
  needsUserApproval: boolean;
  /** User approval request message (if needsUserApproval) */
  approvalMessage?: string;
  /** Detected form result (if forms were detected) */
  detectedForm?: DetectedFormResult;
  /** Form fill result (if form was filled) */
  formFillResult?: Record<string, unknown>;
  /** Any errors encountered */
  errors: string[];
  /** Duration in ms */
  durationMs: number;
  /** Total iterations */
  iterations: number;
  /** Database record ID (if saved) */
  sessionId?: string;
}

/** Progress callback for streaming */
export type ProgressCallback = (entry: AgentTimelineEntry) => void | Promise<void>;

/** Internal state of the agent engine */
interface AgentState {
  goal: string;
  url: string;
  userId?: string;
  userProfile: UserProfileData;
  files: FormFillerFiles;
  config: AgentEngineConfig;
  engine: BrowserEngine;
  context: BrowserContext;
  actionHistory: AgentTimelineEntry[];
  previousActions: string[];
  consecutiveSameAction: number;
  lastActionType: AgentActionType | null;
  screenshots: string[];
  detectedForm: DetectedFormResult | null;
  formFillResult: Record<string, unknown> | null;
  needsUserApproval: boolean;
  approvalMessage: string;
  errors: string[];
  iteration: number;
  startTime: number;
  dbSessionId: string | null;
  onProgress?: ProgressCallback;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEFAULTS
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_CONFIG: AgentEngineConfig = {
  maxIterations: 30,
  loopDetectionThreshold: 3,
  maxRetries: 2,
  model: "gemini-2.5-flash",
  headless: true,
  viewportWidth: 1280,
  viewportHeight: 720,
  actionTimeoutMs: 15_000,
  navigationTimeoutMs: 30_000,
};

// ═══════════════════════════════════════════════════════════════════════════════
// GEMINI REASONING
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Build the system prompt for the Gemini reasoning model.
 * This prompt defines the 15 possible actions and the decision-making framework.
 */
function buildSystemPrompt(): string {
  return `You are PakHelper's Autonomous Browser Agent. Your job is to help users accomplish tasks on websites by deciding ONE action at a time.

AVAILABLE ACTIONS:
1. **open_url** — Navigate to a URL. Params: { url: string }
2. **search_google** — Search Google. Params: { query: string }
3. **click** — Click an element. Params: { selector: string, description: string }
4. **type** — Type into a field. Params: { selector: string, text: string, clearFirst?: boolean }
5. **scroll** — Scroll the page. Params: { direction: "down" | "up" | "toBottom" | "toTop", amount?: number }
6. **wait** — Wait for some time or condition. Params: { ms: number, reason: string }
7. **select_option** — Select from a dropdown. Params: { selector: string, value: string }
8. **upload_file** — Upload a file. Params: { fileCategory: string, selector?: string }
9. **navigate_back** — Go back in browser history.
10. **navigate_forward** — Go forward in browser history.
11. **extract_information** — Extract text from the page. Params: { selector?: string, reason: string }
12. **detect_form** — Detect and analyze all forms on the current page.
13. **fill_form** — Use the intelligent form filler to auto-fill the detected form. Params: { }
14. **ask_user** — Ask the user for input or clarification. Params: { question: string, options?: string[] }
15. **finish** — The task is complete. Params: { summary: string, needsUserApproval: boolean, approvalMessage?: string }

DECISION FRAMEWORK:
- OBSERVE: Look at the current page context (URL, title, visible text, form count)
- ANALYZE: Understand what stage of the task you're at
- REASON: Think about what needs to happen next
- PLAN: Choose ONE action that makes the most progress toward the goal

RULES:
1. You MUST return ONLY valid JSON with exactly this structure: { "action": "action_name", "reasoning": "your reasoning here", "params": { ... } }
2. Choose ONE action per response — never chain multiple actions
3. If a page has a form, use extract_information or detect_form before fill_form
4. Before filling a form, always detect_form first
5. NEVER submit a form automatically — if submission is needed, use finish with needsUserApproval: true
6. If you're stuck (same action 3+ times), try a different approach
7. Be conservative — wait for pages to load, verify actions had effect
8. If you need information from the user, use ask_user
9. When the goal is achieved, use finish
10. Extract_information helps you understand what's on the page — use it when you need context

IMPORTANT: Return ONLY a JSON object. No markdown, no code blocks, no extra text.
The JSON must have keys: action, reasoning, params.`;
}

/**
 * Build the context message for Gemini — includes current browser state and action history.
 */
function buildContextMessage(state: AgentState): string {
  const historySummary = state.actionHistory
    .slice(-10) // Last 10 actions for context window
    .map((e, i) => {
      const a = e.action;
      const r = e.result;
      return `  ${i + 1}. ${a.type} — ${r.success ? "✅" : "❌"} "${JSON.stringify(a.params).slice(0, 120)}" ${r.output ? `→ "${r.output.slice(0, 100)}"` : ""}`;
    })
    .join("\n");

  const fileSummary = Object.entries(state.files)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `  ${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
    .join("\n");

  // Build intelligence section if available
  let intelligenceSection = "";
  if (state.context.pageType) {
    intelligenceSection = `\nPAGE INTELLIGENCE:
  Type: ${state.context.pageType}
  Organization: ${state.context.pageOrg || "Unknown"}
  Deadline: ${state.context.pageDeadline || "N/A"}
  Salary: ${state.context.pageSalary || "N/A"}`;
  }

  return `USER GOAL: ${state.goal}

CURRENT PAGE:
  URL: ${state.context.url}
  Title: ${state.context.title}
  Visible Text (first 500 chars): ${state.context.visibleText.slice(0, 500)}
  Forms Detected: ${state.context.formCount}
  Total Fields: ${state.context.fieldCount}
  Page Height: ${state.context.pageHeight}px
  Scroll Position: ${state.context.scrollPosition}px${intelligenceSection}

USER PROFILE:
  Name: ${state.userProfile.name || "Not set"}
  Email: ${state.userProfile.email || "Not set"}
  Phone: ${state.userProfile.phone || "Not set"}
  City: ${state.userProfile.city || "Not set"}
  Profession: ${state.userProfile.profession || "Not set"}

AVAILABLE FILES:
${fileSummary || "  None"}

ITERATION ${state.iteration + 1} / ${state.config.maxIterations}

RECENT ACTION HISTORY (last 10):
${historySummary || "  No actions taken yet"}

Based on the current page and the user's goal, what is the single best next action?`;
}

/**
 * Call Gemini to decide the next action.
 */
async function decideNextAction(state: AgentState): Promise<AgentAction> {
  const systemPrompt = buildSystemPrompt();
  const contextMessage = buildContextMessage(state);

  // Check for loop detection
  if (state.consecutiveSameAction >= state.config.loopDetectionThreshold) {
    return {
      type: "extract_information",
      reasoning: `Loop detected: "${state.lastActionType}" was repeated ${state.consecutiveSameAction} times. Extracting fresh page context to reconsider approach.`,
      params: { reason: "Loop detection — getting fresh page context" },
      timestamp: new Date().toISOString(),
    };
  }

  try {
    const response = await geminiChatOpenAI(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: contextMessage },
      ],
      undefined,
      512,
    );

    const content = response.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from Gemini");
    }

    // Parse the JSON response
    const parsed = JSON.parse(content.trim()) as {
      action?: string;
      reasoning?: string;
      params?: Record<string, unknown>;
    };

    const actionType = parsed.action as AgentActionType;
    if (!actionType || !ALLOWED_ACTIONS.has(actionType)) {
      throw new Error(`Invalid action: "${actionType}". Must be one of: ${[...ALLOWED_ACTIONS].join(", ")}`);
    }

    return {
      type: actionType,
      reasoning: parsed.reasoning || "No reasoning provided",
      params: parsed.params || {},
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Fallback: extract information to re-orient
    return {
      type: "extract_information",
      reasoning: `Failed to decide next action: ${msg.slice(0, 150)}. Falling back to page extraction.`,
      params: { reason: "AI decision failure fallback" },
      timestamp: new Date().toISOString(),
    };
  }
}

const ALLOWED_ACTIONS = new Set<AgentActionType>([
  "open_url", "search_google", "click", "type", "scroll", "wait",
  "select_option", "upload_file", "navigate_back", "navigate_forward",
  "extract_information", "detect_form", "fill_form", "ask_user", "finish",
]);

// ═══════════════════════════════════════════════════════════════════════════════
// ACTION EXECUTOR
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Execute a single action using the BrowserEngine.
 */
async function executeAction(
  state: AgentState,
  action: AgentAction,
): Promise<ActionResult> {
  const startTime = performance.now();
  const { engine } = state;
  let output = "";
  let error: string | undefined;
  let success = false;

  try {
    switch (action.type) {
      case "open_url": {
        const url = action.params.url as string;
        if (!url) throw new Error("open_url requires 'url' param");

        const navResult: NavigationResult = await engine.navigate({
          url,
          waitUntil: "networkidle",
          timeout: state.config.navigationTimeoutMs,
        });
        output = `Navigated to ${navResult.finalUrl} (title: "${navResult.title}")`;
        success = true;

        // Update context
        await refreshBrowserContext(state);
        break;
      }

      case "search_google": {
        const query = action.params.query as string;
        if (!query) throw new Error("search_google requires 'query' param");

        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        await engine.navigate({ url: searchUrl, waitUntil: "networkidle", timeout: state.config.navigationTimeoutMs });
        await engine.wait(1500);
        output = `Searched Google for "${query}"`;
        success = true;
        await refreshBrowserContext(state);
        break;
      }

      case "click": {
        const selector = action.params.selector as string;
        if (!selector) throw new Error("click requires 'selector' param");

        try {
          await engine.waitForSelector(selector, { state: "visible", timeout: state.config.actionTimeoutMs });
          await engine.scroll({ selector, behavior: "instant" });
          await engine.wait(300);
          await engine.click({ selector, waitForNavigation: "networkidle" });
          output = `Clicked "${selector}" (${action.params.description || selector})`;
          success = true;
        } catch {
          // Try without navigation wait
          await engine.waitForSelector(selector, { state: "visible", timeout: state.config.actionTimeoutMs });
          await engine.scroll({ selector, behavior: "instant" });
          await engine.wait(300);
          await engine.click({ selector });
          output = `Clicked "${selector}" (no navigation)`;
          success = true;
        }
        await engine.wait(1000);
        await refreshBrowserContext(state);
        break;
      }

      case "type": {
        const selector = action.params.selector as string;
        const text = action.params.text as string;
        if (!selector || text === undefined) throw new Error("type requires 'selector' and 'text' params");

        const clearFirst = action.params.clearFirst !== false;
        await engine.waitForSelector(selector, { state: "visible", timeout: state.config.actionTimeoutMs });
        await engine.type({ selector, text, clearFirst, delay: 8 });
        output = `Typed "${text.slice(0, 50)}${text.length > 50 ? "..." : ""}" into "${selector}"`;
        success = true;
        break;
      }

      case "scroll": {
        const direction = action.params.direction as string;
        if (direction === "toBottom") {
          await engine.scroll({ toBottom: true, behavior: "smooth" });
        } else if (direction === "toTop") {
          await engine.scroll({ toTop: true, behavior: "smooth" });
        } else {
          const amount = (action.params.amount as number) || 500;
          const y = direction === "up" ? -amount : amount;
          await engine.scroll({ y, behavior: "smooth" });
        }
        output = `Scrolled ${direction || "down"}`;
        success = true;
        await refreshBrowserContext(state);
        break;
      }

      case "wait": {
        const ms = (action.params.ms as number) || 1000;
        await engine.wait(ms);
        output = `Waited ${ms}ms${action.params.reason ? ` (${action.params.reason})` : ""}`;
        success = true;
        break;
      }

      case "select_option": {
        const selector = action.params.selector as string;
        const value = action.params.value as string;
        if (!selector || !value) throw new Error("select_option requires 'selector' and 'value' params");

        await engine.waitForSelector(selector, { state: "visible", timeout: state.config.actionTimeoutMs });
        await engine.evaluateWithArgs(
          (args: { sel: string; val: string }) => {
            const el = document.querySelector(args.sel) as HTMLSelectElement;
            if (!el) return;
            const opt = [...el.options].find(
              (o) => o.value === args.val || o.text.toLowerCase().includes(args.val.toLowerCase()),
            );
            if (opt) {
              el.value = opt.value;
              el.dispatchEvent(new Event("change", { bubbles: true }));
            }
          },
          { sel: selector, val: value },
        );
        output = `Selected "${value}" in dropdown "${selector}"`;
        success = true;
        break;
      }

      case "upload_file": {
        const fileCategory = action.params.fileCategory as string;
        const preferredSelector = action.params.selector as string | undefined;

        // Find the file from available files
        let filePath = resolveFileForCategory(fileCategory, state.files);
        if (!filePath) {
          throw new Error(`No file available for category: "${fileCategory}"`);
        }

        const selectors = preferredSelector
          ? [preferredSelector, 'input[type="file"]']
          : ['input[type="file"]', `input[name*="${fileCategory}" i]`];

        let uploaded = false;
        for (const sel of selectors) {
          try {
            await engine.waitForSelector(sel, { state: "visible", timeout: 3000 });
            await engine.upload({ selector: sel, files: filePath });
            output = `Uploaded "${filePath}" to "${sel}"`;
            uploaded = true;
            success = true;
            break;
          } catch { continue; }
        }

        if (!uploaded) throw new Error(`Could not find file input for "${fileCategory}"`);
        break;
      }

      case "navigate_back": {
        await engine.goBack("networkidle");
        output = "Navigated back";
        success = true;
        await refreshBrowserContext(state);
        break;
      }

      case "navigate_forward": {
        await engine.goForward("networkidle");
        output = "Navigated forward";
        success = true;
        await refreshBrowserContext(state);
        break;
      }

      case "extract_information": {
        const selector = action.params.selector as string | undefined;
        let extractResult: ExtractResult;

        if (selector) {
          extractResult = await engine.extract({ selector });
        } else {
          extractResult = await engine.extract({ asHtml: false });
        }

        output = extractResult.content || "(empty page)";
        if (extractResult.matchCount > 1) {
          output = `[${extractResult.matchCount} matches] ${output.slice(0, 1500)}`;
        } else {
          output = output.slice(0, 2000);
        }
        success = true;
        break;
      }

      case "detect_form": {
        // Get the page HTML
        const htmlResult = await engine.extract({ asHtml: true });
        const html = htmlResult.content;

        // Use the form detector
        const detectionResult = detectForms({
          url: state.context.url,
          html,
          detectStandalone: true,
          includeHidden: false,
        });

        if (detectionResult.success) {
          state.detectedForm = detectionResult;
          output = `Detected ${detectionResult.totalForms} form(s) with ${detectionResult.totalFields} field(s): ${detectionResult.forms.map((f: { index: number; fieldCount: number }) => `form#${f.index} (${f.fieldCount} fields)`).join(", ")}`;
        } else {
          output = `Form detection failed: ${detectionResult.error}`;
        }
        success = detectionResult.success;
        break;
      }

      case "fill_form": {
        if (!state.detectedForm) {
          throw new Error("No detected form. Run detect_form first.");
        }

        const fillResult = await intelligentAutoFill({
          url: state.context.url,
          detectedForm: state.detectedForm,
          userProfile: state.userProfile,
          files: Object.keys(state.files).length > 0 ? state.files : undefined,
          config: {
            headless: state.config.headless,
            viewportWidth: state.config.viewportWidth,
            viewportHeight: state.config.viewportHeight,
            actionTimeoutMs: state.config.actionTimeoutMs,
            navigationTimeoutMs: state.config.navigationTimeoutMs,
          },
        });

        state.formFillResult = fillResult as unknown as Record<string, unknown>;

        const filled = fillResult.filledFields.length;
        const missing = fillResult.missingFields.length;
        output = `Form filled: ${filled} fields filled (${fillResult.filledFields.filter((f) => f.method === "profile").length} from profile, ${fillResult.filledFields.filter((f) => f.method === "ai").length} AI-generated), ${missing} missing, ${fillResult.uploadedFiles.filter((u) => u.success).length} files uploaded`;
        success = true;

        if (fillResult.screenshot) {
          state.screenshots.push(fillResult.screenshot);
        }

        // If form is ready to submit but we never submit — ask user
        if (fillResult.readyToSubmit && missing === 0) {
          state.needsUserApproval = true;
          state.approvalMessage = `Form is ready to submit! ✅\n\n${filled} fields filled.\n${fillResult.uploadedFiles.filter((u) => u.success).length} files uploaded.\n\nDo you want me to submit the form?`;
        }
        break;
      }

      case "ask_user": {
        const question = action.params.question as string;
        state.needsUserApproval = true;
        state.approvalMessage = question;
        output = `Asked user: ${question}`;
        success = true;
        break;
      }

      case "finish": {
        const summary = action.params.summary as string;
        const needsApproval = action.params.needsUserApproval as boolean ?? false;
        state.needsUserApproval = needsApproval;
        state.approvalMessage = action.params.approvalMessage as string || summary;
        output = summary || "Task complete";
        success = true;
        break;
      }

      default: {
        throw new Error(`Unknown action type: ${(action as { type: string }).type}`);
      }
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    success = false;
    state.errors.push(error);
  }

  const durationMs = Math.round(performance.now() - startTime);

  // Take screenshot after each action for record
  let screenshotPath: string | undefined;
  try {
    const ssResult: ScreenshotResult = await engine.screenshot({
      fullPage: false,
      type: "png",
    });
    screenshotPath = ssResult.filePath;
    state.screenshots.push(ssResult.filePath);
  } catch {
    // Screenshot failure is non-fatal
  }

  return {
    action,
    success,
    output,
    error,
    durationMs,
    screenshot: screenshotPath,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATE HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Refresh the browser context snapshot.
 */
async function refreshBrowserContext(state: AgentState): Promise<void> {
  try {
    const url = state.engine.getCurrentUrl();
    const title = await state.engine.getPageTitle();

    let visibleText = "";
    try {
      const extract = await state.engine.extract();
      visibleText = extract.content;
    } catch { /* non-fatal */ }

    let pageHeight = 0;
    let scrollPosition = 0;
    try {
      pageHeight = await state.engine.evaluate(() => document.body.scrollHeight);
      scrollPosition = await state.engine.evaluate(() => window.scrollY);
    } catch { /* non-fatal */ }

    let formCount = 0;
    let fieldCount = 0;
    try {
      formCount = await state.engine.evaluate(() => document.forms.length);
    } catch { /* non-fatal */ }

    state.context = {
      url,
      title,
      visibleText,
      formCount,
      fieldCount,
      pageHeight,
      scrollPosition,
    };
  } catch {
    // If we can't refresh, keep old context
  }
}

/**
 * Resolve a file category to an actual file path from the provided files.
 */
function resolveFileForCategory(category: string, files: FormFillerFiles): string | null {
  const cat = category.toLowerCase();
  if (cat === "resume" && files.resume) return files.resume;
  if (cat === "photo" && files.photo) return files.photo;
  if (cat === "transcript" && files.transcript) return files.transcript;
  if (cat === "coverletter" && files.coverLetter) return files.coverLetter;
  if ((cat === "certificate" || cat === "certificates") && files.certificates?.length) return files.certificates[0];
  if ((cat === "document" || cat === "documents") && files.documents?.length) return files.documents[0];
  if (files.resume) return files.resume;
  if (files.documents?.length) return files.documents[0];
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DATABASE PERSISTENCE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Save an agent session to the database.
 */
async function saveSessionToDb(state: AgentState, result: AgentRunResult): Promise<string | null> {
  // Skip DB persistence if no userId is available
  if (!state.userId) return null;

  try {
    const metadataJson = JSON.stringify({
      goal: state.goal,
      iterations: state.iteration,
      totalDurationMs: result.durationMs,
      actionHistory: state.actionHistory.map((e) => ({
        action: e.action.type,
        success: e.result.success,
        params: e.action.params,
      })),
    });

    // Try to create a browser session record
    const session = await prisma.browserSession.create({
      data: {
        userId: state.userId,
        url: state.url,
        status: result.success ? "Completed" : "Failed",
        metadata: metadataJson as unknown as Prisma.InputJsonValue,
        startedAt: new Date(state.startTime),
        completedAt: new Date(),
      },
    });

    const taskMetadataJson = JSON.stringify({
      iterations: String(state.iteration),
      actions: String(state.actionHistory.length),
      errors: state.errors.length > 0 ? state.errors.join("; ") : undefined,
      screenshots: state.screenshots.length > 0 ? state.screenshots.join(",") : undefined,
    });

    // Create a browser task for the run
    await prisma.browserTask.create({
      data: {
        sessionId: session.id,
        userId: state.userId,
        type: "browser",
        title: state.goal.slice(0, 200),
        description: `Autonomous agent run: ${state.goal}`,
        status: result.success ? "Completed" : "Failed",
        progress: 100,
        metadata: taskMetadataJson as unknown as Prisma.InputJsonValue,
        startedAt: new Date(state.startTime),
        completedAt: new Date(),
      },
    });

    return session.id;
  } catch (dbErr) {
    logger.error("[AgentEngine] Failed to save session to DB:", dbErr);
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN AGENT LOOP
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Run the autonomous agent loop.
 *
 * The loop:
 *   1. OBSERVE — Refresh browser context
 *   2. ANALYZE — Gemini reasons about the page and action history
 *   3. PLAN — Gemini picks one action
 *   4. EXECUTE — Perform the action
 *   5. VERIFY — Check result
 *   6. REPEAT — Until finish, max iterations, or user approval needed
 *
 * @param input - The agent run input (goal, url, profile, files, config)
 * @param onProgress - Optional callback for streaming progress
 * @returns AgentRunResult with full timeline
 */
export async function runAgentEngine(
  input: AgentRunInput,
  onProgress?: ProgressCallback,
): Promise<AgentRunResult> {
  const startTime = performance.now();
  const config: AgentEngineConfig = { ...DEFAULT_CONFIG, ...input.config };

  // Validate
  if (!input.goal?.trim()) {
    return {
      success: false,
      summary: "No goal provided",
      timeline: [],
      actions: [],
      finalUrl: "",
      pageTitle: "",
      screenshots: [],
      needsUserApproval: false,
      errors: ["Goal is required"],
      durationMs: 0,
      iterations: 0,
    };
  }

  // Initialize state
  const state: AgentState = {
    goal: input.goal,
    userId: input.userId || undefined,
    url: input.url || "about:blank",
    userProfile: input.userProfile || {},
    files: input.files || {},
    config,
    engine: new BrowserEngine({
      headless: config.headless,
      viewportWidth: config.viewportWidth,
      viewportHeight: config.viewportHeight,
      defaultTimeout: config.actionTimeoutMs,
      navigationTimeout: config.navigationTimeoutMs,
    }),
    context: {
      url: input.url || "about:blank",
      title: "",
      visibleText: "",
      formCount: 0,
      fieldCount: 0,
      pageHeight: 0,
      scrollPosition: 0,
    },
    actionHistory: [],
    previousActions: [],
    consecutiveSameAction: 0,
    lastActionType: null,
    screenshots: [],
    detectedForm: null,
    formFillResult: null,
    needsUserApproval: false,
    approvalMessage: "",
    errors: [],
    iteration: 0,
    startTime,
    dbSessionId: null,
    onProgress,
  };

  try {
    // ── Launch browser ────────────────────────────────────────────────
    await state.engine.launch();

    // ── Navigate to initial URL if provided ────────────────────────────
    if (input.url) {
      const finalUrl = input.url.startsWith("http://") || input.url.startsWith("https://")
        ? input.url
        : `https://${input.url}`;
      try {
        const nav = await state.engine.navigate({
          url: finalUrl,
          waitUntil: "networkidle",
          timeout: config.navigationTimeoutMs,
        });
        state.url = nav.finalUrl;
        state.context.url = nav.finalUrl;
        state.context.title = nav.title;
      } catch (navErr) {
        state.errors.push(`Initial navigation failed: ${navErr instanceof Error ? navErr.message : String(navErr)}`);
      }
    }

    // Refresh initial context
    await refreshBrowserContext(state);

    // ── Website Intelligence (analyze page type and structure) ────────────
    try {
      const intelligence = await analyzeWebsite(state.context.url);
      state.context.pageType = intelligence.type;
      state.context.pageOrg = intelligence.organization;
      state.context.pageDeadline = intelligence.deadline;
      state.context.pageSalary = intelligence.salary;
    } catch {
      // Non-fatal — agent continues without intelligence
    }

    // ── Agent loop ────────────────────────────────────────────────────
    while (state.iteration < config.maxIterations) {
      state.iteration++;

      // Check if user approval was requested
      if (state.needsUserApproval) {
        break;
      }

      // Decide next action
      const action = await decideNextAction(state);

      // Check for finish action
      if (action.type === "finish") {
        const result = await executeAction(state, action);
        const timelineEntry: AgentTimelineEntry = {
          iteration: state.iteration,
          action,
          result,
          timestamp: new Date().toISOString(),
        };
        state.actionHistory.push(timelineEntry);

        if (onProgress) {
          await onProgress(timelineEntry);
        }

        break;
      }

      // Execute the action
      const result = await executeAction(state, action);

      const timelineEntry: AgentTimelineEntry = {
        iteration: state.iteration,
        action,
        result,
        timestamp: new Date().toISOString(),
      };
      state.actionHistory.push(timelineEntry);

      // Track for loop detection
      if (action.type === state.lastActionType) {
        state.consecutiveSameAction++;
      } else {
        state.consecutiveSameAction = 1;
        state.lastActionType = action.type;
      }

      // Log action summary
      state.previousActions.push(
        `${state.iteration}. ${action.type} ${result.success ? "✅" : "❌"} (${result.durationMs}ms)`,
      );

      // Stream progress
      if (onProgress) {
        await onProgress(timelineEntry);
      }

      // On failure, try recovery once
      if (!result.success && state.iteration < config.maxIterations) {
        // Wait a moment before trying again
        await state.engine.wait(500);

        // Add a recovery action
        const recoveryAction: AgentAction = {
          type: "wait",
          reasoning: `Recovery after failed ${action.type}: ${result.error?.slice(0, 100)}`,
          params: { ms: 2000, reason: "Recovery wait after failure" },
          timestamp: new Date().toISOString(),
        };
        const recoveryResult = await executeAction(state, recoveryAction);
        state.actionHistory.push({
          iteration: state.iteration,
          action: recoveryAction,
          result: recoveryResult,
          timestamp: new Date().toISOString(),
        });
        state.iteration++;
      }

      // Prevent infinite loops if we're stuck
      if (state.consecutiveSameAction >= config.loopDetectionThreshold + 2) {
        state.needsUserApproval = true;
        state.approvalMessage = `I seem to be stuck repeating the same action. Can you help me get back on track?\n\nGoal: ${state.goal}\nCurrent page: ${state.context.url}\nLast action: ${state.lastActionType} (${state.consecutiveSameAction}x)`;
        break;
      }

      // Check for too many errors
      if (state.errors.length > 10) {
        state.needsUserApproval = true;
        state.approvalMessage = `I've encountered too many errors (${state.errors.length}). I need your guidance to continue.\n\nGoal: ${state.goal}\nCurrent page: ${state.context.url}`;
        break;
      }
    }

    // ── Take final screenshot ──────────────────────────────────────────
    let finalScreenshot: string | undefined;
    try {
      const ss = await state.engine.screenshot({ fullPage: true, type: "png" });
      finalScreenshot = ss.filePath;
      state.screenshots.push(ss.filePath);
    } catch { /* non-fatal */ }

    // ── Close browser ─────────────────────────────────────────────────
    await state.engine.close().catch(() => {});

    // ── Build result ───────────────────────────────────────────────────
    const iterations = state.iteration;
    const durationMs = Math.round(performance.now() - startTime);

    const totalActions = state.actionHistory.length;
    const successfulActions = state.actionHistory.filter((e) => e.result.success).length;
    const success = successfulActions > 0 || state.needsUserApproval;

    // Build summary
    let summary = `Completed ${totalActions} actions (${successfulActions} successful) in ${iterations} iterations over ${Math.round(durationMs / 1000)}s. `;
    if (state.needsUserApproval) {
      summary += `User input needed: ${state.approvalMessage?.slice(0, 100)}`;
    } else {
      summary += `Final page: ${state.context.title || state.context.url}`;
    }

    const result: AgentRunResult = {
      success,
      summary,
      timeline: state.actionHistory,
      actions: state.actionHistory.map((e) => e.action),
      finalUrl: state.context.url,
      pageTitle: state.context.title,
      screenshots: state.screenshots,
      needsUserApproval: state.needsUserApproval,
      approvalMessage: state.approvalMessage || undefined,
      detectedForm: state.detectedForm || undefined,
      formFillResult: state.formFillResult || undefined,
      errors: state.errors,
      durationMs,
      iterations,
    };

    // ── Save to database ───────────────────────────────────────────────
    result.sessionId = (await saveSessionToDb(state, result)) || undefined;

    return result;
  } catch (fatalErr) {
    // Fatal error — ensure browser is closed
    await state.engine.close().catch(() => {});

    const msg = fatalErr instanceof Error ? fatalErr.message : String(fatalErr);
    const durationMs = Math.round(performance.now() - startTime);

    return {
      success: false,
      summary: `Fatal error: ${msg.slice(0, 200)}`,
      timeline: state.actionHistory,
      actions: state.actionHistory.map((e) => e.action),
      finalUrl: state.context?.url || input.url || "",
      pageTitle: state.context?.title || "",
      screenshots: state.screenshots,
      needsUserApproval: false,
      errors: [...state.errors, msg],
      durationMs,
      iterations: state.iteration,
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// Re-export types used by the API route
export type { UserProfileData, FormFillerFiles };

export { refreshBrowserContext, resolveFileForCategory };
