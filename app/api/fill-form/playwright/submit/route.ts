/**
 * POST /api/fill-form/playwright/submit
 *
 * Submit the form after user approval.
 *
 * Only call this AFTER the user has reviewed and clicked "Approve" on the
 * ApprovalScreen. This submits the form, captures the confirmation page,
 * and saves the application to localStorage.
 *
 * Request body:
 *   { url, fields, files?, pageTitle? }
 *
 * Response:
 *   { success, submitted, captured: { confirmationText, applicationId, confirmationScreenshotPath },
 *     application, errors }
 */

import { NextRequest, NextResponse } from "next/server";
import {
  submitFormAfterApproval,
  type SubmitFormOptions,
  type SubmitFormResult,
} from "@/lib/playwrightSubmitter";
import type { PlaywrightFillField, PlaywrightFillFiles } from "@/lib/playwrightFormFiller";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      fields?: PlaywrightFillField[];
      files?: PlaywrightFillFiles;
      pageTitle?: string;
    };

    const { url, fields, files, pageTitle } = body;

    // ── Validate ────────────────────────────────────────────────────────────
    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: "url (string) is required" },
        { status: 400 },
      );
    }
    if (!Array.isArray(fields) || fields.length === 0) {
      return NextResponse.json(
        { success: false, error: "fields (non-empty array) is required" },
        { status: 400 },
      );
    }
    try { new URL(url); } catch {
      return NextResponse.json(
        { success: false, error: `Invalid URL: "${url}"` },
        { status: 400 },
      );
    }
    for (const field of fields) {
      if (!field.name || !field.selector) {
        return NextResponse.json(
          { success: false, error: "Each field must have name and selector" },
          { status: 400 },
        );
      }
    }

    // ── Run submitter ───────────────────────────────────────────────────────
    const options: SubmitFormOptions = { url, fields, files, pageTitle };
    const result: SubmitFormResult = await submitFormAfterApproval(options);

    // ── Map response (strip large confirmationText for wire) ────────────────
    return NextResponse.json({
      success: result.success,
      submitted: result.submitted,
      captured: {
        confirmationText: result.captured.confirmationText.slice(0, 500),
        applicationId: result.captured.applicationId,
        confirmationScreenshotPath: result.captured.confirmationScreenshotPath,
      },
      application: result.application,
      errors: result.errors.slice(0, 10),
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/fill-form/playwright/submit] Error:", errMsg);
    return NextResponse.json(
      {
        success: false,
        submitted: false,
        captured: { confirmationText: "", applicationId: null, confirmationScreenshotPath: null },
        application: null,
        errors: [errMsg],
      },
      { status: 500 },
    );
  }
}
