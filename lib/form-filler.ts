/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PakHelper Intelligent Auto Form Filler (Phase 6)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Combines:
 *   - BrowserEngine (Playwright) for page interaction
 *   - Field Mapper (fuzzy semantic matching) to map form fields to profile
 *   - Gemini AI for personalized content generation (cover letters, statements)
 *   - Smart retry logic with exponential backoff
 *   - Structured logging via the PakHelper logs system
 *
 * Flow:
 *   1. Accept: Detected Form JSON, User Profile, File paths
 *   2. Map each detected field → standard field via field-mapper
 *   3. Fill known fields from profile
 *   4. Generate AI answers for text fields (cover letter, statement, etc.)
 *   5. Launch browser → navigate → fill → upload → validate → screenshot
 *   6. NEVER press Submit — stop at review stage
 *   7. Return: { success, filledFields, missingFields, uploadedFiles, screenshot }
 *
 * @example
 * ```ts
 * const result = await intelligentAutoFill({
 *   url: "https://example.com/apply",
 *   detectedForm: { forms: [ ... ], standaloneFields: [ ... ] },
 *   userProfile: { name: "Ali", email: "ali@example.com", ... },
 *   files: { resume: "/path/to/resume.pdf", photo: "/path/to/photo.jpg" },
 * });
 * console.log(result.filledFields);   // [{ name, value, method }]
 * console.log(result.missingFields);  // [{ name, label, reason }]
 * ```
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { BrowserEngine } from "./browser";
import type { ScreenshotResult } from "./browser";
import { mapField } from "./field-mapper";
import { createBrowserTask, addBrowserLog, addAILog, completeTask, failTask, updateTaskProgress } from "./logs";

// ═══════════════════════════════════════════════════════════════════════════════
// CSS.escape polyfill (Node.js doesn't have CSS.escape)
// ═══════════════════════════════════════════════════════════════════════════════

const CSS_ESCAPE_RE = /([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~\\])/g;

function cssEscape(value: string): string {
  return value.replace(CSS_ESCAPE_RE, "\\$1");
}

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/** Standard field labels that map directly to user profile keys */
const PROFILE_FIELD_MAP: Record<string, keyof UserProfileData> = {
  full_name: "name",
  phone: "phone",
  email: "email",
  address: "city",
  cnic: "cnic",
};

/** User profile shape expected by the filler */
export interface UserProfileData {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  profession?: string;
  cnic?: string;
  education?: string;
  experience?: string;
  skills?: string;
  [key: string]: string | undefined;
}

/** A single detected form field from form-detector */
export interface DetectedFormField {
  name: string;
  id: string;
  type: string;
  label: string;
  required: boolean;
  placeholder: string;
  value: string;
  options: string[];
  checked: boolean;
  disabled: boolean;
  readonly: boolean;
  selector: string;
  autocomplete: string;
  inForm: boolean;
  formIndex: number;
  // Additional fields for multi-select
  optionValues?: string[];
  multiple?: boolean;
}

/** A detected form from form-detector */
export interface DetectedForm {
  index: number;
  action: string;
  method: string;
  fields: DetectedFormField[];
  hasSubmitButton?: boolean;
  submitButtonText?: string;
  isMultiStep?: boolean;
  stepCount?: number | null;
  hasCaptcha?: boolean;
  captchaType?: string | null;
}

/** Complete detected form result */
export interface DetectedFormResult {
  success: boolean;
  url: string;
  title?: string;
  forms: DetectedForm[];
  standaloneFields: DetectedFormField[];
  totalForms?: number;
  totalFields?: number;
}

/** File paths for uploads */
export interface FormFillerFiles {
  resume?: string;
  photo?: string;
  certificates?: string[];
  transcript?: string;
  coverLetter?: string;
  documents?: string[];
  [key: string]: string | string[] | undefined;
}

/** Configuration for the form filler */
export interface FormFillerConfig {
  /** Maximum retry attempts per action (default: 3) */
  maxRetries?: number;
  /** Base delay in ms between retries (default: 1000) */
  retryBaseDelayMs?: number;
  /** Maximum timeout per single action in ms (default: 15000) */
  actionTimeoutMs?: number;
  /** Maximum navigation timeout in ms (default: 30000) */
  navigationTimeoutMs?: number;
  /** Whether to run browser headless (default: true) */
  headless?: boolean;
  /** Viewport width (default: 1280) */
  viewportWidth?: number;
  /** Viewport height (default: 720) */
  viewportHeight?: number;
  /** Minimum confidence threshold for field-mapper (0-100, default: 35) */
  fieldMatchThreshold?: number;
}

/** A field that was filled */
export interface FilledField {
  name: string;
  label: string;
  value: string;
  selector: string;
  /** How the value was determined */
  method: "profile" | "ai" | "manual";
  /** Mapped standard field (if any) */
  standardField: string | null;
}

/** A field that could not be filled */
export interface MissingField {
  name: string;
  label: string;
  type: string;
  required: boolean;
  /** Why this field is missing */
  reason: "no_profile_match" | "ai_generation_failed" | "fill_failed" | "skipped_hidden";
}

/** A file that was uploaded */
export interface UploadedFile {
  fieldName: string;
  /** The file path that was uploaded */
  filePath: string;
  /** Original file name extracted from the path */
  originalName: string;
  /** Whether the upload succeeded */
  success: boolean;
}

/** Final result of the intelligent form fill */
export interface FormFillResult {
  /** Overall success (true if at least some fields were filled) */
  success: boolean;
  /** Fields that were successfully filled */
  filledFields: FilledField[];
  /** Fields that could not be filled */
  missingFields: MissingField[];
  /** Files that were uploaded */
  uploadedFiles: UploadedFile[];
  /** List of all fields on the form (for review) */
  allFields: { name: string; label: string; value: string; type: string }[];
  /** Path to the review-stage screenshot */
  screenshot: string | null;
  /** Whether all required fields are filled and form is ready to submit */
  readyToSubmit: boolean;
  /** Final URL after navigation */
  finalUrl: string;
  /** Page title */
  pageTitle: string;
  /** Human-readable summary */
  message: string;
  /** Any errors encountered */
  errors: string[];
  /** Duration in ms */
  durationMs: number;
}

/** Input to the intelligent auto-fill function */
export interface FormFillInput {
  /** Target URL */
  url: string;
  /** Detected form JSON (from form-detector) */
  detectedForm: DetectedFormResult;
  /** User profile data */
  userProfile: UserProfileData;
  /** Optional file paths for uploads */
  files?: FormFillerFiles;
  /** Optional configuration overrides */
  config?: FormFillerConfig;
}

/** AI-generated answer for a field */
interface AIGeneratedAnswer {
  fieldName: string;
  value: string;
  confidence: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_CONFIG: FormFillerConfig = {
  maxRetries: 3,
  retryBaseDelayMs: 1000,
  actionTimeoutMs: 15_000,
  navigationTimeoutMs: 30_000,
  headless: true,
  viewportWidth: 1280,
  viewportHeight: 720,
  fieldMatchThreshold: 35,
};

/** Field labels that indicate AI content generation is appropriate */
const AI_GENERATABLE_LABELS = [
  "why should we hire you",
  "personal statement",
  "motivation letter",
  "motivational letter",
  "cover letter",
  "career objective",
  "career objective / personal statement",
  "research interest",
  "research interests",
  "project description",
  "statement of purpose",
  "personal essay",
  "academic statement",
  "letter of motivation",
  "brief introduction",
  "tell us about yourself",
  "describe yourself",
  "introduce yourself",
  "about yourself",
  "why you want to join",
  "why this program",
  "why this position",
  "additional information",
  "additional comments",
  "comments",
  "message",
];

/** File type categories and their field name patterns */
const FILE_CATEGORY_PATTERNS: Record<string, { keywords: string[]; acceptPatterns: string[] }> = {
  resume: {
    keywords: ["resume", "cv", "curriculum", "vitae"],
    acceptPatterns: ["pdf", "doc", "docx"],
  },
  photo: {
    keywords: ["photo", "picture", "image", "photograph", "passport photo", "pic"],
    acceptPatterns: ["image", "jpg", "jpeg", "png"],
  },
  certificate: {
    keywords: ["certificate", "certification", "cert", "credential"],
    acceptPatterns: ["pdf", "jpg", "jpeg", "png"],
  },
  transcript: {
    keywords: ["transcript", "marksheet", "marks sheet", "grade", "result card", "academic record"],
    acceptPatterns: ["pdf", "jpg", "jpeg", "png"],
  },
  coverLetter: {
    keywords: ["cover letter", "cover", "motivation letter"],
    acceptPatterns: ["pdf", "doc", "docx"],
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// RETRY UTILITY
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Retry an async operation with exponential backoff.
 * Retries only on specific error types (timeout, network).
 * Does NOT retry on logic errors (element not found after all retries, etc.).
 */
async function withRetry<T>(
  operation: () => Promise<T>,
  options: {
    maxRetries: number;
    baseDelayMs: number;
    actionName: string;
    taskId: string;
    shouldRetry?: (error: unknown) => boolean;
  },
): Promise<T> {
  const { maxRetries, baseDelayMs, actionName, taskId } = options;
  const shouldRetry = options.shouldRetry ?? ((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    // Retry on timeout, network, or temporary failures
    return (
      msg.includes("timeout") ||
      msg.includes("Timeout") ||
      msg.includes("ETIMEDOUT") ||
      msg.includes("ENETUNREACH") ||
      msg.includes("ECONNRESET") ||
      msg.includes("net::ERR_") ||
      msg.includes("Navigation failed") ||
      msg.includes("intercepted")
    );
  });

  let lastError: unknown;
  let attempts = 0;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    attempts = attempt;
    try {
      const result = await operation();
      if (attempt > 1) {
        addBrowserLog("info", `✅ ${actionName} succeeded on retry ${attempt}/${maxRetries}`, taskId);
      }
      return result;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);

      if (attempt < maxRetries && shouldRetry(err)) {
        const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 500;
        addBrowserLog("warn", `⚠️ ${actionName} failed (attempt ${attempt}/${maxRetries}): ${msg.slice(0, 120)}. Retrying in ${Math.round(delay)}ms...`, taskId);
        await sleep(delay);
      } else {
        addBrowserLog("error", `❌ ${actionName} failed after ${attempt}/${maxRetries} attempts: ${msg.slice(0, 200)}`, taskId, msg);
        throw lastError;
      }
    }
  }

  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ═══════════════════════════════════════════════════════════════════════════════
// FIELD MAPPING HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Map a detected form field to a profile field using the algorithmic field-mapper.
 * Returns the mapped standard field name and the profile value (if available).
 */
function mapFieldToProfile(
  field: DetectedFormField,
  profile: UserProfileData,
  threshold: number,
): { standardField: string | null; value: string | null; method: "profile" | null } {
  // Use the algorithmic field-mapper
  const label = field.label || field.placeholder || field.name;
  const match = mapField(label, field.name, threshold);

  if (!match.matched || !match.standardField) {
    return { standardField: null, value: null, method: null };
  }

  // Check if this standard field maps to a profile key
  const profileKey = PROFILE_FIELD_MAP[match.standardField];
  if (profileKey && profile[profileKey]?.trim()) {
    return { standardField: match.standardField, value: profile[profileKey]!.trim(), method: "profile" };
  }

  // Check if the standard field name itself exists in the profile
  if (profile[match.standardField]?.trim()) {
    return { standardField: match.standardField, value: profile[match.standardField]!.trim(), method: "profile" };
  }

  return { standardField: match.standardField, value: null, method: null };
}

/**
 * Check if a field label indicates AI answer generation would be appropriate.
 */
function isAIGeneratable(label: string): boolean {
  const lower = label.toLowerCase().trim();
  const tokens = lower.split(/[\s\-_/:,]+/).filter(Boolean);

  for (const pattern of AI_GENERATABLE_LABELS) {
    if (lower.includes(pattern)) return true;
  }

  // Check if token overlap with any generatable label is high
  for (const pattern of AI_GENERATABLE_LABELS) {
    const patternTokens = pattern.split(/[\s\-_/:,]+/).filter(Boolean);
    const overlap = patternTokens.filter((t) => tokens.includes(t)).length;
    if (overlap >= Math.min(2, patternTokens.length) && overlap >= tokens.length * 0.5) {
      return true;
    }
  }

  return false;
}

/**
 * Detect which file category matches a given field.
 */
function detectFileCategory(field: DetectedFormField): string | null {
  const combined = `${field.label} ${field.placeholder} ${field.name} ${field.id}`.toLowerCase();
  const selectors = field.selector?.toLowerCase() || "";

  for (const [category, patterns] of Object.entries(FILE_CATEGORY_PATTERNS)) {
    for (const kw of patterns.keywords) {
      if (combined.includes(kw) || selectors.includes(kw)) {
        return category;
      }
    }
  }

  return null;
}

/**
 * Check if a field is safe to fill as hidden.
 * Only fill hidden fields that are clearly identifiable (have name/id) and not security-related.
 */
function isSafeHiddenField(field: DetectedFormField): boolean {
  const lower = `${field.name} ${field.id} ${field.label}`.toLowerCase();
  const unsafe = ["csrf", "token", "nonce", "secret", "captcha", "honeypot", "_token", "authenticity"];
  return !unsafe.some((u) => lower.includes(u));
}

/**
 * Check if a hidden field name indicates it's an AI-targeted form field (safe to skip reporting).
 */
function isTrackingOrAnalyticsField(field: DetectedFormField): boolean {
  const lower = `${field.name} ${field.id}`.toLowerCase();
  const tracking = ["utm_", "gclid", "fbclid", "_ga", "_gid", "_ym_", "yclid"];
  return tracking.some((t) => lower.includes(t));
}

// ═══════════════════════════════════════════════════════════════════════════════
// AI CONTENT GENERATION (Gemini)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generate personalized content using Gemini for fields like cover letters, statements, etc.
 * Falls back gracefully if Gemini is unavailable.
 */
async function generateAIContent(
  fieldLabel: string,
  fieldName: string,
  profile: UserProfileData,
  taskId: string,
  url: string,
): Promise<AIGeneratedAnswer | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    addAILog("warn", `Gemini API key not set — skipping AI generation for "${fieldLabel}"`, taskId);
    return null;
  }

  const prompt = buildAIPrompt(fieldLabel, profile, url);
  if (!prompt) return null;

  addAILog("info", `🤖 Generating AI content for "${fieldLabel}"...`, taskId);

  try {
    const content = await callGeminiAPI(prompt);
    if (!content || content.length < 10) {
      addAILog("warn", `AI generated too-short content for "${fieldLabel}"`, taskId, content ?? undefined);
      return null;
    }

    addAILog("info", `✅ AI content generated for "${fieldLabel}" (${content.length} chars)`, taskId);
    return { fieldName, value: content, confidence: 0.7 };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addAILog("error", `❌ AI generation failed for "${fieldLabel}": ${msg.slice(0, 150)}`, taskId, msg);

    // Fallback: try OpenRouter if Gemini fails
    return generateAIContentFallback(fieldLabel, fieldName, profile, taskId, url);
  }
}

/**
 * Build the AI prompt based on the field label and user profile.
 */
function buildAIPrompt(fieldLabel: string, profile: UserProfileData, url: string): string | null {
  const lower = fieldLabel.toLowerCase().trim();
  const profileSummary = [
    profile.name ? `Name: ${profile.name}` : null,
    profile.email ? `Email: ${profile.email}` : null,
    profile.phone ? `Phone: ${profile.phone}` : null,
    profile.city ? `City: ${profile.city}` : null,
    profile.profession ? `Profession: ${profile.profession}` : null,
    profile.education ? `Education: ${profile.education}` : null,
    profile.experience ? `Experience: ${profile.experience}` : null,
    profile.skills ? `Skills: ${profile.skills}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  let instruction = "";

  if (lower.includes("why should we hire you") || lower.includes("why we hire")) {
    instruction = `Write a professional "Why should we hire you?" paragraph (2-3 sentences) for a job application at ${url}. Use the user's profile context below. Make it specific and compelling. Do NOT use placeholders.`;
  } else if (lower.includes("personal statement") || lower.includes("statement of purpose")) {
    instruction = `Write a personal statement (3-4 sentences) for an application at ${url}. Use the user's profile context. Be authentic and professional. Do NOT use placeholders.`;
  } else if (lower.includes("motivation letter") || lower.includes("motivational") || lower.includes("letter of motivation")) {
    instruction = `Write a motivation letter paragraph (3-4 sentences) explaining why the user wants to join ${url}. Use their profile context. Be enthusiastic and specific. Do NOT use placeholders.`;
  } else if (lower.includes("cover letter")) {
    instruction = `Write a brief cover letter paragraph (3-4 sentences) for a job application at ${url}. Use the user's profile context. Be professional and highlight relevant experience. Do NOT use placeholders.`;
  } else if (lower.includes("career objective")) {
    instruction = `Write a career objective (1-2 sentences) for a professional at ${url}. Use the user's profile context. Be concise and forward-looking. Do NOT use placeholders.`;
  } else if (lower.includes("research interest")) {
    instruction = `Write about research interests (2-3 sentences) for an academic application at ${url}. Use the user's profile context if available. Do NOT use placeholders.`;
  } else if (lower.includes("project description")) {
    instruction = `Write a project description (2-3 sentences) based on the user's profile context for ${url}. Be specific about technologies and outcomes. Do NOT use placeholders.`;
  } else if (lower.includes("tell us about yourself") || lower.includes("about yourself") || lower.includes("introduce yourself") || lower.includes("brief introduction")) {
    instruction = `Write a brief professional introduction (2-3 sentences) for ${url}. Use the user's profile context. Be personable and professional. Do NOT use placeholders.`;
  } else if (lower.includes("why this program") || lower.includes("why this position") || lower.includes("why you want to join")) {
    instruction = `Write a brief response (2-3 sentences) explaining why the user wants this position/program at ${url}. Use their profile context. Be specific and genuine. Do NOT use placeholders.`;
  } else if (lower.includes("additional information") || lower.includes("additional comments") || lower.includes("comments") || lower.includes("message")) {
    instruction = `Write a brief additional information note (1-2 sentences) for ${url}. Use the user's profile context. Keep it professional. Do NOT use placeholders.`;
  } else {
    return null; // Not an AI-generatable field
  }

  return `You are an AI assistant helping a user fill out a form at ${url}.

${instruction}

User Profile:
${profileSummary || "No profile details available."}

Write the response in first-person ("I" / "My"). Keep it concise and professional. Return ONLY the paragraph text, no labels or prefixes.`;
}

/**
 * Call the Gemini API directly using fetch.
 */
async function callGeminiAPI(prompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY!;
  const model = "gemini-2.5-flash";

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 512, temperature: 0.7 },
      }),
      signal: AbortSignal.timeout(15_000),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini API error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as Record<string, unknown>;
  const candidates = data?.candidates as Array<Record<string, unknown>> | undefined;
  const text = candidates?.[0]?.content as Record<string, unknown> | undefined;
  const parts = text?.parts as Array<Record<string, unknown>> | undefined;
  return (parts?.[0]?.text as string) || null;
}

/**
 * Fallback: try OpenRouter for AI content generation if Gemini fails.
 */
async function generateAIContentFallback(
  fieldLabel: string,
  fieldName: string,
  profile: UserProfileData,
  taskId: string,
  url: string,
): Promise<AIGeneratedAnswer | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    addAILog("warn", `OpenRouter API key not set either — skipping AI fallback for "${fieldLabel}"`, taskId);
    return null;
  }

  try {
    const content = await callOpenRouterAPI(fieldLabel, profile, url);
    if (!content || content.length < 10) return null;

    addAILog("info", `✅ OpenRouter fallback generated content for "${fieldLabel}"`, taskId);
    return { fieldName, value: content, confidence: 0.6 };
  } catch (err) {
    addAILog("error", `❌ OpenRouter fallback also failed for "${fieldLabel}"`, taskId, String(err));
    return null;
  }
}

/**
 * Call OpenRouter API for AI content generation.
 */
async function callOpenRouterAPI(
  fieldLabel: string,
  profile: UserProfileData,
  url: string,
): Promise<string | null> {
  const prompt = buildAIPrompt(fieldLabel, profile, url);
  if (!prompt) return null;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "HTTP-Referer": "https://pakhelper.vercel.app",
      "X-Title": "PakHelper AI",
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 512,
      temperature: 0.7,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenRouter error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content || null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BROWSER FIELD INTERACTION HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Fill a single text-like field (input[type=text/email/tel/number/date/url], textarea).
 */
async function fillTextField(
  engine: BrowserEngine,
  selector: string,
  value: string,
  taskId: string,
  timeout: number,
): Promise<boolean> {
  try {
    await withRetry(
    async () => {
      await engine.waitForSelector(selector, { state: "visible", timeout });
      await engine.wait(200); // Small wait for animations

      // Determine if it's a textarea or input
      const tagName = await engine.evaluateWithArgs(
        (sel: string) => document.querySelector(sel)?.tagName ?? "",
        selector,
      );

      if (tagName === "TEXTAREA") {
        await engine.type({ selector, text: value, clearFirst: true, delay: 6 });
      } else {
        await engine.type({ selector, text: value, clearFirst: true, delay: 6 });
        // Trigger change event for reactivity
        await engine.evaluateWithArgs(
          (args: { sel: string; val: string }) => {
            const el = document.querySelector(args.sel) as HTMLInputElement;
            if (el) {
              el.dispatchEvent(new Event("input", { bubbles: true }));
              el.dispatchEvent(new Event("change", { bubbles: true }));
            }
          },
          { sel: selector, val: value },
        );
      }
      return true;
    },
    { maxRetries: 3, baseDelayMs: 1000, actionName: `fill text field "${selector}"`, taskId },
    );
    return true;
  } catch { return false; }
}

/**
 * Fill a <select> dropdown.
 * Tries exact value match first, then partial text match.
 */
async function fillSelectField(
  engine: BrowserEngine,
  selector: string,
  value: string,
  taskId: string,
  timeout: number,
): Promise<boolean> {
  try {
    await withRetry(
    async () => {
      await engine.waitForSelector(selector, { state: "visible", timeout });

      await engine.evaluateWithArgs(
        (args: { sel: string; val: string }) => {
          const el = document.querySelector(args.sel) as HTMLSelectElement;
          if (!el) return;

          // Try exact value match
          const exactMatch = [...el.options].find((o) => o.value === args.val);
          if (exactMatch) {
            el.value = args.val;
            el.dispatchEvent(new Event("change", { bubbles: true }));
            return;
          }

          // Try text match (case-insensitive, includes)
          const textMatch = [...el.options].find(
            (o) => o.text.toLowerCase().includes(args.val.toLowerCase()),
          );
          if (textMatch) {
            el.value = textMatch.value;
            el.dispatchEvent(new Event("change", { bubbles: true }));
            return;
          }

          // Try fuzzy text match (close enough)
          const fuzzyMatch = [...el.options].find((o) => {
            const a = o.text.toLowerCase().trim();
            const b = args.val.toLowerCase().trim();
            return a.includes(b) || b.includes(a);
          });
          if (fuzzyMatch) {
            el.value = fuzzyMatch.value;
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
        },
        { sel: selector, val: value },
      );

      return true;
    },
    { maxRetries: 3, baseDelayMs: 1000, actionName: `fill select "${selector}"`, taskId },
    );
    return true;
  } catch { return false; }
}

/**
 * Fill a multi-select field.
 * Value should be comma-separated, or array-like string.
 */
async function fillMultiSelectField(
  engine: BrowserEngine,
  selector: string,
  value: string,
  taskId: string,
  timeout: number,
): Promise<boolean> {
  try {
    await withRetry(
    async () => {
      await engine.waitForSelector(selector, { state: "visible", timeout });

      const values = value
        .split(/[,;]/)
        .map((v) => v.trim())
        .filter(Boolean);

      await engine.evaluateWithArgs(
        (args: { sel: string; vals: string[] }) => {
          const el = document.querySelector(args.sel) as HTMLSelectElement;
          if (!el || !el.multiple) return;

          for (const option of el.options) {
            const shouldSelect = args.vals.some(
              (v) =>
                option.value === v ||
                option.text.toLowerCase().includes(v.toLowerCase()),
            );
            option.selected = shouldSelect;
          }

          el.dispatchEvent(new Event("change", { bubbles: true }));
        },
        { sel: selector, vals: values },
      );

      return true;
    },
    { maxRetries: 2, baseDelayMs: 1000, actionName: `fill multi-select "${selector}"`, taskId },
    );
    return true;
  } catch { return false; }
}

/**
 * Click a radio button matching the given value.
 * Tries all radio inputs with the same name.
 */
async function fillRadioField(
  engine: BrowserEngine,
  selector: string,
  value: string,
  taskId: string,
  timeout: number,
): Promise<boolean> {
  try {
    await withRetry(
    async () => {
      await engine.waitForSelector(selector, { state: "visible", timeout });

      // Try the exact selector first
      try {
        await engine.click({ selector });
        return true;
      } catch {
        // Continue to evaluate approach
      }

      // Find radio with matching value/text
      const clicked = await engine.evaluateWithArgs(
        (args: { val: string }) => {
          const radios = document.querySelectorAll<HTMLInputElement>(
            'input[type="radio"]',
          );
          const lowerVal = args.val.toLowerCase().trim();

          for (const radio of radios) {
            const radioValue = (radio.value || "").toLowerCase().trim();
            const radioLabel =
              document
                .querySelector(`label[for="${radio.id}"]`)
                ?.textContent?.toLowerCase()
                .trim() || "";

            if (
              radioValue === lowerVal ||
              radioValue.includes(lowerVal) ||
              lowerVal.includes(radioValue) ||
              radioLabel.includes(lowerVal) ||
              lowerVal.includes(radioLabel)
            ) {
              radio.checked = true;
              radio.dispatchEvent(new Event("change", { bubbles: true }));
              return true;
            }
          }
          return false;
        },
        { val: value },
      );

      return clicked;
    },
    { maxRetries: 2, baseDelayMs: 800, actionName: `fill radio "${selector}"`, taskId },
    );
    return true;
  } catch { return false; }
}

/**
 * Toggle a checkbox (check if unchecked).
 */
async function fillCheckboxField(
  engine: BrowserEngine,
  selector: string,
  shouldCheck: boolean,
  taskId: string,
  timeout: number,
): Promise<boolean> {
  try {
    await withRetry(
    async () => {
      await engine.waitForSelector(selector, { state: "visible", timeout });

      const isChecked = await engine.evaluateWithArgs(
        (sel: string) => {
          const el = document.querySelector(sel) as HTMLInputElement;
          return el?.checked ?? false;
        },
        selector,
      );

      if (shouldCheck && !isChecked) {
        await engine.click({ selector });
      } else if (!shouldCheck && isChecked) {
        await engine.click({ selector });
      }

      return true;
    },
    { maxRetries: 2, baseDelayMs: 800, actionName: `fill checkbox "${selector}"`, taskId },
    );
    return true;
  } catch { return false; }
}

/**
 * Upload a file to a file input field.
 */
async function uploadFileField(
  engine: BrowserEngine,
  selector: string,
  filePath: string,
  taskId: string,
  timeout: number,
): Promise<boolean> {
  try {
    await withRetry(
    async () => {
      await engine.waitForSelector(selector, { state: "visible", timeout });
      await engine.wait(300);
      await engine.upload({ selector, files: filePath });
      return true;
    },
    { maxRetries: 3, baseDelayMs: 1500, actionName: `upload file to "${selector}"`, taskId },
    );
    return true;
  } catch { return false; }
}

// ═══════════════════════════════════════════════════════════════════════════════
// FIND BEST SELECTOR STRATEGY
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Build a prioritized list of selectors from a detected field.
 */
function getFieldSelectors(field: DetectedFormField): string[] {
  const selectors: string[] = [];

  if (field.selector) selectors.push(field.selector);
  if (field.id) selectors.push(`#${cssEscape(field.id)}`);
  if (field.name) {
    selectors.push(`[name="${field.name.replace(/"/g, '\\"')}"]`);
    selectors.push(`[name*="${field.name}" i]`);
  }
  if (field.label) {
    selectors.push(`[aria-label="${field.label.replace(/"/g, '\\"')}"]`);
    selectors.push(`[placeholder*="${field.label.slice(0, 30).replace(/"/g, '\\"')}" i]`);
  }
  if (field.autocomplete) {
    selectors.push(`[autocomplete="${field.autocomplete}"]`);
  }

  // Add generic type-based selectors as last resort
  if (field.type === "email") selectors.push('input[type="email"]');
  else if (field.type === "tel") selectors.push('input[type="tel"]');
  else if (field.type === "number") selectors.push('input[type="number"]');
  else if (field.type === "date") selectors.push('input[type="date"]');
  else if (field.type === "textarea") selectors.push("textarea");
  else if (field.type === "select") {
    selectors.push("select");
    if (field.multiple) selectors.push('select[multiple]');
  }
  else if (field.type === "file") selectors.push('input[type="file"]');
  else if (field.type === "radio") selectors.push(`input[name="${cssEscape(field.name)}"]`);
  else if (field.type === "checkbox") selectors.push(`input[name="${cssEscape(field.name)}"]`);

  // Deduplicate while preserving order
  return [...new Set(selectors)];
}

/**
 * Try each selector in order until one works.
 */
async function trySelectors(
  engine: BrowserEngine,
  selectors: string[],
  timeout: number,
): Promise<string | null> {
  for (const sel of selectors) {
    try {
      await engine.waitForSelector(sel, { state: "visible", timeout: Math.min(timeout, 3000) });
      return sel;
    } catch {
      continue;
    }
  }
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN INTELLIGENT AUTO-FILL FUNCTION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Intelligently auto-fill a detected form using the user profile.
 *
 * Flow:
 *   1. Map form fields → profile fields via field-mapper
 *   2. Generate AI content where applicable
 *   3. Launch browser → navigate → fill → upload files → validate → screenshot
 *   4. NEVER press Submit — stop at review stage
 *   5. Return result with filled/missing fields, uploaded files, screenshot
 *
 * @param input - The form fill input (url, detectedForm, userProfile, files, config)
 * @returns FormFillResult with detailed status
 */
export async function intelligentAutoFill(
  input: FormFillInput,
): Promise<FormFillResult> {
  const startTime = performance.now();
  const {
    url,
    detectedForm,
    userProfile,
    files = {},
    config: userConfig,
  } = input;

  const config: FormFillerConfig = { ...DEFAULT_CONFIG, ...userConfig };
  const errors: string[] = [];
  const filledFields: FilledField[] = [];
  const missingFields: MissingField[] = [];
  const uploadedFiles: UploadedFile[] = [];
  const allFields: { name: string; label: string; value: string; type: string }[] = [];

  // Create a tracking task
  const taskId = createBrowserTask(
    "Auto Filling Form",
    `Intelligently filling form at ${url} with ${userProfile.name || "user"} data`,
  );

  try {
    // ── Step 1: Extract all fields from detected form ──────────────────
    const allFormFields: DetectedFormField[] = [
      ...detectedForm.forms.flatMap((f) => f.fields),
      ...(detectedForm.standaloneFields || []),
    ].filter((f) => !f.disabled && !f.readonly);

    // Filter hidden fields (only fill safe ones; report skipped ones)
    const visibleFields = allFormFields.filter((f) => {
      if (f.type !== "hidden") return true;
      if (isTrackingOrAnalyticsField(f)) return false; // Skip tracking pixels silently
      if (isSafeHiddenField(f)) return true;
      // Report unsafe hidden fields as missing
      missingFields.push({
        name: f.name,
        label: f.label || f.placeholder || f.name,
        type: "hidden",
        required: f.required,
        reason: "skipped_hidden",
      });
      return false;
    });

    addBrowserLog("info", `📋 Processing ${visibleFields.length} fields from detected form`, taskId);

    // ── Step 2: Map fields and prepare values ─────────────────────────
    const fieldPlan: Array<{
      field: DetectedFormField;
      value: string;
      method: "profile" | "ai" | "manual";
      standardField: string | null;
    }> = [];

    for (const field of visibleFields) {
      const mapped = mapFieldToProfile(field, userProfile, config.fieldMatchThreshold!);
      const label = field.label || field.placeholder || field.name;

      if (mapped.value) {
        // Found in profile
        fieldPlan.push({
          field,
          value: mapped.value,
          method: "profile",
          standardField: mapped.standardField,
        });
        addBrowserLog("info", `✅ Mapped "${label}" → profile.${mapped.method === "profile" ? PROFILE_FIELD_MAP[mapped.standardField!] || mapped.standardField : "custom"} = "${mapped.value.slice(0, 50)}"`, taskId);
      } else if (isAIGeneratable(label)) {
        // Will generate via AI later
        fieldPlan.push({
          field,
          value: "",
          method: "ai",
          standardField: mapped.standardField,
        });
        addBrowserLog("info", `🤖 Queued "${label}" for AI generation`, taskId);
      } else {
        // No match — mark as missing
        missingFields.push({
          name: field.name,
          label,
          type: field.type,
          required: field.required,
          reason: "no_profile_match",
        });
        fieldPlan.push({
          field,
          value: "",
          method: "manual",
          standardField: mapped.standardField,
        });
      }

      allFields.push({
        name: field.name,
        label,
        value: mapped.value || "",
        type: field.type,
      });
    }

    // ── Step 3: Generate AI content ────────────────────────────────
    updateTaskProgress(taskId, 15);

    for (const plan of fieldPlan) {
      if (plan.method !== "ai") continue;
      const label = plan.field.label || plan.field.placeholder || plan.field.name;
      const aiResult = await generateAIContent(
        label,
        plan.field.name,
        userProfile,
        taskId,
        url,
      );
      if (aiResult) {
        plan.value = aiResult.value;
        // Update allFields
        const af = allFields.find((f) => f.name === plan.field.name);
        if (af) af.value = aiResult.value;
        addBrowserLog("info", `✅ AI generated content for "${label}" (${aiResult.value.length} chars)`, taskId);
      } else {
        missingFields.push({
          name: plan.field.name,
          label,
          type: plan.field.type,
          required: plan.field.required,
          reason: "ai_generation_failed",
        });
      }
    }

    // ── Step 4: Filter to only fillable fields (non-file, with values) ──
    const textFieldsToFill = fieldPlan.filter(
      (p) =>
        p.field.type !== "file" &&
        p.field.type !== "hidden" &&
        p.value.trim().length > 0,
    );

    const fileFieldsToFill = visibleFields.filter((f) => f.type === "file");

    // ── Step 5: Launch browser and fill ────────────────────────────
    updateTaskProgress(taskId, 25);
    addBrowserLog("info", `🚀 Launching browser for ${url}`, taskId);

    const engine = new BrowserEngine({
      headless: config.headless,
      viewportWidth: config.viewportWidth,
      viewportHeight: config.viewportHeight,
      defaultTimeout: config.actionTimeoutMs,
      navigationTimeout: config.navigationTimeoutMs,
    });

    let finalUrl = url;
    let pageTitle = "";
    let screenshotPath: string | null = null;

    try {
      // Launch and navigate
      await engine.launch();

      updateTaskProgress(taskId, 35);
      addBrowserLog("info", `🌐 Navigating to ${url}`, taskId);

      let navResult;
      try {
        navResult = await engine.navigate({
          url,
          waitUntil: "networkidle",
          timeout: config.navigationTimeoutMs,
        });
        finalUrl = navResult.finalUrl;
        pageTitle = navResult.title;
        addBrowserLog("info", `✅ Navigated to ${finalUrl} (title: "${pageTitle}")`, taskId);
      } catch (navErr) {
        const msg = navErr instanceof Error ? navErr.message : String(navErr);
        errors.push(`Navigation failed: ${msg}`);
        addBrowserLog("error", `❌ Navigation failed: ${msg}`, taskId);
        await engine.close().catch(() => {});
        failTask(taskId, msg);
        const durationMs = Math.round(performance.now() - startTime);
        return {
          success: false,
          filledFields: [],
          missingFields,
          uploadedFiles: [],
          allFields,
          screenshot: null,
          readyToSubmit: false,
          finalUrl: url,
          pageTitle: "",
          message: `Navigation failed: ${msg.slice(0, 100)}`,
          errors,
          durationMs,
        };
      }

      // Wait for page to settle
      await engine.wait(1500);

      // ── Cloudflare challenge check ──────────────────────────────
      addBrowserLog("info", `🔍 Checking for Cloudflare challenges...`, taskId);

      if (/just a moment/i.test(pageTitle) || /please wait/i.test(pageTitle) || /checking your browser/i.test(pageTitle)) {
        addBrowserLog("warn", `⚠️ Cloudflare challenge detected (title: "${pageTitle}"). Waiting for resolution...`, taskId);

        // Wait and retry up to 5 times
        let cloudflareResolved = false;
        for (let attempt = 1; attempt <= 5; attempt++) {
          const delay = 3000 * Math.pow(1.5, attempt - 1);
          await sleep(delay);

          try {
            pageTitle = await engine.getPageTitle();
          } catch { /* ignore */ }

          if (!/just a moment/i.test(pageTitle) && !/please wait/i.test(pageTitle) && !/checking your browser/i.test(pageTitle)) {
            cloudflareResolved = true;
            try { finalUrl = engine.getCurrentUrl(); } catch {}
            addBrowserLog("info", `✅ Cloudflare challenge resolved! Title: "${pageTitle}"`, taskId);
            break;
          }
        }

        if (!cloudflareResolved) {
          addBrowserLog("error", `❌ Cloudflare challenge did not resolve after retries`, taskId);
          await engine.close().catch(() => {});
          failTask(taskId, "Cloudflare challenge could not be bypassed");
          const durationMs = Math.round(performance.now() - startTime);
          return {
            success: false,
            filledFields: [],
            missingFields,
            uploadedFiles: [],
            allFields,
            screenshot: null,
            readyToSubmit: false,
            finalUrl,
            pageTitle: "Just a moment...",
            message: "Cloudflare security challenge could not be bypassed automatically. This website requires browser verification before showing the application form.",
            errors: ["Cloudflare challenge could not be bypassed"],
            durationMs,
          };
        }
      }

      // Also check page text for Cloudflare (in case title missed it)
      let pageTextForCloudflare = "";
      try {
        const extractResult = await engine.extract();
        pageTextForCloudflare = extractResult.content;
      } catch { /* ignore */ }

      if (/just a moment/i.test(pageTextForCloudflare) || /checking your browser/i.test(pageTextForCloudflare) || /cf-browser-verification/i.test(pageTextForCloudflare)) {
        addBrowserLog("warn", `⚠️ Cloudflare challenge detected in page text. Waiting for resolution...`, taskId);

        let cloudflareResolved = false;
        for (let attempt = 1; attempt <= 5; attempt++) {
          const delay = 3000 * Math.pow(1.5, attempt - 1);
          await sleep(delay);

          try {
            pageTitle = await engine.getPageTitle();
            const extract = await engine.extract({ selector: "body" });
            pageTextForCloudflare = extract.content;
          } catch { /* ignore */ }

          if (!/just a moment/i.test(pageTextForCloudflare) && !/checking your browser/i.test(pageTextForCloudflare)) {
            cloudflareResolved = true;
            try { finalUrl = engine.getCurrentUrl(); } catch {}
            addBrowserLog("info", `✅ Cloudflare challenge resolved! Title: "${pageTitle}"`, taskId);
            break;
          }
        }

        if (!cloudflareResolved) {
          addBrowserLog("error", `❌ Cloudflare challenge did not resolve after retries`, taskId);
          await engine.close().catch(() => {});
          failTask(taskId, "Cloudflare challenge could not be bypassed");
          const durationMs = Math.round(performance.now() - startTime);
          return {
            success: false,
            filledFields: [],
            missingFields,
            uploadedFiles: [],
            allFields,
            screenshot: null,
            readyToSubmit: false,
            finalUrl,
            pageTitle: "Just a moment...",
            message: "Cloudflare security challenge could not be bypassed automatically.",
            errors: ["Cloudflare challenge could not be bypassed"],
            durationMs,
          };
        }
      }

      // ── Step 6: Fill text fields ────────────────────────────────
      updateTaskProgress(taskId, 45);
      addBrowserLog("info", `✍️ Filling ${textFieldsToFill.length} fields...`, taskId);

      let fieldsFilledCount = 0;

      for (const plan of textFieldsToFill) {
        const { field, value, method, standardField } = plan;
        const selectors = getFieldSelectors(field);
        const workingSelector = await trySelectors(engine, selectors, config.actionTimeoutMs!);

        if (!workingSelector) {
          errors.push(`Field "${field.name}" (${field.label || field.name}): no matching element found`);
          missingFields.push({
            name: field.name,
            label: field.label || field.placeholder || field.name,
            type: field.type,
            required: field.required,
            reason: "fill_failed",
          });
          continue;
        }

        try {
          let filled = false;

          switch (field.type) {
            case "select":
              if (field.multiple) {
                filled = await fillMultiSelectField(engine, workingSelector, value, taskId, config.actionTimeoutMs!);
              } else {
                filled = await fillSelectField(engine, workingSelector, value, taskId, config.actionTimeoutMs!);
              }
              break;

            case "radio":
              filled = await fillRadioField(engine, workingSelector, value, taskId, config.actionTimeoutMs!);
              break;

            case "checkbox":
              filled = await fillCheckboxField(engine, workingSelector, value.toLowerCase() === "true" || value.toLowerCase() === "yes", taskId, config.actionTimeoutMs!);
              break;

            case "textarea":
            case "text":
            case "email":
            case "tel":
            case "number":
            case "date":
            case "url":
            case "password":
            default:
              filled = await fillTextField(engine, workingSelector, value, taskId, config.actionTimeoutMs!);
              break;
          }

          if (filled) {
            fieldsFilledCount++;
            filledFields.push({
              name: field.name,
              label: field.label || field.placeholder || field.name,
              value,
              selector: workingSelector,
              method,
              standardField,
            });
            addBrowserLog("info", `✅ Filled "${field.label || field.name}" (${field.type}) via ${method}`, taskId);
          } else {
            missingFields.push({
              name: field.name,
              label: field.label || field.placeholder || field.name,
              type: field.type,
              required: field.required,
              reason: "fill_failed",
            });
            addBrowserLog("warn", `⚠️ Could not fill "${field.label || field.name}" (${field.type})`, taskId);
          }
        } catch (fillErr) {
          const msg = fillErr instanceof Error ? fillErr.message : String(fillErr);
          errors.push(`Field "${field.name}": ${msg.slice(0, 120)}`);
          missingFields.push({
            name: field.name,
            label: field.label || field.placeholder || field.name,
            type: field.type,
            required: field.required,
            reason: "fill_failed",
          });
          addBrowserLog("error", `❌ Failed to fill "${field.label || field.name}": ${msg.slice(0, 100)}`, taskId);
        }
      }

      // ── Step 7: Upload files ────────────────────────────────────
      updateTaskProgress(taskId, 65);
      addBrowserLog("info", `📎 Uploading ${fileFieldsToFill.length} file fields...`, taskId);

      for (const fileField of fileFieldsToFill) {
        const category = detectFileCategory(fileField);
        let filePath: string | undefined;

        // Determine which file to upload based on category
        if (category === "resume" && files.resume) filePath = files.resume;
        else if (category === "photo" && files.photo) filePath = files.photo;
        else if (category === "transcript" && files.transcript) filePath = files.transcript;
        else if (category === "coverLetter" && files.coverLetter) filePath = files.coverLetter;
        else if (category === "certificate" && files.certificates?.length) filePath = files.certificates[0];
        else if (!category && files.documents?.length) filePath = files.documents[0];
        else if (files.resume) filePath = files.resume; // Generic fallback to resume
        else if (files.documents?.length) filePath = files.documents[0]; // Generic fallback to docs

        if (!filePath) {
          addBrowserLog("warn", `⚠️ No file available for "${fileField.label || fileField.name}" (category: ${category || "unknown"})`, taskId);
          continue;
        }

        const selectors = getFieldSelectors(fileField);
        const workingSelector = await trySelectors(engine, selectors, config.actionTimeoutMs!);

        if (!workingSelector) {
          errors.push(`File upload "${fileField.name}": no matching file input found`);
          uploadedFiles.push({
            fieldName: fileField.name,
            filePath,
            originalName: filePath.split(/[/\\]/).pop() || filePath,
            success: false,
          });
          continue;
        }

        try {
          await uploadFileField(engine, workingSelector, filePath, taskId, config.actionTimeoutMs!);
          uploadedFiles.push({
            fieldName: fileField.name,
            filePath,
            originalName: filePath.split(/[/\\]/).pop() || filePath,
            success: true,
          });
          addBrowserLog("info", `✅ Uploaded "${fileField.label || fileField.name}" → ${filePath} (${category || "document"})`, taskId);
        } catch (uploadErr) {
          const msg = uploadErr instanceof Error ? uploadErr.message : String(uploadErr);
          errors.push(`File upload "${fileField.name}": ${msg.slice(0, 120)}`);
          uploadedFiles.push({
            fieldName: fileField.name,
            filePath,
            originalName: filePath.split(/[/\\]/).pop() || filePath,
            success: false,
          });
          addBrowserLog("error", `❌ Upload failed for "${fileField.label || fileField.name}": ${msg.slice(0, 100)}`, taskId);
        }
      }

      // Upload additional files that weren't matched to any field
      const matchedCategories = new Set(fileFieldsToFill.map((f) => detectFileCategory(f)).filter(Boolean));
      if (files.certificates && files.certificates.length > 0 && !matchedCategories.has("certificate")) {
        addBrowserLog("info", `📎 ${files.certificates.length} certificate(s) provided (no matching field on form)`, taskId);
      }
      if (files.coverLetter && !matchedCategories.has("coverLetter")) {
        addBrowserLog("info", `📎 Cover letter provided (no matching field on form)`, taskId);
      }

      // ── Step 8: Wait and validate ───────────────────────────────
      updateTaskProgress(taskId, 80);
      await engine.wait(1000);

      // Final validation: check that filled fields actually have values
      addBrowserLog("info", `🔍 Validating ${filledFields.length} filled fields...`, taskId);

      let validationPassed = 0;
      for (const f of filledFields) {
        try {
          const selectorsToCheck = getFieldSelectors(
            visibleFields.find((vf) => vf.name === f.name) || { name: f.name, id: "", label: f.label, placeholder: "", type: "text", selector: f.selector, options: [], checked: false, disabled: false, readonly: false, autocomplete: "", required: false, value: "", inForm: false, formIndex: 0 },
          );
          const sel = await trySelectors(engine, selectorsToCheck, 3000);
          if (sel) {
            const currentValue = await engine.evaluateWithArgs(
              (s: string) => {
                const el = document.querySelector(s) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
                if (!el) return "";
                if (el.tagName === "SELECT") return el.value;
                return el.value || "";
              },
              sel,
            );
            if (currentValue?.trim()) {
              validationPassed++;
            } else {
              addBrowserLog("warn", `⚠️ Field "${f.name}" appears empty after fill (current value: "${currentValue}")`, taskId);
            }
          }
        } catch {
          // Skip validation errors
        }
      }

      // ── Step 9: Take screenshot ─────────────────────────────────
      updateTaskProgress(taskId, 90);
      addBrowserLog("info", `📸 Taking review-stage screenshot...`, taskId);

      try {
        // Wait for animations
        await engine.wait(800);

        // Scroll to top to show the full form
        try { await engine.scroll({ toTop: true, behavior: "instant" }); } catch {}
        await engine.wait(300);

        const ssResult: ScreenshotResult = await engine.screenshot({
          fullPage: true,
          type: "png",
        });
        screenshotPath = ssResult.filePath;
        addBrowserLog("info", `✅ Screenshot saved: ${screenshotPath}`, taskId);
      } catch (ssErr) {
        const msg = ssErr instanceof Error ? ssErr.message : String(ssErr);
        errors.push(`Screenshot: ${msg}`);
        addBrowserLog("error", `❌ Screenshot failed: ${msg}`, taskId);
      }

      // ── Step 10: Close browser (NO SUBMIT) ──────────────────────
      await engine.close().catch(() => {});
      addBrowserLog("info", `🛑 Browser closed — stopped before submit ✅`, taskId);

      // ── Step 11: Build final result ─────────────────────────────
      const readyToSubmit = missingFields.filter((m) => m.required).length === 0;
      const overallSuccess = filledFields.length > 0;
      const durationMs = Math.round(performance.now() - startTime);

      if (overallSuccess) {
        completeTask(taskId, {
          fieldsFilled: String(filledFields.length),
          fieldsMissing: String(missingFields.length),
          filesUploaded: String(uploadedFiles.filter((u) => u.success).length),
          site: new URL(finalUrl).hostname,
        });
      } else {
        failTask(taskId, "No fields could be filled");
      }

      return {
        success: overallSuccess,
        filledFields,
        missingFields,
        uploadedFiles,
        allFields,
        screenshot: screenshotPath,
        readyToSubmit,
        finalUrl,
        pageTitle,
        message: buildSummary(filledFields, missingFields, uploadedFiles, screenshotPath),
        errors,
        durationMs,
      };
    } catch (fatalErr) {
      // Fatal error — ensure browser is closed
      await engine.close().catch(() => {});
      const msg = fatalErr instanceof Error ? fatalErr.message : String(fatalErr);
      errors.push(`Fatal: ${msg}`);
      addBrowserLog("error", `❌ Fatal error: ${msg}`, taskId);
      failTask(taskId, msg);

      const durationMs = Math.round(performance.now() - startTime);

      return {
        success: false,
        filledFields,
        missingFields,
        uploadedFiles,
        allFields,
        screenshot: screenshotPath,
        readyToSubmit: false,
        finalUrl,
        pageTitle,
        message: `Fatal error: ${msg.slice(0, 100)}`,
        errors,
        durationMs,
      };
    }
  } catch (outerErr) {
    // Catch any unexpected errors at the outermost level
    const msg = outerErr instanceof Error ? outerErr.message : String(outerErr);
    errors.push(`Unexpected: ${msg}`);
    failTask(taskId, msg);

    const durationMs = Math.round(performance.now() - startTime);

    return {
      success: false,
      filledFields,
      missingFields,
      uploadedFiles,
      allFields,
      screenshot: null,
      readyToSubmit: false,
      finalUrl: url,
      pageTitle: "",
      message: `Unexpected error: ${msg.slice(0, 100)}`,
      errors,
      durationMs,
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Build a human-readable summary of the form fill result.
 */
function buildSummary(
  filledFields: FilledField[],
  missingFields: MissingField[],
  uploadedFiles: UploadedFile[],
  screenshotPath: string | null,
): string {
  const parts: string[] = [];

  if (filledFields.length > 0) {
    const fromProfile = filledFields.filter((f) => f.method === "profile").length;
    const fromAI = filledFields.filter((f) => f.method === "ai").length;
    parts.push(`${filledFields.length} field(s) filled ✅`);
    if (fromProfile > 0) parts.push(`${fromProfile} from profile`);
    if (fromAI > 0) parts.push(`${fromAI} AI-generated`);
  }

  if (missingFields.length > 0) {
    const requiredMissing = missingFields.filter((m) => m.required).length;
    parts.push(`${missingFields.length} field(s) missing (${requiredMissing} required)`);
  }

  const successfulUploads = uploadedFiles.filter((u) => u.success).length;
  if (successfulUploads > 0) {
    parts.push(`${successfulUploads} file(s) uploaded ✅`);
  }

  if (screenshotPath) parts.push("Screenshot saved 📸");

  parts.push("Stopped before Submit ⏸️");

  return parts.join(" · ");
}

// ─── Export additional utilities ──────────────────────────────────────────────

export { cssEscape as escapeSelector };

