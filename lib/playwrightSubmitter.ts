/**
 * Playwright Form Submitter — Submit the form only after approval.
 *
 * Flow (only runs after user clicks "Approve"):
 *   1. Launch Playwright browser via BrowserEngine
 *   2. Navigate to the target URL
 *   3. Fill all form fields (same as pre-approval fill)
 *   4. Upload Resume, Photo, and Documents
 *   5. Click the Submit/Apply button
 *   6. Wait for confirmation page to load
 *   7. Capture: Confirmation text, Application ID, Screenshot
 *   8. Save application to localStorage database
 *   9. Close browser
 *  10. Return captured data
 */

import { BrowserEngine } from "./browser";
import type { ScreenshotResult } from "./browser";
import type { PlaywrightFillField, PlaywrightFillFiles } from "./playwrightFormFiller";
import type { Application, AppStatus } from "./auth";

// ─── Types ───────────────────────────────────────────────────────────────────

/** Options for the form submisson */
export interface SubmitFormOptions {
  /** The target webpage URL containing the form */
  url: string;
  /** All form fields (with values) to fill before submit */
  fields: PlaywrightFillField[];
  /** File paths for resume, photo, and extra documents */
  files?: PlaywrightFillFiles;
  /** Optional page title for the application record */
  pageTitle?: string;
}

/** Captured data from the confirmation page */
export interface SubmitFormCaptured {
  /** Raw text of the confirmation page */
  confirmationText: string;
  /** Extracted application/reference ID (null if not found) */
  applicationId: string | null;
  /** Path to the confirmation screenshot */
  confirmationScreenshotPath: string | null;
}

/** Final result of the submission operation */
export interface SubmitFormResult {
  /** Overall success */
  success: boolean;
  /** Whether the form was actually submitted */
  submitted: boolean;
  /** Captured data from the confirmation page */
  captured: SubmitFormCaptured;
  /** The saved Application record (for localStorage) */
  application: Application;
  /** Any errors encountered */
  errors: string[];
}

// ─── Constants ───────────────────────────────────────────────────────────────

/** CSS selectors to find the submit button (tried in order) */
const SUBMIT_SELECTORS = [
  'button[type="submit"]',
  'input[type="submit"]',
  'button:has-text("Submit")',
  'button:has-text("Apply")',
  'button:has-text("Send")',
  'button:has-text("Register")',
  'button:has-text("Next")',
  'button:has-text("Continue")',
  'button:has-text("Save")',
  'a[href*="submit"]',
  'button[class*="submit" i]',
  'input[class*="submit" i]',
  '[data-testid*="submit" i]',
  '[data-test*="submit" i]',
];

/** Patterns to detect an application/reference ID on the confirmation page */
const APP_ID_PATTERNS = [
  /(?:application|reference|registration|confirmation)\s*(?:no|number|id|#)\s*[:•]?\s*([A-Z0-9][-A-Z0-9]{3,20})/i,
  /(?:applied|submitted|registered)\s*(?:successfully|thank you).*?(?:id|number|ref)\s*[:•]?\s*([A-Z0-9][-A-Z0-9]{3,20})/i,
  /(?:tracking|job|application)\s*(?:id|#)\s*[:•]?\s*(\d{5,20})/i,
  /(?:ref|reference)\s*[:•]?\s*([A-Z0-9]{4,20})/i,
  /(?:ID|Id|id)\s*[:•]?\s*(\d{5,20})/,
  /(\b[A-Z]{2,5}[-]\d{4,10}\b)/,
];

/** Patterns to detect successful submission */
const SUCCESS_PATTERNS = [
  /thank\s*you/i,
  /submitted\s*successfully/i,
  /application\s*(?:has been|is)?\s*(?:submitted|received)/i,
  /confirmation/i,
  /success/i,
  /mubarak/i,
  /registered\s*successfully/i,
  /form\s*(?:has been)?\s*submitted/i,
];

// ─── Common field selectors (reused from playwrightFormFiller) ───────────────

const COMMON_TEXT_SELECTORS: Record<string, string[]> = {
  fullName: ['input[type="text"][name*="name" i]', 'input[id*="name" i]', 'input[autocomplete="name"]', 'input[placeholder*="name" i]'],
  email: ['input[type="email"]', 'input[name*="email" i]', 'input[autocomplete="email"]'],
  phone: ['input[type="tel"]', 'input[name*="phone" i]', 'input[name*="mobile" i]', 'input[autocomplete="tel"]'],
  address: ['textarea[name*="address" i]', 'input[name*="address" i]', 'input[autocomplete="street-address"]'],
  city: ['input[name*="city" i]', 'select[name*="city" i]', 'input[autocomplete="address-level2"]'],
  fatherName: ['input[name*="father" i]', 'input[id*="father" i]'],
  cnic: ['input[name*="cnic" i]', 'input[name*="nic" i]', 'input[id*="cnic" i]'],
  dob: ['input[type="date"]', 'input[name*="dob" i]', 'input[name*="birth" i]'],
};

const COMMON_FILE_SELECTORS: Record<string, string[]> = {
  resume: ['input[type="file"][name*="resume" i]', 'input[type="file"][name*="cv" i]', 'input[type="file"][accept*="pdf" i]', 'input[type="file"][accept*="doc" i]'],
  photo: ['input[type="file"][name*="photo" i]', 'input[type="file"][name*="picture" i]', 'input[type="file"][name*="image" i]', 'input[type="file"][accept*="image" i]'],
  document: ['input[type="file"]', 'input[type="file"][name*="doc" i]', 'input[type="file"][name*="upload" i]', 'input[type="file"][name*="file" i]'],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function findAndFillField(engine: BrowserEngine, field: PlaywrightFillField): Promise<boolean> {
  if (field.selector) {
    try {
      await engine.waitForSelector(field.selector, { state: "visible", timeout: 3000 });
      const tagName = await engine.evaluateWithArgs((sel: string) => {
        const el = document.querySelector(sel);
        return el?.tagName ?? "";
      }, field.selector);
      if (tagName === "SELECT") {
        await engine.evaluateWithArgs((args: { sel: string; val: string }) => {
          const el = document.querySelector(args.sel) as HTMLSelectElement;
          if (el) {
            if ([...el.options].some((o) => o.value === args.val)) {
              el.value = args.val;
            } else {
              for (const opt of el.options) {
                if (opt.text.toLowerCase().includes(args.val.toLowerCase())) { el.value = opt.value; break; }
              }
            }
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }, { sel: field.selector, val: field.value });
        return true;
      }
      await engine.type({ selector: field.selector, text: field.value, clearFirst: true, delay: 6 });
      return true;
    } catch { /* fall through */ }
  }
  const common = COMMON_TEXT_SELECTORS[field.name];
  if (common) {
    for (const sel of common) {
      try {
        await engine.waitForSelector(sel, { state: "visible", timeout: 2000 });
        await engine.type({ selector: sel, text: field.value, clearFirst: true, delay: 6 });
        return true;
      } catch { continue; }
    }
  }
  const nameSelectors = [`[name="${field.name}"]`, `[id="${field.name}"]`, `[name*="${field.name}" i]`, `[id*="${field.name}" i]`, `[placeholder*="${field.name}" i]`];
  for (const sel of nameSelectors) {
    try { await engine.waitForSelector(sel, { state: "visible", timeout: 1000 }); await engine.type({ selector: sel, text: field.value, clearFirst: true, delay: 6 }); return true; } catch { continue; }
  }
  return false;
}

async function uploadFileToInput(engine: BrowserEngine, filePath: string, preferred: string[], fallback: string[]): Promise<boolean> {
  for (const sel of [...preferred, ...fallback]) {
    try { await engine.waitForSelector(sel, { state: "visible", timeout: 2000 }); await engine.upload({ selector: sel, files: filePath }); return true; } catch { continue; }
  }
  return false;
}

// ─── Extract application ID from page text ───────────────────────────────────

function extractApplicationId(pageText: string): string | null {
  for (const pattern of APP_ID_PATTERNS) {
    const match = pageText.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

// ─── Detect success confirmation ─────────────────────────────────────────────

function detectSuccessConfirmation(pageText: string): boolean {
  return SUCCESS_PATTERNS.some((p) => p.test(pageText));
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN: Submit Form After Approval
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Submit the form after user approves.
 *
 * Only call this AFTER the user has reviewed and clicked "Approve" on the
 * ApprovalScreen. This function:
 *   1. Launches headless Chromium
 *   2. Navigates to the URL
 *   3. Fills all fields + uploads files
 *   4. Finds and clicks the Submit button
 *   5. Waits for confirmation page
 *   6. Captures confirmation text, application ID, confirmation screenshot
 *   7. Saves the application to localStorage database
 *   8. Returns the captured data + saved application record
 */
export async function submitFormAfterApproval(
  options: SubmitFormOptions,
): Promise<SubmitFormResult> {
  const { url, fields, files, pageTitle } = options;
  const errors: string[] = [];
  const engine = new BrowserEngine({
    headless: true,
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultTimeout: 15_000,
    navigationTimeout: 30_000,
  });

  try {
    // ── 1. Launch ──────────────────────────────────────────────────────
    await engine.launch();

    // ── 2. Navigate ────────────────────────────────────────────────────
    let navResult;
    try {
      navResult = await engine.navigate({ url, waitUntil: "networkidle", timeout: 25_000 });
    } catch (err) {
      await engine.close().catch(() => {});
      return buildFailureResult(url, `Navigation failed: ${err instanceof Error ? err.message : "Unknown error"}`, fields, errors);
    }

    // ── Cloudflare challenge check ──────────────────────────────────────
    const pageTitle = navResult.title;
    if (/just a moment/i.test(pageTitle) || /please wait/i.test(pageTitle) || /checking your browser/i.test(pageTitle)) {
      let resolved = false;
      for (let attempt = 1; attempt <= 5; attempt++) {
        await engine.wait(3000 * Math.pow(1.5, attempt - 1));
        try {
          const newTitle = await engine.getPageTitle();
          if (!/just a moment/i.test(newTitle) && !/please wait/i.test(newTitle) && !/checking your browser/i.test(newTitle)) {
            resolved = true;
            break;
          }
        } catch { /* ignore */ }
      }
      if (!resolved) {
        await engine.close().catch(() => {});
        errors.push("Cloudflare challenge detected - page blocked by browser verification");
        return buildFailureResult(url, "Cloudflare security challenge could not be bypassed automatically.", fields, errors);
      }
    }

    // ── 3. Fill fields ─────────────────────────────────────────────────
    const textFields = fields.filter((f) => f.type !== "file");
    const fileFields = fields.filter((f) => f.type === "file");

    for (const field of textFields) {
      if (!field.value?.trim()) continue;
      try {
        await findAndFillField(engine, field);
      } catch (err) {
        errors.push(`Field "${field.name}": ${err instanceof Error ? err.message : "fill failed"}`);
      }
    }

    // ── 4. Upload files ────────────────────────────────────────────────
    const filesOpts = files ?? {};

    if (filesOpts.resume) {
      const resumeSels = fileFields.filter((f) => f.name.toLowerCase().includes("resume") || f.name.toLowerCase().includes("cv")).map((f) => f.selector);
      const ok = await uploadFileToInput(engine, filesOpts.resume, resumeSels, COMMON_FILE_SELECTORS.resume);
      if (!ok) errors.push("Resume upload failed");
    }
    if (filesOpts.photo) {
      const photoSels = fileFields.filter((f) => f.name.toLowerCase().includes("photo") || f.name.toLowerCase().includes("picture")).map((f) => f.selector);
      const ok = await uploadFileToInput(engine, filesOpts.photo, photoSels, COMMON_FILE_SELECTORS.photo);
      if (!ok) errors.push("Photo upload failed");
    }
    if (filesOpts.documents?.length) {
      const docSels = fileFields.filter((f) => !f.name.toLowerCase().includes("resume") && !f.name.toLowerCase().includes("cv") && !f.name.toLowerCase().includes("photo")).map((f) => f.selector);
      const selectors = docSels.length > 0 ? docSels : COMMON_FILE_SELECTORS.document;
      let uploaded = false;
      for (const sel of selectors) {
        try {
          await engine.waitForSelector(sel, { state: "visible", timeout: 2000 });
          await engine.upload({ selector: sel, files: filesOpts.documents });
          uploaded = true;
          break;
        } catch { continue; }
      }
      if (!uploaded) errors.push("Documents upload failed");
    }

    // ── 5. Scroll to bottom so submit button is visible ────────────────
    try { await engine.scroll({ toBottom: true, behavior: "instant" }); } catch {}
    await engine.wait(300);

    // ── 6. Find and click Submit button ────────────────────────────────
    let submitClicked = false;
    let submitButtonText = "";

    for (const sel of SUBMIT_SELECTORS) {
      try {
        // Check if the element exists and is visible
        await engine.waitForSelector(sel, { state: "visible", timeout: 2000 });

        // Get the button text for logging
        const textResult = await engine.extract({ selector: sel });
        submitButtonText = textResult.content?.trim() || sel;

        // Scroll the button into view
        try { await engine.scroll({ selector: sel, behavior: "instant" }); } catch {}
        await engine.wait(200);

        // Click and wait for navigation (the form submission)
        await engine.click({
          selector: sel,
          waitForNavigation: "networkidle",
          timeout: 25_000,
        });

        submitClicked = true;
        break;
      } catch {
        continue;
      }
    }

    if (!submitClicked) {
      await engine.close().catch(() => {});
      return buildFailureResult(url, "Submit button not found on page", fields, errors);
    }

    // ── 7. Wait for confirmation page to settle ────────────────────────
    await engine.wait(1000);

    // ── 8. Capture confirmation data ───────────────────────────────────
    let pageText = "";
    let confirmationUrl = "";

    try {
      const extractResult = await engine.extract();
      pageText = extractResult.content || "";
      confirmationUrl = extractResult.url;
    } catch (err) {
      errors.push(`Confirmation text extraction: ${err instanceof Error ? err.message : "failed"}`);
    }

    // Detect if submission was successful
    const isConfirmed = detectSuccessConfirmation(pageText) || confirmationUrl !== url;

    // Extract application ID
    const applicationId = extractApplicationId(pageText);

    // ── 9. Take confirmation screenshot ────────────────────────────────
    let confirmationScreenshotPath: string | null = null;
    try {
      const screenshotResult: ScreenshotResult = await engine.screenshot({
        fullPage: true,
        type: "png",
      });
      confirmationScreenshotPath = screenshotResult.filePath;
    } catch (err) {
      errors.push(`Confirmation screenshot: ${err instanceof Error ? err.message : "failed"}`);
    }

    // ── 10. Close browser ──────────────────────────────────────────────
    await engine.close().catch(() => {});

    // ── 11. Build application record (returned to frontend for localStorage save) ──
    const appId = `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fieldRecord: Record<string, string> = {};
    for (const f of fields) {
      if (f.value?.trim()) fieldRecord[f.name] = f.value;
    }

    const appStatus: AppStatus = isConfirmed ? "Applied" : "Ready";
    const now = new Date().toISOString();

    const application: Application = {
      id: appId,
      title: pageTitle || navResult?.title || "Form Application",
      company: new URL(url).hostname.replace("www.", ""),
      url,
      appliedAt: now,
      status: appStatus,
      referenceNumber: applicationId ?? undefined,
      fields: fieldRecord,
      appliedOnSite: true,
    };

    // ── 12. Return result (frontend will save to localStorage) ─────────
    return {
      success: isConfirmed,
      submitted: true,
      captured: {
        confirmationText: pageText.slice(0, 500),
        applicationId,
        confirmationScreenshotPath,
      },
      application,
      errors,
    };
  } catch (err) {
    // Fatal error
    await engine.close().catch(() => {});
    return buildFailureResult(url, `Fatal: ${err instanceof Error ? err.message : "Unknown error"}`, fields, errors);
  }
}

// ─── Helper: build failure result ────────────────────────────────────────────

function buildFailureResult(
  url: string,
  message: string,
  fields: PlaywrightFillField[],
  errors: string[],
): SubmitFormResult {
  errors.push(message);

  const fieldRecord: Record<string, string> = {};
  for (const f of fields) {
    if (f.value?.trim()) fieldRecord[f.name] = f.value;
  }

  const fallbackApp: Application = {
    id: `app-failed-${Date.now()}`,
    title: "Failed Application",
    company: new URL(url).hostname.replace("www.", ""),
    url,
    appliedAt: new Date().toISOString(),
    status: "Ready",
    fields: fieldRecord,
    appliedOnSite: false,
  };

  return {
    success: false,
    submitted: false,
    captured: {
      confirmationText: "",
      applicationId: null,
      confirmationScreenshotPath: null,
    },
    application: fallbackApp,
    errors,
  };
}
