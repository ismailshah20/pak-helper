/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/submit
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Phase 9: Secure Final Submission Engine
 *
 * Submits the form ONLY after explicit user approval.
 *
 * Request:
 *   POST /api/submit
 *   Content-Type: application/json
 *   {
 *     "reviewId": "review-xxxxx",
 *     "userConfirmed": true,
 *     "userId": "optional-uuid-for-db"
 *   }
 *
 * Response:
 *   {
 *     "success": true,
 *     "applicationId": "12345",
 *     "confirmationMessage": "Thank you! Your application has been submitted...",
 *     "screenshot": "/screenshots/confirmation-xxx.png",
 *     "submittedAt": "2026-07-08T12:00:00.000Z",
 *     "status": "Applied",
 *     "referenceNumber": "REF-2026-00123",
 *     "trackingNumber": null,
 *     "submittedUrl": "https://example.com/confirmation",
 *     "wasDuplicate": false,
 *     "application": { ... },
 *     "errors": [],
 *     "durationMs": 18342
 *   }
 *
 * Safety guarantees:
 *   - Will NOT submit without userConfirmed: true
 *   - Will NOT submit unless review status is "approved"
 *   - Detects and rejects duplicate submissions
 *   - Retries on transient failures
 *   - Saves application to localStorage + Prisma
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { secureSubmit } from "@/lib/submission-engine";
import type { SubmissionInput, SubmissionResult } from "@/lib/submission-engine";
import { logger } from "@/lib/logger";

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/submit
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { reviewId, userConfirmed, userId } = body;

    // ── Validate ─────────────────────────────────────────────────────────────
    if (!reviewId || typeof reviewId !== "string") {
      return NextResponse.json(
        { success: false, error: "reviewId (string) is required" },
        { status: 400 },
      );
    }

    // userConfirmed must be strictly true
    if (userConfirmed !== true) {
      return NextResponse.json(
        {
          success: false,
          error: "userConfirmed must be true to proceed with submission. " +
                 "User must explicitly confirm.",
        },
        { status: 400 },
      );
    }

    // ── Execute secure submission ────────────────────────────────────────────
    const input: SubmissionInput = {
      reviewId: reviewId.trim(),
      userConfirmed: true,
      userId: typeof userId === "string" ? userId : undefined,
    };

    const result: SubmissionResult = await secureSubmit(input);

    // ── Map response ─────────────────────────────────────────────────────────
    if (result.success) {
      return NextResponse.json({
        success: true,
        applicationId: result.applicationId,
        confirmationMessage: result.confirmationMessage.slice(0, 500),
        screenshot: result.screenshot,
        submittedAt: result.submittedAt,
        status: result.status,
        referenceNumber: result.referenceNumber,
        trackingNumber: result.trackingNumber,
        submittedUrl: result.submittedUrl,
        wasDuplicate: result.wasDuplicate,
        application: result.application,
        errors: result.errors.slice(0, 10),
        durationMs: result.durationMs,
      });
    }

    // ── Partial or failed ────────────────────────────────────────────────────
    return NextResponse.json({
      success: false,
      applicationId: result.applicationId,
      confirmationMessage: result.confirmationMessage.slice(0, 500),
      screenshot: result.screenshot,
      submittedAt: result.submittedAt,
      status: result.status,
      referenceNumber: result.referenceNumber,
      trackingNumber: result.trackingNumber,
      submittedUrl: result.submittedUrl,
      wasDuplicate: result.wasDuplicate,
      application: result.application,
      errors: result.errors.slice(0, 10),
      durationMs: result.durationMs,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/submit] Error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        applicationId: null,
        confirmationMessage: "",
        screenshot: null,
        submittedAt: new Date().toISOString(),
        status: "Ready",
        referenceNumber: null,
        trackingNumber: null,
        submittedUrl: "",
        wasDuplicate: false,
        application: null,
        errors: [errMsg],
        durationMs: 0,
      },
      { status: 500 },
    );
  }
}

/**
 * GET /api/submit — return endpoint info.
 */
export async function GET() {
  return NextResponse.json({
    name: "PakHelper Secure Final Submission Engine",
    endpoint: "POST /api/submit",
    description:
      "Phase 9: Secure Final Submission Engine. Submits a form ONLY after " +
      "explicit user approval (review status must be 'approved'). " +
      "Detects duplicates, captures confirmation details, and persists to database.",
    request: {
      reviewId: "string (required) — ID of the approved review session",
      userConfirmed: "boolean (required, must be true) — explicit user confirmation",
      userId: "string (optional) — user ID for Prisma database persistence",
    },
    response: {
      success: "boolean",
      applicationId: "string | null — extracted application/confirmation ID",
      confirmationMessage: "string — raw confirmation page text (first 500 chars)",
      screenshot: "string | null — path to confirmation screenshot",
      submittedAt: "string — ISO timestamp of submission",
      status: "string — 'Applied' on success, 'Ready' on failure",
      referenceNumber: "string | null — extracted reference number",
      trackingNumber: "string | null — extracted tracking number",
      submittedUrl: "string — URL of the confirmation page",
      wasDuplicate: "boolean — true if this was already submitted",
      application: "object | null — the saved Application record",
      errors: "string[]",
      durationMs: "number",
    },
    safety_guarantees: [
      "NEVER submits without userConfirmed === true",
      "NEVER submits unless review status is 'approved'",
      "Detects and rejects duplicate submissions (status === 'submitted')",
      "Retries up to 2 times on transient failures",
      "Saves application to localStorage + Prisma database",
      "Full audit trail via activity log",
    ],
  });
}
