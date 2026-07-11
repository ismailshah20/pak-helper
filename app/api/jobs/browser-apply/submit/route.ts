/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/jobs/browser-apply/submit
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Submit the form AFTER user approval.
 *
 * Only call this AFTER the user has reviewed the filled form preview and
 * clicked "Approve". This endpoint:
 *   1. Launches Playwright browser via BrowserEngine
 *   2. Navigates to the job URL
 *   3. Fills all fields (text, email, tel, select, radio, checkbox, textarea)
 *   4. Uploads files
 *   5. Finds and clicks the Submit / Apply button
 *   6. Waits for the confirmation page
 *   7. Captures: Confirmation text, Application ID, Confirmation screenshot
 *   8. Closes browser
 *   9. Returns captured data + application record
 *
 * Request:
 *   {
 *     "jobUrl": "https://example.com/apply",
 *     "allFields": [{ "name": "fullName", "value": "Ali Khan", "type": "text" }],
 *     "files": { "resume": "data:application/pdf;base64,..." },
 *     "pageTitle": "Job Application - Example Corp"
 *   }
 *
 * Response:
 *   {
 *     "success": true,
 *     "applicationId": "APP-12345",
 *     "confirmationText": "Thank you! Your application has been submitted...",
 *     "screenshot": "screenshots/confirmation-xxx.png",
 *     "application": { ... Application record },
 *     "errors": []
 *   }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { submitFormAfterApproval } from "@/lib/playwrightSubmitter";
import type { PlaywrightFillField, PlaywrightFillFiles } from "@/lib/playwrightFormFiller";
import { saveBase64Files, cleanupTempFiles } from "@/lib/file-upload";
import type { LocalFilePaths } from "@/lib/file-upload";
import { secureSubmit } from "@/lib/submission-engine";
import type { SubmissionInput } from "@/lib/submission-engine";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  let tempFiles: LocalFilePaths | null = null;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { jobUrl, allFields, files: rawFiles, pageTitle, reviewId } = body;

    // ── DEBUG: Log the complete request body ────────────────────────────────
    logger.log("[/api/jobs/browser-apply/submit] Request body:", JSON.stringify(body, null, 2));
    logger.log("[/api/jobs/browser-apply/submit] Validation checks:", {
      hasJobUrl: typeof jobUrl === "string" && jobUrl.trim().length > 0,
      jobUrlValue: jobUrl,
      hasAllFields: Array.isArray(allFields),
      allFieldsLength: Array.isArray(allFields) ? allFields.length : 0,
      hasReviewId: typeof reviewId === "string" && reviewId.trim().length > 0,
      hasFiles: typeof rawFiles === "object" && rawFiles !== null,
      hasPageTitle: typeof pageTitle === "string" && pageTitle.trim().length > 0,
    });

    // ── If reviewId is provided, use the Submission Engine (Phase 9) ────────
    if (typeof reviewId === "string" && reviewId.trim().length > 0) {
      try {
        const submitInput: SubmissionInput = {
          reviewId: reviewId.trim(),
          userConfirmed: true,
        };
        const submitResult = await secureSubmit(submitInput);
        return NextResponse.json({
          success: submitResult.success,
          submitted: submitResult.status === "Applied",
          applicationId: submitResult.applicationId,
          confirmationText: submitResult.confirmationMessage.slice(0, 500),
          screenshot: submitResult.screenshot,
          application: submitResult.application,
          wasDuplicate: submitResult.wasDuplicate,
          errors: submitResult.errors.slice(0, 10),
        });
      } catch (secureErr) {
        const msg = secureErr instanceof Error ? secureErr.message : String(secureErr);
        logger.error("[Submit] secureSubmit failed:", msg);
        // Fall through to legacy path on error
      }
    }

    // ── Legacy path: direct submit with raw fields ───────────────────────────
    // ── Validate ─────────────────────────────────────────────────────────────
    if (!jobUrl || typeof jobUrl !== "string") {
      return NextResponse.json(
        { success: false, error: "jobUrl (string) is required" },
        { status: 400 },
      );
    }

    try { new URL(jobUrl); } catch {
      return NextResponse.json(
        { success: false, error: `Invalid jobUrl: "${jobUrl}"` },
        { status: 400 },
      );
    }

    // ── Build Playwright fill fields ─────────────────────────────────────────
    const fillFields: PlaywrightFillField[] = [];
    if (Array.isArray(allFields)) {
      for (const f of allFields) {
        if (typeof f.name === "string" && typeof f.value === "string" && f.value.trim()) {
          fillFields.push({
            name: f.name,
            value: f.value,
            selector: typeof f.selector === "string" ? f.selector : f.name,
            type: typeof f.type === "string" ? (f.type as PlaywrightFillField["type"]) : "text",
          });
        }
      }
    }

    if (fillFields.length === 0 && !reviewId) {
      return NextResponse.json(
        { success: false, error: "allFields (non-empty array of { name, value }) or reviewId is required" },
        { status: 400 },
      );
    }

    // ── Build files — handle both base64 data URLs and raw paths ─────────────
    const validatedFiles: PlaywrightFillFiles = {};
    if (rawFiles && typeof rawFiles === "object") {
      const f = rawFiles as Record<string, unknown>;

      // Check if these are base64 data URLs
      const isBase64 = typeof f.resume === "string" && (f.resume as string).startsWith("data:");
      const isBase64Photo = typeof f.photo === "string" && (f.photo as string).startsWith("data:");

      if (isBase64 || isBase64Photo) {
        // Decode base64 files to temp files
        const base64Map: Record<string, string | string[]> = {};
        if (typeof f.resume === "string") base64Map.resume = f.resume;
        if (typeof f.photo === "string") base64Map.photo = f.photo;
        if (typeof f.transcript === "string") base64Map.transcript = f.transcript;
        if (typeof f.coverLetter === "string") base64Map.coverLetter = f.coverLetter;
        if (Array.isArray(f.certificates)) base64Map.certificates = f.certificates.map(String);

        tempFiles = saveBase64Files(base64Map);
        if (tempFiles.resume) validatedFiles.resume = tempFiles.resume;
        if (tempFiles.photo) validatedFiles.photo = tempFiles.photo;
        if (tempFiles.documents) validatedFiles.documents = tempFiles.documents;
        if (tempFiles.certificates) {
          validatedFiles.documents = [...(validatedFiles.documents || []), ...tempFiles.certificates];
        }
      } else {
        // Already filesystem paths
        if (typeof f.resume === "string") validatedFiles.resume = f.resume;
        if (typeof f.photo === "string") validatedFiles.photo = f.photo;
        if (Array.isArray(f.documents)) validatedFiles.documents = f.documents.map(String);
        if (Array.isArray(f.certificates) && !validatedFiles.documents) {
          validatedFiles.documents = f.certificates.map(String);
        }
      }
    }

    // ── Submit via legacy path ───────────────────────────────────────────────
    const result = await submitFormAfterApproval({
      url: jobUrl,
      fields: fillFields,
      files: Object.keys(validatedFiles).length > 0 ? validatedFiles : undefined,
      pageTitle: typeof pageTitle === "string" ? pageTitle : undefined,
    });

    return NextResponse.json({
      success: result.success,
      submitted: result.submitted,
      applicationId: result.captured.applicationId,
      confirmationText: result.captured.confirmationText.slice(0, 500),
      screenshot: result.captured.confirmationScreenshotPath,
      application: result.application,
      errors: result.errors.slice(0, 10),
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/jobs/browser-apply/submit] Error:", errMsg);
    return NextResponse.json(
      {
        success: false,
        submitted: false,
        applicationId: null,
        confirmationText: "",
        screenshot: null,
        application: null,
        errors: [errMsg],
      },
      { status: 500 },
    );
  } finally {
    // Clean up temp files
    if (tempFiles) {
      try { cleanupTempFiles(tempFiles); } catch { /* non-fatal */ }
    }
  }
}
