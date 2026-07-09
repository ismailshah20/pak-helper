/**
 * Playwright Form Filler — Automated form filling using the BrowserEngine.
 *
 * Flow:
 *   1. Launch Playwright browser via BrowserEngine
 *   2. Navigate to the target URL
 *   3. Fill detected form fields (text, email, tel, select, textarea)
 *   4. Upload Resume, Photo, and Documents to file inputs
 *   5. Take a full-page screenshot
 *   6. Close browser (DO NOT click Submit)
 *   7. Return detailed status
 *
 * Input:  URL, fields[] (from form-detector), files (resume, photo, docs paths), optional profile
 * Output: { success, fieldsFilled, fileUploads, screenshotPath, stoppedBeforeSubmit, ... }
 */

import { BrowserEngine } from "./browser";
import type { ScreenshotResult } from "./browser";

// ─── Types ───────────────────────────────────────────────────────────────────

/** A single form field to fill */
export interface PlaywrightFillField {
  /** Field name/key (e.g. "fullName", "email") */
  name: string;
  /** Value to fill */
  value: string;
  /** CSS selector from form-detector, or auto-detected */
  selector: string;
  /** Field type hint (optional — helps with auto-detection) */
  type?:
    | "text"
    | "email"
    | "tel"
    | "number"
    | "textarea"
    | "select"
    | "file"
    | "date"
    | "password";
}

/** File paths for uploads */
export interface PlaywrightFillFiles {
  /** Path to resume/CV file (PDF, DOC) */
  resume?: string;
  /** Path to photo file (JPG, PNG) */
  photo?: string;
  /** Paths to additional documents */
  documents?: string[];
}

/** User profile data (optional — for reference/logging) */
export interface PlaywrightUserProfile {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  profession?: string;
}

/** Status of file uploads */
export interface FileUploadStatus {
  resume: boolean;
  photo: boolean;
  documents: boolean;
  /** Number of doc files actually uploaded */
  documentsCount: number;
}

/** Final result of the form fill operation */
export interface PlaywrightFillResult {
  /** Overall success (true if at least some fields filled) */
  success: boolean;
  /** Final URL after navigation */
  url: string;
  /** Page title */
  title: string;
  /** Number of text fields successfully filled */
  fieldsFilled: number;
  /** Total number of text fields requested */
  fieldsTotal: number;
  /** File upload status per category */
  fileUploads: FileUploadStatus;
  /** Path to the saved screenshot (null if failed) */
  screenshotPath: string | null;
  /** Confirms we did NOT click submit */
  stoppedBeforeSubmit: true;
  /** Human-readable summary */
  message: string;
  /** Any errors encountered (non-fatal) */
  errors: string[];
}

// ─── Common field selectors (fallback when form-detector selectors don't work) ─

const COMMON_TEXT_SELECTORS: Record<string, string[]> = {
  fullName: [
    'input[type="text"][name*="name" i]',
    'input[id*="name" i]',
    'input[autocomplete="name"]',
    'input[placeholder*="name" i]',
  ],
  email: [
    'input[type="email"]',
    'input[name*="email" i]',
    'input[autocomplete="email"]',
  ],
  phone: [
    'input[type="tel"]',
    'input[name*="phone" i]',
    'input[name*="mobile" i]',
    'input[autocomplete="tel"]',
  ],
  address: [
    'textarea[name*="address" i]',
    'input[name*="address" i]',
    'input[autocomplete="street-address"]',
  ],
  city: [
    'input[name*="city" i]',
    'select[name*="city" i]',
    'input[autocomplete="address-level2"]',
  ],
  coverLetter: [
    "textarea",
    'textarea[name*="cover" i]',
    'textarea[name*="message" i]',
  ],
  fatherName: [
    'input[name*="father" i]',
    'input[id*="father" i]',
  ],
  cnic: [
    'input[name*="cnic" i]',
    'input[name*="nic" i]',
    'input[id*="cnic" i]',
  ],
  dob: [
    'input[type="date"]',
    'input[name*="dob" i]',
    'input[name*="birth" i]',
  ],
};

const COMMON_FILE_SELECTORS: Record<string, string[]> = {
  resume: [
    'input[type="file"][name*="resume" i]',
    'input[type="file"][name*="cv" i]',
    'input[type="file"][accept*="pdf" i]',
    'input[type="file"][accept*="doc" i]',
  ],
  photo: [
    'input[type="file"][name*="photo" i]',
    'input[type="file"][name*="picture" i]',
    'input[type="file"][name*="image" i]',
    'input[type="file"][accept*="image" i]',
  ],
  document: [
    'input[type="file"]',
    'input[type="file"][name*="doc" i]',
    'input[type="file"][name*="upload" i]',
    'input[type="file"][name*="file" i]',
  ],
};

// ─── Helper: find a field by key across multiple selector strategies ─────────

async function findAndFillField(
  engine: BrowserEngine,
  field: PlaywrightFillField,
): Promise<boolean> {
  // Strategy 1: Use the exact selector from form-detector
  if (field.selector) {
    try {
      // Check if the selector exists
      await engine.waitForSelector(field.selector, { state: "visible", timeout: 3000 });

      // Determine if it's a <select> dropdown (tagName is a property, not attribute)
      // Must use evaluateWithArgs — Playwright serializes the function,
      // closure variables like field.selector are NOT captured.
      const tagName = await engine.evaluateWithArgs(
        (sel: string) => {
          const el = document.querySelector(sel);
          return el?.tagName ?? "";
        },
        field.selector,
      );

      if (tagName === "SELECT") {
        // Select dropdown — use evaluate to set value
        await engine.evaluateWithArgs(
          (args: { sel: string; val: string }) => {
            const el = document.querySelector(args.sel) as HTMLSelectElement;
            if (el) {
              // Try by value first, then by text
              if ([...el.options].some((o) => o.value === args.val)) {
                el.value = args.val;
              } else {
                for (const opt of el.options) {
                  if (opt.text.toLowerCase().includes(args.val.toLowerCase())) {
                    el.value = opt.value;
                    break;
                  }
                }
              }
              el.dispatchEvent(new Event("change", { bubbles: true }));
            }
          },
          { sel: field.selector, val: field.value },
        );
        return true;
      }

      // Regular text/email/tel input or textarea
      await engine.type({
        selector: field.selector,
        text: field.value,
        clearFirst: true,
        delay: 8,
      });
      return true;
    } catch {
      // Fall through to strategy 2
    }
  }

  // Strategy 2: Try common selectors based on field name
  const commonSelectors = COMMON_TEXT_SELECTORS[field.name];
  if (commonSelectors) {
    for (const sel of commonSelectors) {
      try {
        await engine.waitForSelector(sel, { state: "visible", timeout: 2000 });
        await engine.type({
          selector: sel,
          text: field.value,
          clearFirst: true,
          delay: 8,
        });
        return true;
      } catch {
        continue;
      }
    }
  }

  // Strategy 3: Try matching by field.name as CSS name/id
  const nameSelectors = [
    `[name="${field.name}"]`,
    `[id="${field.name}"]`,
    `[name*="${field.name}" i]`,
    `[id*="${field.name}" i]`,
    `[placeholder*="${field.name}" i]`,
  ];
  for (const sel of nameSelectors) {
    try {
      await engine.waitForSelector(sel, { state: "visible", timeout: 1000 });
      await engine.type({
        selector: sel,
        text: field.value,
        clearFirst: true,
        delay: 8,
      });
      return true;
    } catch {
      continue;
    }
  }

  return false;
}

// ─── Helper: upload a file to the best matching file input ──────────────────

async function uploadFileToInput(
  engine: BrowserEngine,
  filePath: string,
  preferredSelectors: string[],
  fallbackSelectors: string[],
): Promise<boolean> {
  // Try preferred selectors first
  for (const sel of [...preferredSelectors, ...fallbackSelectors]) {
    try {
      await engine.waitForSelector(sel, { state: "visible", timeout: 2000 });
      await engine.upload({ selector: sel, files: filePath });
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

// ─── Main Function ───────────────────────────────────────────────────────────

/**
 * Fill a web form using Playwright automation.
 *
 * 1. Launches headless Chromium via BrowserEngine
 * 2. Navigates to the target URL
 * 3. Fills all provided text/number/email/select fields
 * 4. Uploads resume, photo, and documents to file inputs
 * 5. Takes a full-page screenshot
 * 6. Closes browser — DOES NOT submit the form
 * 7. Returns structured status report
 *
 * @param url     - The target webpage URL containing the form
 * @param fields  - Array of fields to fill (name, value, selector from form-detector)
 * @param files   - Optional file paths for resume, photo, and extra documents
 * @param profile - Optional user profile (for logging, not auto-fill)
 * @returns       - PlaywrightFillResult with fill/upload/screenshot status
 */
export async function fillFormWithPlaywright(
  url: string,
  fields: PlaywrightFillField[],
  files: PlaywrightFillFiles = {},
  _profile?: PlaywrightUserProfile,
): Promise<PlaywrightFillResult> {
  const errors: string[] = [];
  const engine = new BrowserEngine({
    headless: true,
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultTimeout: 15_000,
    navigationTimeout: 20_000,
  });

  try {
    // ── Step 1: Launch browser ─────────────────────────────────────────
    await engine.launch();

    // ── Step 2: Navigate to URL ────────────────────────────────────────
    let navResult;
    try {
      navResult = await engine.navigate({
        url,
        waitUntil: "networkidle",
        timeout: 20_000,
      });
    } catch (err) {
      await engine.close().catch(() => {});
      return {
        success: false,
        url,
        title: "",
        fieldsFilled: 0,
        fieldsTotal: fields.length,
        fileUploads: { resume: false, photo: false, documents: false, documentsCount: 0 },
        screenshotPath: null,
        stoppedBeforeSubmit: true,
        message: `Navigation failed: ${err instanceof Error ? err.message : "Unknown error"}`,
        errors: [`Navigation failed: ${err}`],
      };
    }

    const currentUrl = navResult.finalUrl;
    const pageTitle = navResult.title;

    // ── Cloudflare challenge check ──────────────────────────────────
    if (/just a moment/i.test(pageTitle) || /please wait/i.test(pageTitle) || /checking your browser/i.test(pageTitle)) {
      // Wait and retry up to 5 times for Cloudflare to resolve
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
        return {
          success: false,
          url: currentUrl,
          title: "Just a moment...",
          fieldsFilled: 0,
          fieldsTotal: fields.length,
          fileUploads: { resume: false, photo: false, documents: false, documentsCount: 0 },
          screenshotPath: null,
          stoppedBeforeSubmit: true,
          message: "Cloudflare security challenge could not be bypassed automatically.",
          errors: ["Cloudflare challenge detected - page blocked by browser verification"],
        };
      }
    }

    // ── Step 3: Fill form fields ───────────────────────────────────────
    // Separate text fields from file fields
    const textFields = fields.filter((f) => f.type !== "file");
    const fileFields = fields.filter((f) => f.type === "file");

    let fieldsFilled = 0;
    for (const field of textFields) {
      if (!field.value || !field.value.trim()) continue;
      try {
        const filled = await findAndFillField(engine, field);
        if (filled) fieldsFilled++;
      } catch (err) {
        errors.push(`Field "${field.name}": ${err instanceof Error ? err.message : "fill failed"}`);
      }
    }

    // ── Step 4: Upload files ───────────────────────────────────────────
    // 4a: Upload Resume
    let resumeUploaded = false;
    if (files.resume) {
      try {
        // Use file field selectors from fields first, then common patterns
        const resumeFieldSelectors = fileFields
          .filter((f) => f.name.toLowerCase().includes("resume") || f.name.toLowerCase().includes("cv"))
          .map((f) => f.selector);

        resumeUploaded = await uploadFileToInput(
          engine,
          files.resume,
          resumeFieldSelectors,
          COMMON_FILE_SELECTORS.resume,
        );
        if (!resumeUploaded) {
          errors.push(`Resume upload failed: no matching file input found for "${files.resume}"`);
        }
      } catch (err) {
        errors.push(`Resume upload error: ${err instanceof Error ? err.message : "unknown"}`);
      }
    }

    // 4b: Upload Photo
    let photoUploaded = false;
    if (files.photo) {
      try {
        const photoFieldSelectors = fileFields
          .filter((f) => f.name.toLowerCase().includes("photo") || f.name.toLowerCase().includes("picture"))
          .map((f) => f.selector);

        photoUploaded = await uploadFileToInput(
          engine,
          files.photo,
          photoFieldSelectors,
          COMMON_FILE_SELECTORS.photo,
        );
        if (!photoUploaded) {
          errors.push(`Photo upload failed: no matching file input found for "${files.photo}"`);
        }
      } catch (err) {
        errors.push(`Photo upload error: ${err instanceof Error ? err.message : "unknown"}`);
      }
    }

    // 4c: Upload Documents
    let documentsUploaded = false;
    let documentsCount = 0;
    if (files.documents && files.documents.length > 0) {
      try {
        // Collect all document file selectors
        const docFieldSelectors = fileFields
          .filter((f) =>
            !f.name.toLowerCase().includes("resume") &&
            !f.name.toLowerCase().includes("cv") &&
            !f.name.toLowerCase().includes("photo") &&
            !f.name.toLowerCase().includes("picture"),
          )
          .map((f) => f.selector);

        const docSelectors =
          docFieldSelectors.length > 0
            ? docFieldSelectors
            : COMMON_FILE_SELECTORS.document;

        // Try uploading to each matching input
        for (const sel of docSelectors) {
          try {
            await engine.waitForSelector(sel, { state: "visible", timeout: 2000 });

            // Upload ALL document files to this single input (multiple selection)
            await engine.upload({ selector: sel, files: files.documents });
            documentsCount = files.documents.length;
            documentsUploaded = true;
            break;
          } catch {
            continue;
          }
        }

        if (!documentsUploaded) {
          errors.push(`Documents upload failed: no matching file input found`);
        }
      } catch (err) {
        errors.push(`Documents upload error: ${err instanceof Error ? err.message : "unknown"}`);
      }
    }

    // ── Step 5: Take screenshot ────────────────────────────────────────
    let screenshotPath: string | null = null;
    try {
      // Wait a moment for any animations to settle
      await engine.wait(500);

      const screenshotResult: ScreenshotResult = await engine.screenshot({
        fullPage: true,
        type: "png",
      });
      screenshotPath = screenshotResult.filePath;
    } catch (err) {
      errors.push(`Screenshot failed: ${err instanceof Error ? err.message : "unknown"}`);
    }

    // ── Step 6: Close browser (NO SUBMIT) ──────────────────────────────
    await engine.close().catch(() => {});

    // ── Step 7: Return status ──────────────────────────────────────────
    const overallSuccess = fieldsFilled > 0 || resumeUploaded || photoUploaded || documentsUploaded;

    return {
      success: overallSuccess,
      url: currentUrl,
      title: pageTitle,
      fieldsFilled,
      fieldsTotal: textFields.length,
      fileUploads: {
        resume: resumeUploaded,
        photo: photoUploaded,
        documents: documentsUploaded,
        documentsCount,
      },
      screenshotPath,
      stoppedBeforeSubmit: true,
      message: buildSummaryMessage(fieldsFilled, textFields.length, {
        resume: resumeUploaded,
        photo: photoUploaded,
        documents: documentsUploaded,
        documentsCount,
      }),
      errors,
    };
  } catch (err) {
    // Fatal error — cleanup and return failure
    await engine.close().catch(() => {});
    return {
      success: false,
      url,
      title: "",
      fieldsFilled: 0,
      fieldsTotal: fields.length,
      fileUploads: { resume: false, photo: false, documents: false, documentsCount: 0 },
      screenshotPath: null,
      stoppedBeforeSubmit: true,
      message: `Form fill failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      errors: [`Fatal: ${err}`],
    };
  }
}

// ─── Helper: Build a human-readable summary ──────────────────────────────────

function buildSummaryMessage(
  fieldsFilled: number,
  fieldsTotal: number,
  uploads: { resume: boolean; photo: boolean; documents: boolean; documentsCount: number },
): string {
  const parts: string[] = [];

  if (fieldsFilled > 0) {
    parts.push(`${fieldsFilled}/${fieldsTotal} fields filled ✅`);
  } else if (fieldsTotal > 0) {
    parts.push(`0/${fieldsTotal} fields filled ❌`);
  }

  if (uploads.resume) parts.push("Resume uploaded ✅");
  if (uploads.photo) parts.push("Photo uploaded ✅");
  if (uploads.documents) {
    parts.push(`${uploads.documentsCount} document(s) uploaded ✅`);
  }

  parts.push("Stopped before Submit ⏸️");
  parts.push("Screenshot saved 📸");

  return parts.join(" · ");
}
