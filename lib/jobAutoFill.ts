/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Job Auto-Fill — Playwright-based browser automation for job applications.
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Uses the existing BrowserEngine (Playwright), FormDetector, FieldMapper,
 * and FormFiller to fully automate job applications:
 *
 * Flow:
 *   1. Launch Playwright browser via BrowserEngine
 *   2. Navigate to the Apply URL
 *   3. Detect all forms using the Playwright DOM inspector
 *   4. Identify the application form (or use the first form)
 *   5. Map detected fields → user profile via field-mapper (fuzzy matching)
 *   6. Generate AI answers for essay fields via Gemini
 *   7. Fill every supported field type (text, email, tel, select, radio, checkbox, textarea)
 *   8. Upload matching documents (resume, photo, certificates)
 *   9. Continue through multi-step forms (click Next/Continue)
 *   10. Take a full-page screenshot of the completed form
 *   11. STOP — never click the final Submit button
 *   12. Return structured result for review + approval
 *
 * IMPORTANT: Never asks user to manually open the original website unless
 * browser automation genuinely cannot continue (CAPTCHA, MFA, login wall).
 *
 * @example
 * ```ts
 * const result = await autoFillJobForm({
 *   jobUrl: "https://example.com/apply",
 *   fields: [{ key: "fullName", value: "Ali Khan" }],
 *   profile: { name: "Ali Khan", email: "ali@example.com" },
 *   files: { resume: "/path/to/resume.pdf" },
 * });
 * ```
 * ═══════════════════════════════════════════════════════════════════════════════
 */import { BrowserEngine } from "./browser";
import type { ScreenshotResult } from "./browser";
import type { PlaywrightDetectedField, PlaywrightDetectedForm } from "./form-detector";
import { mapField } from "./field-mapper";
import { createBrowserTask, addBrowserLog, completeTask, failTask } from "./logs";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/** A single field to fill (from the form editor) */
export interface AutoFillField {
  key: string;
  value: string;
  /** Original field name/selector (optional — the new flow detects fields automatically) */
  selector?: string;
}

/** User profile data */
export interface AutoFillProfile {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  profession?: string;
  education?: string;
  experience?: string;
  skills?: string;
  [key: string]: string | undefined;
}

/** File paths for uploads */
export interface AutoFillFiles {
  resume?: string;
  photo?: string;
  certificates?: string[];
  transcript?: string;
  coverLetter?: string;
  documents?: string[];
  [key: string]: string | string[] | undefined;
}

/** A field that was successfully filled */
export interface FilledFieldInfo {
  name: string;
  label: string;
  value: string;
  method: "profile" | "ai" | "manual";
}

/** A field that could not be filled */
export interface MissingFieldInfo {
  name: string;
  label: string;
  type: string;
  reason: string;
}

/** A file upload result */
export interface UploadedFileInfo {
  fieldName: string;
  originalName: string;
  success: boolean;
}

/** Final result of the auto-fill operation */
export interface AutoFillResult {
  success: boolean;
  filledUrl?: string;
  message: string;
  /** Whether login is required (cannot proceed) */
  loginRequired?: boolean;
  /** Whether CAPTCHA was detected (cannot proceed) */
  captchaDetected?: boolean;
  /** Whether an unsupported widget blocked automation */
  unsupportedWidget?: boolean;
  /** Whether Cloudflare challenge page was detected (cannot proceed) */
  cloudflareDetected?: boolean;
  /** Fields that were filled */
  filledFields?: FilledFieldInfo[];
  /** Fields that could not be filled */
  missingFields?: MissingFieldInfo[];
  /** Files that were uploaded */
  uploadedFiles?: UploadedFileInfo[];
  /** Path to the filled-form screenshot */
  screenshotPath?: string | null;
  /** All detected fields (for preview) */
  allFields?: { name: string; label: string; value: string; type: string }[];
  /** Whether the form is ready to submit */
  readyToSubmit?: boolean;
  /** The final URL after navigation */
  finalUrl?: string;
  /** The page title */
  pageTitle?: string;
}

/** Configuration for the auto-fill */
export interface AutoFillConfig {
  headless?: boolean;
  viewportWidth?: number;
  viewportHeight?: number;
  actionTimeoutMs?: number;
  navigationTimeoutMs?: number;
  fieldMatchThreshold?: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_CONFIG: Required<AutoFillConfig> = {
  headless: true,
  viewportWidth: 1280,
  viewportHeight: 720,
  actionTimeoutMs: 15_000,
  navigationTimeoutMs: 30_000,
  fieldMatchThreshold: 35,
};

/** Standard field labels that map directly to user profile keys */
const PROFILE_FIELD_MAP: Record<string, keyof AutoFillProfile> = {
  full_name: "name",
  phone: "phone",
  email: "email",
  address: "city",
  cnic: "cnic",
};

/** AI-generatable field label patterns */
const AI_GENERATABLE_LABELS = [
  "why should we hire you",
  "personal statement",
  "motivation letter",
  "motivational letter",
  "cover letter",
  "career objective",
  "research interest",
  "research interests",
  "project description",
  "statement of purpose",
  "personal essay",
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

/** File category patterns */
const FILE_CATEGORY_PATTERNS: Record<string, { keywords: string[] }> = {
  resume: { keywords: ["resume", "cv", "curriculum", "vitae"] },
  photo: { keywords: ["photo", "picture", "image", "photograph", "passport"] },
  certificate: { keywords: ["certificate", "certification", "cert", "credential"] },
  transcript: { keywords: ["transcript", "marksheet", "marks sheet", "grade"] },
  coverLetter: { keywords: ["cover letter", "cover", "motivation letter"] },
};

/** Multi-step "Next" button text patterns */
const NEXT_BUTTON_PATTERNS = [
  /next/i,
  /continue/i,
  /forward/i,
  /proceed/i,
  /next step/i,
  /save and continue/i,
  /continue to next/i,
  /go next/i,
];

/** Submit button text patterns (to avoid clicking) */
const SUBMIT_BUTTON_PATTERNS = [
  /submit/i,
  /apply now/i,
  /send application/i,
  /submit application/i,
  /finish/i,
  /done/i,
  /complete/i,
];

// ═══════════════════════════════════════════════════════════════════════════════
// CSS.escape polyfill
// ═══════════════════════════════════════════════════════════════════════════════

const CSS_ESCAPE_RE = /([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~\\])/g;
function cssEscape(value: string): string {
  return value.replace(CSS_ESCAPE_RE, "\\$1");
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry with exponential backoff.
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  options: { maxRetries: number; baseDelayMs: number; actionName: string },
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= options.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < options.maxRetries) {
        const delay = options.baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 500;
        await sleep(delay);
      }
    }
  }
  throw lastError;
}

/**
 * Detect Cloudflare challenge pages by page title.
 */
function hasCloudflareChallenge(pageTitle: string, pageText: string): boolean {
  const titleCheck = /just a moment/i.test(pageTitle) || /please wait/i.test(pageTitle) || /checking your browser/i.test(pageTitle);
  const textCheck = /just a moment/i.test(pageText) || /checking your browser/i.test(pageText) || /cf-browser-verification/i.test(pageText) || /challenge-platform/i.test(pageText) || /cf-challenge/i.test(pageText);
  return titleCheck || textCheck;
}

/**
 * Wait for a Cloudflare challenge to resolve.
 * Retries up to maxRetries times with delays, checking page title each time.
 */
async function waitForCloudflareChallenge(
  engine: BrowserEngine,
  maxRetries: number,
  baseDelayMs: number,
): Promise<{ resolved: boolean; pageTitle: string }> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const delay = baseDelayMs * Math.pow(1.5, attempt - 1);
    await sleep(delay);

    let pageTitle = "";
    let pageText = "";
    try {
      pageTitle = await engine.getPageTitle();
    } catch { /* ignore */ }
    try {
      const extract = await engine.extract({ selector: "body" });
      pageText = extract.content;
    } catch { /* ignore */ }

    if (!hasCloudflareChallenge(pageTitle, pageText)) {
      return { resolved: true, pageTitle };
    }
  }
  return { resolved: false, pageTitle: "" };
}

/**
 * Detect login-walls, CAPTCHAs, MFA, and Cloudflare challenges by examining page text.
 */
function detectBlockers(pageText: string, pageTitle?: string): {
  loginRequired: boolean;
  captchaDetected: boolean;
  unsupportedWidget: string | null;
  cloudflareDetected: boolean;
} {
  const lower = pageText.toLowerCase();
  const loginRequired =
    /sign\s*in/i.test(lower) ||
    /log\s*in/i.test(lower) ||
    /create\s*account/i.test(lower) ||
    /register/i.test(lower);

  const captchaDetected =
    /captcha/i.test(lower) ||
    /recaptcha/i.test(lower) ||
    /hcaptcha/i.test(lower) ||
    /verify.*human/i.test(lower) ||
    /security.*check/i.test(lower);

  let unsupportedWidget: string | null = null;
  if (/turnstile/i.test(lower)) unsupportedWidget = "Cloudflare Turnstile";
  else if (/mfa/i.test(lower) || /two.factor/i.test(lower) || /2fa/i.test(lower))
    unsupportedWidget = "MFA / 2FA";

  const cloudflareDetected = hasCloudflareChallenge(pageTitle || "", pageText);

  return { loginRequired, captchaDetected, unsupportedWidget, cloudflareDetected };
}

/**
 * Get the best CSS selectors for a detected field.
 */
function getFieldSelectors(field: PlaywrightDetectedField): string[] {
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
  if (field.autocomplete) selectors.push(`[autocomplete="${field.autocomplete}"]`);
  if (field.type === "email") selectors.push('input[type="email"]');
  else if (field.type === "tel") selectors.push('input[type="tel"]');
  else if (field.type === "number") selectors.push('input[type="number"]');
  else if (field.type === "textarea") selectors.push("textarea");
  else if (field.type === "select") selectors.push("select");
  else if (field.type === "file") selectors.push('input[type="file"]');
  else if (field.type === "radio" && field.name)
    selectors.push(`input[name="${cssEscape(field.name)}"]`);
  else if (field.type === "checkbox" && field.name)
    selectors.push(`input[name="${cssEscape(field.name)}"]`);

  return [...new Set(selectors)];
}

/**
 * Try selectors in order until one works.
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

/**
 * Map a detected form field to a profile value using the algorithmic field-mapper.
 */
function mapFieldToProfile(
  field: PlaywrightDetectedField,
  profile: AutoFillProfile,
  threshold: number,
): { standardField: string | null; value: string | null } {
  const label = field.label || field.placeholder || field.name;
  const match = mapField(label, field.name, threshold);

  if (!match.matched || !match.standardField) {
    return { standardField: null, value: null };
  }

  const profileKey = PROFILE_FIELD_MAP[match.standardField];
  if (profileKey && profile[profileKey]?.trim()) {
    return { standardField: match.standardField, value: profile[profileKey]!.trim() };
  }

  if (profile[match.standardField]?.trim()) {
    return { standardField: match.standardField, value: profile[match.standardField]!.trim() };
  }

  return { standardField: match.standardField, value: null };
}

/**
 * Check if a field label is AI-generatable.
 */
function isAIGeneratable(label: string): boolean {
  const lower = label.toLowerCase().trim();
  for (const pattern of AI_GENERATABLE_LABELS) {
    if (lower.includes(pattern)) return true;
  }
  const tokens = lower.split(/[\s\-_:,/]+/).filter(Boolean);
  for (const pattern of AI_GENERATABLE_LABELS) {
    const patternTokens = pattern.split(/[\s\-_:,/]+/).filter(Boolean);
    const overlap = patternTokens.filter((t) => tokens.includes(t)).length;
    if (overlap >= Math.min(2, patternTokens.length) && overlap >= tokens.length * 0.5) {
      return true;
    }
  }
  return false;
}

/**
 * Detect which file category best matches a field.
 */
function detectFileCategory(field: PlaywrightDetectedField): string | null {
  const combined = `${field.label} ${field.placeholder} ${field.name} ${field.id}`.toLowerCase();
  for (const [category, patterns] of Object.entries(FILE_CATEGORY_PATTERNS)) {
    for (const kw of patterns.keywords) {
      if (combined.includes(kw)) return category;
    }
  }
  return null;
}

/**
 * Resolve a file for the given category.
 */
function resolveFileForCategory(
  category: string | null,
  files: AutoFillFiles,
): string | undefined {
  if (!category) {
    return files.resume || files.documents?.[0];
  }
  if (category === "resume" && files.resume) return files.resume;
  if (category === "photo" && files.photo) return files.photo;
  if (category === "transcript" && files.transcript) return files.transcript;
  if (category === "coverLetter" && files.coverLetter) return files.coverLetter;
  if (category === "certificate" && files.certificates?.length) return files.certificates[0];
  return files.resume || files.documents?.[0];
}

/**
 * Build the AI prompt for generating content.
 */
function buildAIPrompt(fieldLabel: string, profile: AutoFillProfile, url: string): string | null {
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

  if (lower.includes("why should we hire you")) {
    instruction = `Write a professional "Why should we hire you?" paragraph (2-3 sentences) for a job application at ${url}. Use the user's profile. Make it specific and compelling.`;
  } else if (lower.includes("cover letter")) {
    instruction = `Write a brief cover letter paragraph (3-4 sentences) for a job application at ${url}. Use the user's profile. Be professional and highlight relevant experience.`;
  } else if (lower.includes("personal statement") || lower.includes("statement of purpose")) {
    instruction = `Write a personal statement (3-4 sentences) for an application at ${url}. Use the user's profile. Be authentic and professional.`;
  } else if (lower.includes("motivation") || lower.includes("letter of motivation")) {
    instruction = `Write a motivation letter paragraph (3-4 sentences) explaining why the user wants to join ${url}. Use their profile. Be enthusiastic.`;
  } else if (lower.includes("career objective")) {
    instruction = `Write a career objective (1-2 sentences) for a professional at ${url}. Use the user's profile. Be concise.`;
  } else if (lower.includes("tell us about yourself") || lower.includes("about yourself") || lower.includes("introduce yourself")) {
    instruction = `Write a brief professional introduction (2-3 sentences) for ${url}. Use the user's profile. Be personable and professional.`;
  } else if (lower.includes("why this program") || lower.includes("why this position") || lower.includes("why you want to join")) {
    instruction = `Write a brief response (2-3 sentences) explaining why the user wants this position/program at ${url}. Use their profile.`;
  } else if (lower.includes("additional information") || lower.includes("comments") || lower.includes("message")) {
    instruction = `Write a brief additional information note (1-2 sentences) for ${url}. Use the user's profile. Keep it professional.`;
  } else if (lower.includes("project description")) {
    instruction = `Write a project description (2-3 sentences) based on the user's profile context for ${url}. Be specific.`;
  } else {
    return null;
  }

  return `You are an AI assistant helping a user fill out a form at ${url}.\n\n${instruction}\n\nUser Profile:\n${profileSummary || "No profile details available."}\n\nWrite the response in first-person ("I" / "My"). Keep it concise and professional. Return ONLY the paragraph text, no labels or prefixes.`;
}

/**
 * Call the Gemini API.
 */
async function callGeminiAPI(prompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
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
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, unknown>;
    const candidates = data?.candidates as Array<Record<string, unknown>> | undefined;
    const content = candidates?.[0]?.content as Record<string, unknown> | undefined;
    const parts = content?.parts as Array<Record<string, unknown>> | undefined;
    return (parts?.[0]?.text as string) || null;
  } catch {
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// FIELD FILLING FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

async function fillTextField(
  engine: BrowserEngine,
  selector: string,
  value: string,
  taskId: string,
): Promise<boolean> {
  try {
    await engine.waitForSelector(selector, { state: "visible", timeout: DEFAULT_CONFIG.actionTimeoutMs });
    await engine.wait(200);
    await engine.type({ selector, text: value, clearFirst: true, delay: 6 });
    // Trigger input/change events for reactive frameworks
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
    return true;
  } catch {
    return false;
  }
}

async function fillSelectField(
  engine: BrowserEngine,
  selector: string,
  value: string,
): Promise<boolean> {
  try {
    await engine.waitForSelector(selector, { state: "visible", timeout: DEFAULT_CONFIG.actionTimeoutMs });
    const success = await engine.evaluateWithArgs(
      (args: { sel: string; val: string }) => {
        const el = document.querySelector(args.sel) as HTMLSelectElement;
        if (!el) return false;
        const exactMatch = [...el.options].find((o) => o.value === args.val);
        if (exactMatch) { el.value = args.val; el.dispatchEvent(new Event("change", { bubbles: true })); return true; }
        const textMatch = [...el.options].find((o) => o.text.toLowerCase().includes(args.val.toLowerCase()));
        if (textMatch) { el.value = textMatch.value; el.dispatchEvent(new Event("change", { bubbles: true })); return true; }
        const fuzzyMatch = [...el.options].find((o) => {
          const a = o.text.toLowerCase().trim();
          const b = args.val.toLowerCase().trim();
          return a.includes(b) || b.includes(a);
        });
        if (fuzzyMatch) { el.value = fuzzyMatch.value; el.dispatchEvent(new Event("change", { bubbles: true })); return true; }
        return false;
      },
      { sel: selector, val: value },
    );
    return success;
  } catch {
    return false;
  }
}

async function fillRadioField(
  engine: BrowserEngine,
  selector: string,
  value: string,
): Promise<boolean> {
  try {
    await engine.waitForSelector(selector, { state: "visible", timeout: DEFAULT_CONFIG.actionTimeoutMs });
    const clicked = await engine.evaluateWithArgs(
      (val: string) => {
        const radios = document.querySelectorAll<HTMLInputElement>('input[type="radio"]');
        const lowerVal = val.toLowerCase().trim();
        for (const radio of radios) {
          const rv = (radio.value || "").toLowerCase().trim();
          if (rv === lowerVal || rv.includes(lowerVal) || lowerVal.includes(rv)) {
            radio.checked = true;
            radio.dispatchEvent(new Event("change", { bubbles: true }));
            return true;
          }
        }
        return false;
      },
      value,
    );
    return clicked;
  } catch {
    return false;
  }
}

async function fillCheckboxField(
  engine: BrowserEngine,
  selector: string,
  shouldCheck: boolean,
): Promise<boolean> {
  try {
    await engine.waitForSelector(selector, { state: "visible", timeout: DEFAULT_CONFIG.actionTimeoutMs });
    const isChecked = await engine.evaluateWithArgs(
      (sel: string) => (document.querySelector(sel) as HTMLInputElement)?.checked ?? false,
      selector,
    );
    if (shouldCheck !== isChecked) {
      await engine.click({ selector });
    }
    return true;
  } catch {
    return false;
  }
}

async function uploadFileField(
  engine: BrowserEngine,
  selector: string,
  filePath: string,
): Promise<boolean> {
  try {
    await engine.waitForSelector(selector, { state: "visible", timeout: DEFAULT_CONFIG.actionTimeoutMs });
    await engine.wait(300);
    await engine.upload({ selector, files: filePath });
    return true;
  } catch {
    return false;
  }
}

/**
 * Try to click a "Next" / "Continue" button for multi-step forms.
 * Uses a comprehensive strategy:
 *   1. AI-powered analysis via Gemini (if API key available)
 *   2. DOM analysis with expanded patterns (aria roles, data attributes, common CSS classes)
 *   3. Generic fallback selectors
 * Returns true if clicked, false if no next button found (end of form).
 */
async function clickNextButton(engine: BrowserEngine): Promise<boolean> {
  // ── Strategy 1: Try AI-powered button detection via Gemini ─────────────
  try {
    const geminiResult = await tryAIDetection(engine);
    if (geminiResult.found) return true;
  } catch { /* fall through to strategy 2 */ }

  // ── Strategy 2: Comprehensive DOM-based detection ────────────────────
  const navigationTextPatterns = [
    "next", "continue", "proceed", "forward", "save and continue",
    "next step", "continue to next", "go next", "save & continue",
    "next page", "continue to application", "continue to next step",
    "yes, continue", "i agree, continue", "review", "finish later",
    "save and next", "submit and continue",
  ];

  const reviewTextPatterns = [
    "review", "review application", "review your application",
    "review and submit", "review & submit",
  ];

  // Try multiple selector strategies in parallel (within the page context)
  const clicked = await smartButtonDetection(engine, navigationTextPatterns, reviewTextPatterns);
  if (clicked) return true;

  // ── Strategy 3: Last resort — try generic navigation elements ────────
  const genericSelectors = [
    'button[type="button"]',
    "button:not([type])",
    'a[role="button"]',
    'input[type="button"]',
    '[class*="next"]',
    '[class*="continue"]',
    '[class*="forward"]',
    '[class*="proceed"]',
    '[data-testid*="next"]',
    '[data-testid*="continue"]',
    '[data-testid*="forward"]',
    '[aria-label*="next" i]',
    '[aria-label*="continue" i]',
  ];

  for (const sel of genericSelectors) {
    try {
      await engine.waitForSelector(sel, { state: "visible", timeout: 2000 });
      const text = await engine.evaluateWithArgs(
        (s: string) => {
          const el = document.querySelector(s);
          if (!el) return "";
          const text = (el.textContent || (el as HTMLInputElement).value || "").toLowerCase().trim();
          return text;
        },
        sel,
      );
      // Avoid clicking submit buttons
      if (SUBMIT_BUTTON_PATTERNS.some((p) => p.test(text))) continue;

      await engine.scroll({ selector: sel, behavior: "instant" });
      await engine.wait(200);
      await engine.click({ selector: sel });
      return true;
    } catch {
      continue;
    }
  }

  return false;
}

/**
 * Try AI-driven button detection using Gemini API.
 * Analyzes the page HTML and asks Gemini to identify the "Next" button selector.
 */
async function tryAIDetection(
  engine: BrowserEngine,
): Promise<{ found: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { found: false };

  // Extract page snippet for analysis
  const pageSnippet = await engine.evaluate(() => {
    // Get all clickable elements with their text and attributes
    const buttons = document.querySelectorAll(
      'button, input[type="button"], input[type="submit"], a[role="button"], [onclick], [class*="btn"]',
    );
    const results: string[] = [];
    buttons.forEach((el) => {
      const text = (el.textContent || (el as HTMLInputElement).value || "").trim().slice(0, 40);
      if (!text) return;
      const tag = el.tagName.toLowerCase();
      const cls = (el as HTMLElement).className?.slice(0, 60) || "";
      const id = el.id || "";
      const type = el.getAttribute("type") || "";
      results.push(`<${tag}${id ? ` id="${id}"` : ""}${type ? ` type="${type}"` : ""} class="${cls}">${text}</${tag}>`);
    });
    return results.slice(0, 30).join("\n");
  });

  if (!pageSnippet || pageSnippet.length < 10) return { found: false };

  const prompt = `You are analyzing a multi-step form page. Identify which button or clickable element represents the "Next", "Continue", or "Proceed" action to advance to the next step.

Available buttons on the page:
${pageSnippet}

If there is a clear "Next" / "Continue" / "Proceed" button (NOT a submit or finish button), respond with its EXACT visible text content and tag name in JSON format: { "found": true, "buttonText": "Next", "tagName": "button" }
Otherwise respond with: { "found": false }

Return ONLY the JSON. No explanation.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 200, temperature: 0.1 },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) return { found: false };

    const data = (await res.json()) as Record<string, unknown>;
    const candidates = data?.candidates as Array<Record<string, unknown>> | undefined;
    const content = candidates?.[0]?.content as Record<string, unknown> | undefined;
    const parts = content?.parts as Array<Record<string, unknown>> | undefined;
    const text = (parts?.[0]?.text as string) || "";

    const jsonMatch = text.match(/\{(?:[^{}]|\{[^{}]*\})*\}/);
    if (!jsonMatch) return { found: false };

    const parsed = JSON.parse(jsonMatch[0]) as { found?: boolean; buttonText?: string; tagName?: string };
    if (!parsed.found || !parsed.buttonText) return { found: false };

    const btnText = parsed.buttonText.toLowerCase().trim();
    const tag = (parsed.tagName || "button").toLowerCase();

    // Try to find and click the identified button
    // Strategy: use evaluateWithArgs to find by text content
    const clicked = await engine.evaluateWithArgs(
      (args: { text: string; tag: string }) => {
        const elements = document.querySelectorAll(
          `${args.tag}, input[type="button"], input[type="submit"], a[role="button"]`,
        );
        const targetText = args.text.toLowerCase().trim();
        for (const el of elements) {
          const elText = (el.textContent || (el as HTMLInputElement).value || "").toLowerCase().trim();
          if (elText === targetText || elText.includes(targetText) || targetText.includes(elText)) {
            (el as HTMLElement).click();
            return true;
          }
        }
        return false;
      },
      { text: btnText, tag },
    );

    if (clicked) {
      return { found: true };
    }
  } catch {
    // Fall through to DOM-based detection
  }

  return { found: false };
}

/**
 * Comprehensive DOM-based button detection.
 * Analyzes all buttons, links, and clickable elements with text matching
 * navigation patterns (Next, Continue) and avoids Submit patterns.
 */
async function smartButtonDetection(
  engine: BrowserEngine,
  navigationPatterns: string[],
  reviewPatterns: string[],
): Promise<boolean> {
  // Collect all potential navigation candidates from the page
  const candidates = await engine.evaluateWithArgs(
    (args: { navPats: string[]; revPats: string[]; submitPats: string[]; maxCandidates: number }) => {
      const elements = document.querySelectorAll(
        'button, input[type="button"], input[type="submit"], a[role="button"], ' +
        '[onclick], [class*="btn"], [class*="next"], [class*="continue"], ' +
        '[data-testid], [data-action]',
      );
      const results: Array<{ html: string; text: string; tagName: string; attributes: Record<string, string> }> = [];

      for (const el of elements) {
        const text = (el.textContent || (el as HTMLInputElement).value || "").trim();
        if (!text) continue;
        const lower = text.toLowerCase().trim();

        // Skip submit buttons
        if (args.submitPats.some((p) => new RegExp(p, "i").test(lower))) continue;

        // Check if it matches navigation or review patterns
        const isNav = args.navPats.some((p) => lower.includes(p));
        const isReview = args.revPats.some((p) => lower.includes(p));

        if (isNav || isReview) {
          const attrs: Record<string, string> = {};
          for (const attr of el.attributes) {
            attrs[attr.name] = attr.value;
          }
          results.push({
            html: el.outerHTML?.slice(0, 120) || "",
            text,
            tagName: el.tagName.toLowerCase(),
            attributes: attrs,
          });

          if (results.length >= args.maxCandidates) break;
        }
      }
      return results;
    },
    {
      navPats: navigationPatterns,
      revPats: reviewPatterns,
      submitPats: ["^submit$", "^apply now$", "^send application$", "^finish$", "^done$", "^complete$"],
      maxCandidates: 15,
    },
  );

  if (!candidates || candidates.length === 0) return false;

  // Try to click each candidate, prefer review buttons first
  const sorted = [...candidates].sort((a, b) => {
    const aIsReview = reviewPatterns.some((p) => a.text.toLowerCase().includes(p));
    const bIsReview = reviewPatterns.some((p) => b.text.toLowerCase().includes(p));
    if (aIsReview && !bIsReview) return -1;
    if (!aIsReview && bIsReview) return 1;
    return 0;
  });

  for (const candidate of sorted) {
    try {
      const selector = buildSelectorFromAttributes(candidate.attributes, candidate.tagName, candidate.text);
      if (!selector) continue;

      await engine.waitForSelector(selector, { state: "visible", timeout: 2000 });
      await engine.scroll({ selector, behavior: "instant" });
      await engine.wait(200);
      await engine.click({ selector });
      return true;
    } catch {
      continue;
    }
  }

  return false;
}

/**
 * Build a CSS selector from an element's attributes.
 */
function buildSelectorFromAttributes(
  attrs: Record<string, string>,
  tagName: string,
  text: string,
): string | null {
  // Prefer ID
  if (attrs.id) return `#${cssEscape(attrs.id)}`;

  // Try data-testid
  if (attrs["data-testid"]) return `[data-testid="${cssEscape(attrs["data-testid"])}"]`;

  // Try class name (use first meaningful class)
  if (attrs.class) {
    const classes = attrs.class.split(/\s+/).filter((c) => c.length > 0 && !c.includes(":"));
    const meaningfulClass = classes.find(
      (c) =>
        c.includes("next") ||
        c.includes("continue") ||
        c.includes("forward") ||
        c.includes("proceed") ||
        c.includes("review") ||
        c.includes("btn") ||
        c.includes("button"),
    );
    if (meaningfulClass) return `${tagName}.${cssEscape(meaningfulClass)}`;
  }

  // Try name attribute
  if (attrs.name) return `${tagName}[name="${cssEscape(attrs.name)}"]`;

  // Last resort: use aria-label or title
  if (attrs["aria-label"]) return `${tagName}[aria-label="${cssEscape(attrs["aria-label"])}"]`;
  if (attrs.title) return `${tagName}[title="${cssEscape(attrs.title)}"]`;

  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN AUTO-FILL FUNCTION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Automatically fill a job application form using Playwright.
 *
 * This is the replacement for the old Puppeteer-based autoFillJobForm.
 * It uses BrowserEngine (Playwright), form-detector, field-mapper, and Gemini AI.
 *
 * @param jobUrl - The job application URL
 * @param fields - Field values (key-value pairs, from the form editor or chat)
 * @param profile - User profile data for auto-filling
 * @param files - File paths for uploads
 * @param config - Optional configuration overrides
 * @returns AutoFillResult with detailed status
 */
export async function autoFillJobForm(
  jobUrl: string,
  fields: AutoFillField[],
  profile?: AutoFillProfile,
  files?: AutoFillFiles,
  config?: AutoFillConfig,
): Promise<AutoFillResult> {
  const cfg: Required<AutoFillConfig> = { ...DEFAULT_CONFIG, ...config };
  const taskId = createBrowserTask(
    "Job Auto-Fill",
    `Auto-filling job form at ${jobUrl} with ${profile?.name || "user"} data`,
  );

  const engine = new BrowserEngine({
    headless: cfg.headless,
    viewportWidth: cfg.viewportWidth,
    viewportHeight: cfg.viewportHeight,
    defaultTimeout: cfg.actionTimeoutMs,
    navigationTimeout: cfg.navigationTimeoutMs,
  });

  try {
    addBrowserLog("info", `🚀 Launching browser for ${jobUrl}`, taskId);

    // ── Step 1: Launch browser ────────────────────────────────────────────
    await engine.launch();

    // ── Step 2: Navigate to URL ───────────────────────────────────────────
    addBrowserLog("info", `🌐 Navigating to ${jobUrl}`, taskId);
    let finalUrl = jobUrl;
    let pageTitle = "";

    try {
      const navResult = await engine.navigate({
        url: jobUrl,
        waitUntil: "networkidle",
        timeout: cfg.navigationTimeoutMs,
      });
      finalUrl = navResult.finalUrl;
      pageTitle = navResult.title;
      addBrowserLog("info", `✅ Navigated to ${finalUrl} (title: "${pageTitle}")`, taskId);
    } catch (navErr) {
      const msg = navErr instanceof Error ? navErr.message : String(navErr);
      addBrowserLog("error", `❌ Navigation failed: ${msg}`, taskId);
      await engine.close().catch(() => {});
      failTask(taskId, msg);
      return {
        success: false,
        filledUrl: jobUrl,
        message: `Navigation failed: ${msg.slice(0, 100)}`,
      };
    }

    // Wait for page to settle
    await engine.wait(1500);

    // ── Step 3: Detect Cloudflare challenge (by page title) ──────────────
    addBrowserLog("info", `🔍 Checking for Cloudflare challenges...`, taskId);

    // Fast Cloudflare check: check page title first
    if (hasCloudflareChallenge(pageTitle, "")) {
      addBrowserLog("warn", `⚠️ Cloudflare challenge detected (title: "${pageTitle}"). Waiting for resolution...`, taskId);

      const cloudflareResult = await waitForCloudflareChallenge(engine, 5, 3000);

      if (!cloudflareResult.resolved) {
        addBrowserLog("error", `❌ Cloudflare challenge did not resolve after retries`, taskId);
        addBrowserLog("info", `📸 Taking screenshot of Cloudflare page...`, taskId);
        let screenshotPath: string | null = null;
        try {
          const ssResult: ScreenshotResult = await engine.screenshot({ fullPage: true, type: "png" });
          screenshotPath = ssResult.filePath;
        } catch { /* non-fatal */ }

        await engine.close().catch(() => {});
        failTask(taskId, "Cloudflare challenge could not be bypassed");
        return {
          success: false,
          filledUrl: finalUrl,
          message: "Cloudflare security challenge could not be bypassed automatically. This website requires browser verification before showing the application form.",
          cloudflareDetected: true,
          screenshotPath,
          pageTitle: "Just a moment...",
        };
      }

      // Cloudflare resolved! Update page title and URL
      pageTitle = cloudflareResult.pageTitle;
      try { finalUrl = engine.getCurrentUrl(); } catch {}
      addBrowserLog("info", `✅ Cloudflare challenge resolved! Title: "${pageTitle}"`, taskId);
    }

    // ── Step 4: Detect blockers (login, CAPTCHA, MFA, Cloudflare) ────────
    addBrowserLog("info", `🔍 Checking for blockers...`, taskId);
    let pageText = "";
    try {
      const extractResult = await engine.extract();
      pageText = extractResult.content;
    } catch { /* ignore */ }

    // Also check page text for Cloudflare (in case title check missed it)
    if (hasCloudflareChallenge(pageTitle, pageText)) {
      addBrowserLog("warn", `⚠️ Cloudflare challenge detected in page text. Waiting for resolution...`, taskId);

      const cloudflareResult = await waitForCloudflareChallenge(engine, 5, 3000);

      if (!cloudflareResult.resolved) {
        addBrowserLog("error", `❌ Cloudflare challenge did not resolve after retries`, taskId);
        addBrowserLog("info", `📸 Taking screenshot of Cloudflare page...`, taskId);
        let screenshotPath: string | null = null;
        try {
          const ssResult: ScreenshotResult = await engine.screenshot({ fullPage: true, type: "png" });
          screenshotPath = ssResult.filePath;
        } catch { /* non-fatal */ }
        await engine.close().catch(() => {});
        failTask(taskId, "Cloudflare challenge could not be bypassed");
        return {
          success: false,
          filledUrl: finalUrl,
          message: "Cloudflare security challenge could not be bypassed automatically.",
          cloudflareDetected: true,
          screenshotPath,
          pageTitle: "Just a moment...",
        };
      }

      pageTitle = cloudflareResult.pageTitle;
      try { finalUrl = engine.getCurrentUrl(); } catch {}
      addBrowserLog("info", `✅ Cloudflare challenge resolved! Title: "${pageTitle}"`, taskId);
    }

    const blockers = detectBlockers(pageText, pageTitle);
    if (blockers.loginRequired) {
      addBrowserLog("warn", `⚠️ Login required on ${finalUrl}`, taskId);
      await engine.close().catch(() => {});
      failTask(taskId, "Login required");
      return {
        success: false,
        filledUrl: finalUrl,
        message: "Login required. Please sign in to continue.",
        loginRequired: true,
      };
    }
    if (blockers.captchaDetected) {
      addBrowserLog("warn", `⚠️ CAPTCHA detected on ${finalUrl}`, taskId);
      await engine.close().catch(() => {});
      failTask(taskId, "CAPTCHA detected");
      return {
        success: false,
        filledUrl: finalUrl,
        message: "CAPTCHA detected. Please complete manually.",
        captchaDetected: true,
      };
    }
    if (blockers.unsupportedWidget) {
      addBrowserLog("warn", `⚠️ Unsupported widget: ${blockers.unsupportedWidget}`, taskId);
      await engine.close().catch(() => {});
      failTask(taskId, `Unsupported widget: ${blockers.unsupportedWidget}`);
      return {
        success: false,
        filledUrl: finalUrl,
        message: `Unsupported widget detected: ${blockers.unsupportedWidget}.`,
        unsupportedWidget: true,
      };
    }
    if (blockers.cloudflareDetected) {
      addBrowserLog("warn", `⚠️ Cloudflare challenge detected on ${finalUrl}`, taskId);
      await engine.close().catch(() => {});
      failTask(taskId, "Cloudflare challenge detected");
      return {
        success: false,
        filledUrl: finalUrl,
        message: "Cloudflare security challenge detected. Cannot proceed automatically.",
        cloudflareDetected: true,
      };
    }

    // ── Step 5: Detect all forms using the Playwright DOM inspector ───────
    addBrowserLog("info", `🔍 Detecting forms...`, taskId);

    // Use the DOM inspector script from form-detector to detect fields
    const detectionScript = `
      (function() {
        const forms = [];
        const formElements = document.querySelectorAll('form');
        formElements.forEach(function(form, formIndex) {
          const fields = [];
          const fieldElements = form.querySelectorAll('input, textarea, select');
          fieldElements.forEach(function(el) {
            const tagName = el.tagName.toLowerCase();
            const typeAttr = (el.getAttribute('type') || 'text').toLowerCase();
            if (tagName === 'input' && ['submit', 'button', 'image', 'reset'].includes(typeAttr)) return;
            const name = el.getAttribute('name') || el.id || 'field_' + formIndex;
            const id = el.id || '';
            const label = (function() {
              const ariaLabel = el.getAttribute('aria-label');
              if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
              const id = el.id;
              if (id) {
                const labelFor = document.querySelector('label[for=\"' + CSS.escape(id) + '\"]');
                if (labelFor) { const t = labelFor.textContent.trim(); if (t) return t; }
              }
              const parentLabel = el.closest('label');
              if (parentLabel) { const t = parentLabel.textContent.replace(el.textContent || '', '').trim(); if (t) return t; }
              const placeholder = el.getAttribute('placeholder');
              if (placeholder && placeholder.trim()) return placeholder.trim();
              return '';
            })();
            let options = [];
            let optionValues = [];
            if (tagName === 'select') {
              const opts = el.querySelectorAll('option');
              opts.forEach(function(opt) {
                const text = opt.textContent.trim();
                const val = opt.getAttribute('value');
                if (text) options.push(text);
                if (val !== null) optionValues.push(val); else optionValues.push(text);
              });
            }
            fields.push({
              name: name,
              id: id,
              type: tagName === 'select' ? 'select' : tagName === 'textarea' ? 'textarea' : typeAttr,
              inputType: typeAttr,
              label: label,
              required: el.hasAttribute('required') || el.getAttribute('aria-required') === 'true',
              placeholder: el.getAttribute('placeholder') || '',
              value: el.value || '',
              options: options,
              optionValues: optionValues,
              checked: el.checked || false,
              disabled: el.disabled || false,
              readonly: el.hasAttribute('readonly'),
              tagName: tagName,
              autocomplete: el.getAttribute('autocomplete') || '',
              inForm: true,
              formIndex: formIndex,
            });
          });
          if (fields.length > 0) {
            forms.push({
              index: formIndex,
              action: form.getAttribute('action') || '',
              method: (form.getAttribute('method') || 'GET').toUpperCase(),
              id: form.id || '',
              name: form.getAttribute('name') || '',
              fieldCount: fields.length,
              requiredCount: fields.filter(function(f) { return f.required; }).length,
              fields: fields,
            });
          }
        });
        // Standalone fields
        const standaloneFields = [];
        const formFieldSet = new Set();
        document.querySelectorAll('form input, form textarea, form select').forEach(function(el) { formFieldSet.add(el); });
        document.querySelectorAll('input, textarea, select').forEach(function(el) {
          if (formFieldSet.has(el) || el.closest('form')) return;
          const tagName = el.tagName.toLowerCase();
          const typeAttr = (el.getAttribute('type') || 'text').toLowerCase();
          if (tagName === 'input' && ['submit', 'button', 'image', 'reset'].includes(typeAttr)) return;
          const name = el.getAttribute('name') || el.id || 'standalone';
          const id = el.id || '';
          const label = (function() {
            const ariaLabel = el.getAttribute('aria-label');
            if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
            const id = el.id;
            if (id) {
              const labelFor = document.querySelector('label[for=\"' + CSS.escape(id) + '\"]');
              if (labelFor) { const t = labelFor.textContent.trim(); if (t) return t; }
            }
            const parentLabel = el.closest('label');
            if (parentLabel) { const t = parentLabel.textContent.replace(el.textContent || '', '').trim(); if (t) return t; }
            const placeholder = el.getAttribute('placeholder');
            if (placeholder && placeholder.trim()) return placeholder.trim();
            return '';
          })();
          let options = [];
          let optionValues = [];
          if (tagName === 'select') {
            const opts = el.querySelectorAll('option');
            opts.forEach(function(opt) {
              const text = opt.textContent.trim();
              const val = opt.getAttribute('value');
              if (text) options.push(text);
              if (val !== null) optionValues.push(val); else optionValues.push(text);
            });
          }
          standaloneFields.push({
            name: name,
            id: id,
            type: tagName === 'select' ? 'select' : tagName === 'textarea' ? 'textarea' : typeAttr,
            inputType: typeAttr,
            label: label,
            required: el.hasAttribute('required') || el.getAttribute('aria-required') === 'true',
            placeholder: el.getAttribute('placeholder') || '',
            value: el.value || '',
            options: options,
            optionValues: optionValues,
            checked: el.checked || false,
            disabled: el.disabled || false,
            readonly: el.hasAttribute('readonly'),
            tagName: tagName,
            autocomplete: el.getAttribute('autocomplete') || '',
            inForm: false,
            formIndex: -1,
          });
        });
        return JSON.stringify({ forms: forms, standaloneFields: standaloneFields });
      })();
    `;

    let detectedData: { forms: PlaywrightDetectedForm[]; standaloneFields: PlaywrightDetectedField[] };
    try {
      const raw = await engine.evaluate(detectionScript);
      detectedData = JSON.parse(raw as string);
    } catch (inspectErr) {
      addBrowserLog("error", `❌ Form detection failed: ${inspectErr instanceof Error ? inspectErr.message : "unknown"}`, taskId);
      await engine.close().catch(() => {});
      failTask(taskId, "Form detection failed");
      return {
        success: false,
        filledUrl: finalUrl,
        message: "Could not detect form fields on this page.",
      };
    }

    const allDetectedFields = [
      ...detectedData.forms.flatMap((f) => f.fields),
      ...(detectedData.standaloneFields || []),
    ].filter((f) => !f.disabled && !f.readonly);

    addBrowserLog("info", `📋 Found ${detectedData.forms.length} form(s) with ${allDetectedFields.length} total fields`, taskId);

    if (allDetectedFields.length === 0) {
      addBrowserLog("warn", `⚠️ No fillable fields found on the page`, taskId);
      await engine.close().catch(() => {});
      return {
        success: false,
        filledUrl: finalUrl,
        message: "No fillable form fields found on this page.",
      };
    }

    // ── Step 6: Build field plan ──────────────────────────────────────────
    const filledFields: FilledFieldInfo[] = [];
    const missingFields: MissingFieldInfo[] = [];
    const uploadedFiles: UploadedFileInfo[] = [];
    const allFields: { name: string; label: string; value: string; type: string }[] = [];

    // Build a lookup map from the user-provided fields
    const userFieldMap = new Map<string, string>();
    const userFieldByKey = new Map<string, string>();
    for (const f of fields) {
      userFieldMap.set(f.key.toLowerCase(), f.value);
      if (f.selector) userFieldByKey.set(f.key.toLowerCase(), f.selector);
    }

    // Build a lookup map for profile fields
    const profileObj: AutoFillProfile = profile || {};

    // Step 5a: Determine values for each field
    const fieldPlan: Array<{
      field: PlaywrightDetectedField;
      value: string;
      method: "profile" | "ai" | "manual";
    }> = [];

    for (const field of allDetectedFields) {
      const label = (field.label || field.placeholder || field.name).toLowerCase().trim();
      const allText = `${field.name} ${field.id} ${label}`.toLowerCase();

      // Priority 1: Direct match from user-provided fields (by name match)
      let matchedValue: string | undefined;
      let matchedMethod: "profile" | "ai" | "manual" = "manual";

      // Try exact name match first
      if (field.name && userFieldMap.has(field.name.toLowerCase())) {
        matchedValue = userFieldMap.get(field.name.toLowerCase());
      }

      // Try fuzzy key match
      if (!matchedValue) {
        for (const [userKey, userVal] of userFieldMap.entries()) {
          if (allText.includes(userKey) || userKey.includes(allText.slice(0, 10))) {
            matchedValue = userVal;
            break;
          }
        }
      }

      // Try common key mapping
      if (!matchedValue) {
        const commonKeys: Record<string, string[]> = {
          fullName: ["name", "full_name", "applicant_name", "candidate_name", "your_name"],
          email: ["email", "email_address", "email_id", "e_mail"],
          phone: ["phone", "telephone", "mobile", "cell", "phone_number", "contact_number"],
          city: ["city", "location", "city_id", "shehar"],
          coverLetter: ["cover_letter", "message", "comments", "additional_info"],
          experience: ["experience", "years_experience", "work_experience"],
          skills: ["skills", "skill_set", "competencies"],
          linkedin: ["linkedin", "portfolio", "portfolio_url"],
          expectedSalary: ["expected_salary", "salary_expectation", "salary"],
          resume: ["resume", "cv", "upload_cv", "upload_resume"],
        };
        for (const [, synonyms] of Object.entries(commonKeys)) {
          for (const syn of synonyms) {
            if (allText.includes(syn)) {
              matchedValue = userFieldMap.get(syn) || userFieldMap.get(synonyms[0]);
              if (matchedValue) break;
            }
          }
          if (matchedValue) break;
        }
      }

      // Priority 2: Profile match via field-mapper
      if (!matchedValue) {
        const mapped = mapFieldToProfile(field, profileObj, cfg.fieldMatchThreshold);
        if (mapped.value) {
          matchedValue = mapped.value;
          matchedMethod = "profile";
        }
      }

      // Priority 3: AI generation for essay fields
      if (!matchedValue && isAIGeneratable(label)) {
        // Don't generate here — we'll do it in a batch after planning
        // But flag it for AI generation
        fieldPlan.push({ field, value: "", method: "ai" });
        allFields.push({ name: field.name, label: field.label || field.name, value: "", type: field.type });
        addBrowserLog("info", `🤖 Queued "${field.label || field.name}" for AI generation`, taskId);
        continue;
      }

      if (matchedValue) {
        fieldPlan.push({ field, value: matchedValue, method: "profile" });
        allFields.push({ name: field.name, label: field.label || field.name, value: matchedValue, type: field.type });
        addBrowserLog("info", `✅ Mapped "${field.label || field.name}" → ${matchedValue.slice(0, 50)}`, taskId);
      } else {
        // No match — skip but track it
        missingFields.push({
          name: field.name,
          label: field.label || field.placeholder || field.name,
          type: field.type,
          reason: "no_match",
        });
        fieldPlan.push({ field, value: "", method: "manual" });
        allFields.push({ name: field.name, label: field.label || field.name, value: "", type: field.type });
      }
    }

    // ── Step 7: Generate AI content ──────────────────────────────────────
    for (const plan of fieldPlan) {
      if (plan.method !== "ai") continue;
      const label = plan.field.label || plan.field.placeholder || plan.field.name;
      const prompt = buildAIPrompt(label, profileObj, finalUrl);
      if (!prompt) continue;

      addBrowserLog("info", `🤖 Generating AI content for "${label}"...`, taskId);
      const aiValue = await callGeminiAPI(prompt);
      if (aiValue && aiValue.length >= 10) {
        plan.value = aiValue;
        plan.method = "ai";
        const af = allFields.find((f) => f.name === plan.field.name);
        if (af) af.value = aiValue;
        addBrowserLog("info", `✅ AI generated ${aiValue.length} chars for "${label}"`, taskId);
      } else {
        missingFields.push({
          name: plan.field.name,
          label,
          type: plan.field.type,
          reason: "ai_failed",
        });
        addBrowserLog("warn", `⚠️ AI generation returned insufficient content for "${label}"`, taskId);
      }
    }

    // ── Step 8: Fill text fields ─────────────────────────────────────────
    addBrowserLog("info", `✍️ Filling form fields...`, taskId);

    const fillablePlan = fieldPlan.filter(
      (p) => p.field.type !== "file" && p.value.trim().length > 0,
    );

    for (const plan of fillablePlan) {
      const { field, value, method } = plan;
      const selectors = getFieldSelectors(field);
      const workingSelector = await trySelectors(engine, selectors, cfg.actionTimeoutMs);

      if (!workingSelector) {
        missingFields.push({
          name: field.name,
          label: field.label || field.placeholder || field.name,
          type: field.type,
          reason: "no_element",
        });
        continue;
      }

      try {
        let filled = false;
        switch (field.type) {
          case "select":
            filled = await fillSelectField(engine, workingSelector, value);
            break;
          case "radio":
            filled = await fillRadioField(engine, workingSelector, value);
            break;
          case "checkbox":
            filled = await fillCheckboxField(
              engine,
              workingSelector,
              value.toLowerCase() === "true" || value.toLowerCase() === "yes",
            );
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
            filled = await fillTextField(engine, workingSelector, value, taskId);
            break;
        }

        if (filled) {
          filledFields.push({
            name: field.name,
            label: field.label || field.placeholder || field.name,
            value,
            method,
          });
          addBrowserLog("info", `✅ Filled "${field.label || field.name}" (${field.type})`, taskId);
        } else {
          missingFields.push({
            name: field.name,
            label: field.label || field.placeholder || field.name,
            type: field.type,
            reason: "fill_failed",
          });
          addBrowserLog("warn", `⚠️ Could not fill "${field.label || field.name}" (${field.type})`, taskId);
        }
      } catch (fillErr) {
        missingFields.push({
          name: field.name,
          label: field.label || field.placeholder || field.name,
          type: field.type,
          reason: "fill_failed",
        });
        addBrowserLog("error", `❌ Failed to fill "${field.label || field.name}": ${fillErr instanceof Error ? fillErr.message.slice(0, 80) : "unknown"}`, taskId);
      }
    }

    // ── Step 9: Upload files ─────────────────────────────────────────────
    const fileFields = allDetectedFields.filter((f) => f.type === "file");
    addBrowserLog("info", `📎 Uploading ${fileFields.length} file fields...`, taskId);

    for (const fileField of fileFields) {
      const category = detectFileCategory(fileField);
      const filePath = resolveFileForCategory(category, files || {});
      if (!filePath) {
        addBrowserLog("warn", `⚠️ No file available for "${fileField.label || fileField.name}"`, taskId);
        continue;
      }

      const selectors = getFieldSelectors(fileField);
      const workingSelector = await trySelectors(engine, selectors, cfg.actionTimeoutMs);
      if (!workingSelector) {
        uploadedFiles.push({
          fieldName: fileField.name,
          originalName: filePath.split(/[/\\]/).pop() || filePath,
          success: false,
        });
        continue;
      }

      try {
        await uploadFileField(engine, workingSelector, filePath);
        uploadedFiles.push({
          fieldName: fileField.name,
          originalName: filePath.split(/[/\\]/).pop() || filePath,
          success: true,
        });
        addBrowserLog("info", `✅ Uploaded "${fileField.label || fileField.name}"`, taskId);
      } catch {
        uploadedFiles.push({
          fieldName: fileField.name,
          originalName: filePath.split(/[/\\]/).pop() || filePath,
          success: false,
        });
      }
    }

    // ── Step 10: Multi-step forms — try to advance through steps ─────────
    addBrowserLog("info", `🔍 Checking for multi-step form...`, taskId);

    let stepCount = 0;
    const maxSteps = 10;
    while (stepCount < maxSteps) {
      // Check if there's a "Next" button
      const hasNext = await clickNextButton(engine);
      if (!hasNext) break;

      stepCount++;
      addBrowserLog("info", `➡️ Advanced to step ${stepCount}`, taskId);

      // Wait for the next step to load
      await engine.wait(2000);

      // Re-detect fields on the new step
      try {
        const raw2 = await engine.evaluate(detectionScript);
        const newData = JSON.parse(raw2 as string);
        const newFields = [
          ...newData.forms.flatMap((f: PlaywrightDetectedForm) => f.fields),
          ...(newData.standaloneFields || []),
        ].filter((f: PlaywrightDetectedField) => !f.disabled && !f.readonly);

        // Fill any unfilled fields on the new step
        for (const newField of newFields) {
          // Skip if already has a value
          if (newField.value && newField.value.trim().length > 0) continue;
          // Check if we have a value for this field
          const existingPlan = fieldPlan.find(
            (p) => p.field.name === newField.name && p.value.trim().length > 0,
          );
          if (!existingPlan) {
            // Try profile mapping
            const mapped = mapFieldToProfile(newField, profileObj, cfg.fieldMatchThreshold);
            if (!mapped.value) continue;

            const selectors = getFieldSelectors(newField);
            const workingSelector = await trySelectors(engine, selectors, cfg.actionTimeoutMs);
            if (!workingSelector) continue;

            try {
              await fillTextField(engine, workingSelector, mapped.value, taskId);
              filledFields.push({
                name: newField.name,
                label: newField.label || newField.placeholder || newField.name,
                value: mapped.value,
                method: "profile",
              });
              addBrowserLog("info", `✅ Filled "${newField.label || newField.name}" (step ${stepCount})`, taskId);
            } catch { /* skip */ }
          }
        }
      } catch { /* ignore re-detection errors */ }
    }

    if (stepCount > 0) {
      addBrowserLog("info", `✅ Completed ${stepCount} step(s)`, taskId);
    }

    // ── Step 11: Take screenshot ─────────────────────────────────────────
    addBrowserLog("info", `📸 Taking screenshot...`, taskId);
    let screenshotPath: string | null = null;

    try {
      await engine.wait(800);
      try { await engine.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })); } catch {}
      await engine.wait(300);
      const ssResult: ScreenshotResult = await engine.screenshot({
        fullPage: true,
        type: "png",
      });
      screenshotPath = ssResult.filePath;
      addBrowserLog("info", `✅ Screenshot saved: ${screenshotPath}`, taskId);
    } catch (ssErr) {
      addBrowserLog("error", `❌ Screenshot failed: ${ssErr instanceof Error ? ssErr.message : "unknown"}`, taskId);
    }

    // ── Step 12: Close browser (NO SUBMIT) ───────────────────────────────
    await engine.close().catch(() => {});
    addBrowserLog("info", `🛑 Browser closed — stopped before Submit ✅`, taskId);

    // ── Step 13: Build result ────────────────────────────────────────────
    const overallSuccess = filledFields.length > 0;
    const readyToSubmit = missingFields.filter(
      (m) => allDetectedFields.find((f) => f.name === m.name)?.required,
    ).length === 0;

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

    // Build message
    const parts: string[] = [];
    if (filledFields.length > 0) {
      const fromProfile = filledFields.filter((f) => f.method === "profile").length;
      const fromAI = filledFields.filter((f) => f.method === "ai").length;
      parts.push(`${filledFields.length} field(s) filled ✅`);
      if (fromProfile > 0) parts.push(`${fromProfile} from profile`);
      if (fromAI > 0) parts.push(`${fromAI} AI-generated`);
    }
    if (missingFields.length > 0) {
      parts.push(`${missingFields.length} field(s) missing`);
    }
    const successfulUploads = uploadedFiles.filter((u) => u.success).length;
    if (successfulUploads > 0) parts.push(`${successfulUploads} file(s) uploaded ✅`);
    parts.push("Stopped before Submit ⏸️");

    return {
      success: overallSuccess,
      filledUrl: finalUrl,
      message: parts.join(" · "),
      filledFields,
      missingFields,
      uploadedFiles,
      screenshotPath,
      allFields,
      readyToSubmit,
      finalUrl,
      pageTitle,
    };
  } catch (fatalErr) {
    await engine.close().catch(() => {});
    const msg = fatalErr instanceof Error ? fatalErr.message : String(fatalErr);
    addBrowserLog("error", `❌ Fatal: ${msg}`, taskId);
    failTask(taskId, msg);

    return {
      success: false,
      filledUrl: jobUrl,
      message: `Auto-fill failed: ${msg.slice(0, 100)}`,
    };
  }
}
