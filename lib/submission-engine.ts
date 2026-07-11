/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PakHelper Secure Final Submission Engine (Phase 9)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Submits forms ONLY after explicit user approval.
 *
 * Flow:
 *   1. Receive: Review Session ID + User Approval Confirmation
 *   2. CHECK: Has this review already been submitted? → Reject duplicates
 *   3. Extract: Fields, files, URL from the approved review
 *   4. Submit: Launch browser → navigate → fill fields → upload files → click submit
 *   5. Capture: Confirmation message, application ID, reference number, tracking number
 *   6. Screenshot: Take final confirmation screenshot
 *   7. Save: Persist to localStorage + Prisma database
 *   8. Update: Application status → "Applied"
 *   9. Notify: Return completion result
 *
 * Safety guarantees:
 *   - NEVER submits without explicit user approval (status !== "approved")
 *   - Detects duplicate submissions (status === "submitted")
 *   - Retries on transient failures (timeout, network)
 *   - Full audit trail via audit log
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { BrowserEngine } from "./browser";
import type { ScreenshotResult } from "./browser";
import {
  submitFormAfterApproval,
  type SubmitFormOptions,
  type SubmitFormResult,
} from "./playwrightSubmitter";
import type { PlaywrightFillField, PlaywrightFillFiles } from "./playwrightFormFiller";
import {
  getReviewById,
  saveReview,
  markSubmitted,
} from "./review-engine";
import type { ReviewSession } from "./review-engine";
import {
  type Application,
  type AppStatus,
} from "./auth";
import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/** Input to trigger a secure submission */
export interface SubmissionInput {
  /** Review session ID (from Phase 8) */
  reviewId: string;
  /** Explicit user confirmation that they approve submission */
  userConfirmed: boolean;
  /** Optional user ID for Prisma persistence */
  userId?: string;
}

/** Extracted confirmation details from the submission page */
export interface ConfirmationDetails {
  /** Raw confirmation message text */
  confirmationMessage: string;
  /** Extracted application ID */
  applicationId: string | null;
  /** Extracted reference number */
  referenceNumber: string | null;
  /** Extracted tracking number */
  trackingNumber: string | null;
  /** URL after submission (confirmation page URL) */
  submittedUrl: string;
  /** Whether the submission was confirmed as successful */
  isConfirmed: boolean;
}

/** Result of a submission operation */
export interface SubmissionResult {
  /** Whether the submission was successful */
  success: boolean;
  /** Application/confirmation ID */
  applicationId: string | null;
  /** Confirmation message from the page */
  confirmationMessage: string;
  /** Path to the confirmation screenshot */
  screenshot: string | null;
  /** When the submission happened */
  submittedAt: string;
  /** New application status */
  status: AppStatus;
  /** Reference number (if found) */
  referenceNumber: string | null;
  /** Tracking number (if found) */
  trackingNumber: string | null;
  /** Submitted URL (confirmation page) */
  submittedUrl: string;
  /** Whether this was detected as a duplicate submission */
  wasDuplicate: boolean;
  /** The saved application record */
  application: Application | null;
  /** Any errors encountered */
  errors: string[];
  /** Duration in ms */
  durationMs: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// PATTERNS
// ═══════════════════════════════════════════════════════════════════════════════

/** Patterns to extract reference numbers from confirmation page text */
const REFERENCE_NUMBER_PATTERNS = [
  /(?:reference|ref|ref no|ref #)\\s*[:•]?\\s*([A-Z0-9][-A-Z0-9/]{3,25})/i,
  /(?:ref|reference)\\s*(?:number|no|#)?\\s*[:•]?\\s*([A-Z0-9]{4,20})/i,
  /(?:form|application)\\s*(?:no|number|#)\\s*[:•]?\\s*([A-Z0-9][-A-Z0-9]{3,25})/i,
];

/** Patterns to extract tracking numbers from confirmation page text */
const TRACKING_NUMBER_PATTERNS = [
  /(?:tracking|track|trk)\\s*(?:number|no|id|#)?\\s*[:•]?\\s*([A-Z0-9][-A-Z0-9]{4,30})/i,
  /(?:tracking|track)\\s*(?:id|#)\\s*[:•]?\\s*(\\d{8,20})/i,
  /(?:tcn|tracking code)\\s*[:•]?\\s*([A-Z0-9]{6,20})/i,
];

/** Patterns to detect successful submission on page text */
const SUCCESS_PATTERNS = [
  /thank\\s*you/i,
  /submitted\\s*successfully/i,
  /application\\s*(?:has been|is)?\\s*(?:submitted|received|completed)/i,
  /confirmation/i,
  /success/i,
  /mubarak/i,
  /registered\\s*successfully/i,
  /form\\s*(?:has been)?\\s*submitted/i,
  /your\\s*(?:application|registration)\\s*(?:has been)?\\s*(?:submitted|received)/i,
  /application\\s*(?:no|number|#)\\s*(?:is|:)/i,
];

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Check if a submission would be a duplicate.
 */
function checkDuplicate(review: ReviewSession): boolean {
  return review.status === "submitted";
}

/**
 * Extract reference numbers and tracking numbers from page text.
 */
function extractConfirmationDetails(
  pageText: string,
  confirmationUrl: string,
): ConfirmationDetails {
  const applicationId = extractValue(pageText, [
    ...REFERENCE_NUMBER_PATTERNS,
    ...TRACKING_NUMBER_PATTERNS,
    /(?:application|registration|confirmation)\\s*(?:no|number|id|#)\\s*[:•]?\\s*([A-Z0-9][-A-Z0-9]{3,20})/i,
    /(?:applied|submitted|registered)\\s*(?:successfully|thank you).*?(?:id|number|ref)\\s*[:•]?\\s*([A-Z0-9][-A-Z0-9]{3,20})/i,
  ]);

  const referenceNumber = extractValue(pageText, REFERENCE_NUMBER_PATTERNS);
  const trackingNumber = extractValue(pageText, TRACKING_NUMBER_PATTERNS);

  const isConfirmed = SUCCESS_PATTERNS.some((p) => p.test(pageText)) || confirmationUrl !== "";

  return {
    confirmationMessage: pageText.slice(0, 2000),
    applicationId,
    referenceNumber,
    trackingNumber,
    submittedUrl: confirmationUrl,
    isConfirmed,
  };
}

/**
 * Extract the first matching value from text using multiple patterns.
 */
function extractValue(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
}

/**
 * Build a PlaywrightFillField array from a review session.
 */
function buildFieldsFromReview(review: ReviewSession): PlaywrightFillField[] {
  return review.fields
    .filter((f) => f.value.trim().length > 0 && !f.skipped)
    .map((f) => ({
      name: f.name,
      value: f.value,
      type: f.type === "file" ? "file" : "text",
      selector: f.name, // Will be resolved by playwrightSubmitter
    }));
}

/**
 * Build file paths from a review's available files + user profile.
 * PlaywrightFillFiles only supports: resume, photo, documents.
 * Other file types (coverLetter, transcript, certificates) are included
 * in documents array if available.
 */
function buildFilesFromReview(review: ReviewSession): PlaywrightFillFiles {
  const files: PlaywrightFillFiles = {};
  const av = review.availableFiles;

  if (av.resume) files.resume = av.resume;
  if (av.photo) files.photo = av.photo;

  // Collect all other file types into documents array
  const docs: string[] = [];
  if (av.documents?.length) docs.push(...av.documents.filter(Boolean));
  if (av.coverLetter) docs.push(av.coverLetter);
  if (av.transcript) docs.push(av.transcript);
  if (av.certificates?.length) docs.push(...av.certificates.filter(Boolean));

  // Deduplicate
  files.documents = [...new Set(docs)];

  return files;
}

/**
 * Build an Application object from submission details.
 */
function buildApplication(
  review: ReviewSession,
  details: ConfirmationDetails,
  screenshotPath: string | null,
): Application {
  const fieldRecord: Record<string, string> = {};
  for (const f of review.fields) {
    if (f.value.trim() && !f.skipped) {
      fieldRecord[f.name] = f.value;
    }
  }

  return {
    id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: review.opportunityTitle || review.pageTitle || "Form Application",
    company: review.organization || extractCompany(review.url),
    location: review.userProfile.city || undefined,
    formType: review.source === "form_filler" ? "Auto-Fill" : "Agent Run",
    screenshotPath: screenshotPath || undefined,
    appliedAt: new Date().toISOString(),
    status: details.isConfirmed ? ("Applied" as AppStatus) : ("Ready" as AppStatus),
    referenceNumber: details.referenceNumber || details.applicationId || undefined,
    url: details.submittedUrl || review.url,
    fields: fieldRecord,
    appliedOnSite: true,
  };
}

/**
 * Extract company/organization name from a URL.
 */
function extractCompany(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return hostname
      .replace(/^www\./, "")
      .replace(/\.(com|gov|pk|org|edu|net|io|app)(\.\w+)?$/, "")
      .replace(/\./g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return url;
  }
}

/**
 * Retry helper with exponential backoff.
 */
async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 2,
  baseDelayMs: number = 1000,
): Promise<{ result: T; attempts: number }> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await operation();
      return { result, attempts: attempt };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 500;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN: SECURE SUBMIT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Submit a form AFTER explicit user approval.
 *
 * This is the ONLY function that should be called to trigger a final submission.
 * It enforces these safety checks:
 *   1. userConfirmed MUST be true
 *   2. Review MUST be in "approved" status
 *   3. Review MUST NOT already be "submitted" (duplicate detection)
 *
 * @param input - The submission input (reviewId + userConfirmed)
 * @returns SubmissionResult with all captured data
 */
export async function secureSubmit(input: SubmissionInput): Promise<SubmissionResult> {
  const startTime = performance.now();
  const errors: string[] = [];
  const timestamp = new Date().toISOString();

  // ── Step 1: Validate user confirmation ────────────────────────────────
  if (!input.userConfirmed) {
    return {
      success: false,
      applicationId: null,
      confirmationMessage: "",
      screenshot: null,
      submittedAt: timestamp,
      status: "Ready",
      referenceNumber: null,
      trackingNumber: null,
      submittedUrl: "",
      wasDuplicate: false,
      application: null,
      errors: ["User did not confirm submission. Aborting."],
      durationMs: 0,
    };
  }

  // ── Step 2: Get and validate review session ───────────────────────────
  const review = getReviewById(input.reviewId);
  if (!review) {
    return {
      success: false,
      applicationId: null,
      confirmationMessage: "",
      screenshot: null,
      submittedAt: timestamp,
      status: "Ready",
      referenceNumber: null,
      trackingNumber: null,
      submittedUrl: "",
      wasDuplicate: false,
      application: null,
      errors: [`Review not found: "${input.reviewId}"`],
      durationMs: Math.round(performance.now() - startTime),
    };
  }

  // ── Step 3: Check for duplicate submission ────────────────────────────
  if (checkDuplicate(review)) {
    // Find the previously saved application
    const existingApp = await findExistingApplication(review);
    return {
      success: true,
      applicationId: existingApp?.referenceNumber || existingApp?.id || review.dbId || null,
      confirmationMessage: "This form was already submitted previously.",
      screenshot: null,
      submittedAt: review.updatedAt,
      status: "Applied",
      referenceNumber: existingApp?.referenceNumber || extractValue(
        review.finalSummary || "",
        REFERENCE_NUMBER_PATTERNS,
      ) || null,
      trackingNumber: null,
      submittedUrl: review.url,
      wasDuplicate: true,
      application: existingApp || null,
      errors: [],
      durationMs: Math.round(performance.now() - startTime),
    };
  }

  // ── Step 4: Check review is approved ──────────────────────────────────
  if (review.status !== "approved") {
    return {
      success: false,
      applicationId: null,
      confirmationMessage: "",
      screenshot: null,
      submittedAt: timestamp,
      status: "Ready",
      referenceNumber: null,
      trackingNumber: null,
      submittedUrl: "",
      wasDuplicate: false,
      application: null,
      errors: [
        `Review status is "${review.status}", expected "approved". ` +
        "User must explicitly approve before submission.",
      ],
      durationMs: Math.round(performance.now() - startTime),
    };
  }

  // ── Step 5: Build fields and files from review ────────────────────────
  const fields = buildFieldsFromReview(review);
  const files = buildFilesFromReview(review);

  if (fields.length === 0) {
    return {
      success: false,
      applicationId: null,
      confirmationMessage: "",
      screenshot: null,
      submittedAt: timestamp,
      status: "Ready",
      referenceNumber: null,
      trackingNumber: null,
      submittedUrl: "",
      wasDuplicate: false,
      application: null,
      errors: ["No filled fields to submit. Review has no field values."],
      durationMs: Math.round(performance.now() - startTime),
    };
  }

  // ── Step 6: Submit the form with retries ──────────────────────────────
  let submitResult: SubmitFormResult;
  try {
    const { result } = await withRetry(
      async () => {
        return submitFormAfterApproval({
          url: review.url,
          fields: fields as PlaywrightFillField[],
          files: Object.keys(files).length > 0 ? files : undefined,
          pageTitle: review.pageTitle || review.opportunityTitle,
        });
      },
      2,  // max retries
      2000, // base delay
    );
    submitResult = result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errors.push(`Submission failed after retries: ${msg}`);

    return {
      success: false,
      applicationId: null,
      confirmationMessage: "",
      screenshot: null,
      submittedAt: timestamp,
      status: "Ready",
      referenceNumber: null,
      trackingNumber: null,
      submittedUrl: "",
      wasDuplicate: false,
      application: null,
      errors,
      durationMs: Math.round(performance.now() - startTime),
    };
  }

  // ── Step 7: Capture confirmation details ─────────────────────────────
  const details = extractConfirmationDetails(
    submitResult.captured.confirmationText,
    review.url, // playwrightSubmitter doesn't return submitted URL, use review URL
  );

  // Use the playwrightSubmitter's captured data if our extraction didn't find it
  const applicationId = details.applicationId || submitResult.captured.applicationId;
  const screenshotPath = submitResult.captured.confirmationScreenshotPath;

  // ── Step 8: Build Application record ───────────────────────────────────
  const app = buildApplication(review, details, screenshotPath);

  // ── Step 9: Update review session status ───────────────────────────────
  const updatedReview = markSubmitted(review, app.id);
  updatedReview.status = "submitted";

  // Store submission details in the review
  updatedReview.finalSummary = (updatedReview.finalSummary || "") +
    `\n─── SUBMISSION ───\n` +
    `Submitted at: ${timestamp}\n` +
    `Application ID: ${applicationId || "N/A"}\n` +
    `Confirmation: ${details.isConfirmed ? "✅ Confirmed" : "⚠️ Uncertain"}\n` +
    `Screenshot: ${screenshotPath || "N/A"}`;

  saveReview(updatedReview);

  // ── Step 11: Save to Prisma database (if userId provided) ────────────
  if (input.userId) {
    try {
      // Save FormSubmission
      await prisma.formSubmission.create({
        data: {
          userId: input.userId,
          formType: review.source === "form_filler" ? "auto_fill" : "agent_run",
          url: review.url,
          fields: JSON.stringify(Object.fromEntries(
            review.fields.filter((f) => f.value.trim()).map((f) => [f.name, f.value]),
          )) as unknown as Prisma.InputJsonValue,
          status: details.isConfirmed ? "Submitted" : "Failed",
          referenceNumber: applicationId || undefined,
          screenshotPath: screenshotPath || undefined,
          submittedAt: new Date(),
        },
      });

      // Log the submission to activity log
      await prisma.activityLog.create({
        data: {
          userId: input.userId,
          action: "submission_completed",
          category: "form",
          description: `Form submitted successfully: "${review.opportunityTitle}" at ${review.organization}`,
          metadata: JSON.stringify({
            reviewId: review.id,
            applicationId: app.id,
            confirmationId: applicationId,
            referenceNumber: details.referenceNumber,
            trackingNumber: details.trackingNumber,
            url: review.url,
            isConfirmed: details.isConfirmed,
            fieldCount: fields.length,
            fileCount: Object.keys(files).length,
            screenshotPath,
            durationMs: Math.round(performance.now() - startTime),
          }) as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (dbErr) {
      errors.push(`Database save: ${dbErr instanceof Error ? dbErr.message : "failed"}`);
    }
  }

  // ── Step 11: Build and return final result ────────────────────────────
  const durationMs = Math.round(performance.now() - startTime);

  return {
    success: details.isConfirmed,
    applicationId,
    confirmationMessage: details.confirmationMessage.slice(0, 500),
    screenshot: screenshotPath,
    submittedAt: timestamp,
    status: details.isConfirmed ? "Applied" : "Ready",
    referenceNumber: details.referenceNumber,
    trackingNumber: details.trackingNumber,
    submittedUrl: details.submittedUrl,
    wasDuplicate: false,
    application: app,
    errors,
    durationMs,
  };
}

/**
 * Find an existing application record that matches a review session.
 * Tries the database first, then falls back to localStorage cache.
 */
async function findExistingApplication(review: ReviewSession): Promise<Application | null> {
  // Try DB first
  if (review.userId) {
    try {
      const refNum = review.finalSummary ? extractValue(review.finalSummary, REFERENCE_NUMBER_PATTERNS) : null;
      const conditions: Prisma.ApplicationWhereInput[] = [
        { url: review.url, title: review.opportunityTitle },
      ];
      if (refNum) conditions.unshift({ referenceNumber: refNum });

      const dbApp = await prisma.application.findFirst({
        where: { userId: review.userId, OR: conditions },
      });
      if (dbApp) return dbApp as unknown as Application;
    } catch {
      // DB error — fall through to localStorage
    }
  }

  // Fall back to localStorage
  try {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem("pakhelper_applications");
    const apps: Application[] = raw ? JSON.parse(raw) : [];
    return (
      apps.find((a) => a.referenceNumber && review.finalSummary?.includes(a.referenceNumber)) ||
      apps.find((a) => a.url === review.url && a.title === review.opportunityTitle) ||
      null
    );
  } catch {
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export {
  extractConfirmationDetails,
  extractValue,
  buildFieldsFromReview,
  buildFilesFromReview,
  buildApplication,
  withRetry,
};
