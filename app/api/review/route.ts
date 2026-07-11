/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/review
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Phase 8: Human Approval & Review Center
 *
 * Handles review lifecycle actions:
 *   - approve  → Mark review as approved, generate final summary
 *   - submit   → After actual form submission, mark as submitted
 *   - draft    → Save as draft for later
 *   - cancel   → Cancel/reject the review
 *   - go_back  → Re-open a review for editing
 *   - edit     → Edit a field value
 *   - skip     → Skip/unskip a field
 *   - replace  → Replace an uploaded file
 *   - regenerate → Regenerate an AI answer
 *
 * Request:
 *   POST /api/review
 *   {
 *     "action": "approve|submit|draft|cancel|go_back|edit|skip|replace|regenerate",
 *     "reviewId": "review-xxxxx",
 *     // action-specific params:
 *     "fieldName": "applicant_name",
 *     "newValue": "Ali Khan",
 *     "filePath": "/path/to/new/file.pdf",
 *     ...
 *   }
 *
 * Response:
 *   {
 *     "success": true,
 *     "review": { ... full updated ReviewSession },
 *     "summary": "Review approved successfully",
 *     "dbId": "uuid-from-prisma" // if saved to DB
 *   }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getReviewById,
  getPendingReviews,
  getDraftReviews,
  getApprovedReviews,
  approveReview,
  saveDraft,
  cancelReview,
  goBack as goBackAction,
  editField,
  skipField,
  replaceFile,
  regenerateAIAnswer,
  markSubmitted,
} from "@/lib/review-engine";
import { logger } from "@/lib/logger";

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/review
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { action, reviewId } = body;

    // ── Validate ─────────────────────────────────────────────────────────────
    if (!reviewId || typeof reviewId !== "string") {
      return NextResponse.json(
        { success: false, error: "reviewId (string) is required" },
        { status: 400 },
      );
    }

    if (!action || typeof action !== "string") {
      return NextResponse.json(
        { success: false, error: "action (string) is required" },
        { status: 400 },
      );
    }

    const validActions = ["approve", "submit", "draft", "cancel", "go_back", "edit", "skip", "replace", "regenerate"];
    if (!validActions.includes(action)) {
      return NextResponse.json(
        { success: false, error: `Invalid action: "${action}". Must be one of: ${validActions.join(", ")}` },
        { status: 400 },
      );
    }

    // ── Get review session ──────────────────────────────────────────────────
    const session = getReviewById(reviewId);
    if (!session) {
      return NextResponse.json(
        { success: false, error: `Review not found: "${reviewId}"` },
        { status: 404 },
      );
    }

    // ── Execute action ─────────────────────────────────────────────────────
    let updatedSession;
    let summary = "";
    let dbId: string | undefined;

    switch (action) {
      case "approve": {
        updatedSession = approveReview(session);
        summary = "✅ Review approved! Generate final summary and prepare for submission.";

        // Save to database
        try {
          if (session.userId) {
            await prisma.activityLog.create({
              data: {
                userId: session.userId,
                action: "review_approved",
                category: "form",
                description: `Review approved for "${session.opportunityTitle}" at ${session.organization}`,
                metadata: JSON.stringify({
                  reviewId: session.id,
                  url: session.url,
                  title: session.opportunityTitle,
                  organization: session.organization,
                  fieldCount: session.fields.length,
                  filledCount: session.fields.filter((f) => f.value.trim().length > 0).length,
                  aiCount: session.aiAnswers.length,
                  fileCount: session.files.filter((f) => f.success).length,
                  confidenceScore: session.confidence.overall,
                  auditLogCount: session.auditLog.length,
                  screenshotCount: session.screenshots.length,
                  finalSummary: session.finalSummary?.slice(0, 200),
                }),
              },
            });
          }
        } catch (dbErr) {
          logger.error("[ReviewAPI] Failed to save approval to DB:", dbErr);
        }
        break;
      }

      case "submit": {
        dbId = typeof body.dbId === "string" ? body.dbId : undefined;
        updatedSession = markSubmitted(session, dbId);
        summary = "✅ Form submitted successfully!";

        // Save to database
        try {
          if (session.userId) {
            await prisma.activityLog.create({
              data: {
                userId: session.userId,
                action: "review_submitted",
                category: "form",
                description: `Form submitted for "${session.opportunityTitle}"`,
                metadata: JSON.stringify({
                  reviewId: session.id,
                  url: session.url,
                  dbId,
                  status: "submitted",
                }),
              },
            });
          }
        } catch (dbErr) {
          logger.error("[ReviewAPI] Failed to save submission to DB:", dbErr);
        }
        break;
      }

      case "draft": {
        updatedSession = saveDraft(session);
        summary = "💾 Review saved as draft.";
        break;
      }

      case "cancel": {
        updatedSession = cancelReview(session);
        summary = "❌ Review cancelled.";

        // Log cancellation to database
        try {
          if (session.userId) {
            await prisma.activityLog.create({
              data: {
                userId: session.userId,
                action: "review_cancelled",
                category: "form",
                description: `Review cancelled for "${session.opportunityTitle}"`,
                metadata: JSON.stringify({
                  reviewId: session.id,
                  url: session.url,
                  status: "cancelled",
                }),
              },
            });
          }
        } catch (dbErr) {
          logger.error("[ReviewAPI] Failed to save cancellation to DB:", dbErr);
        }
        break;
      }

      case "go_back": {
        updatedSession = goBackAction(session);
        summary = "🔙 Review re-opened for editing.";
        break;
      }

      case "edit": {
        const fieldName = body.fieldName as string | undefined;
        const newValue = body.newValue as string | undefined;

        if (!fieldName || newValue === undefined) {
          return NextResponse.json(
            { success: false, error: "edit action requires fieldName and newValue" },
            { status: 400 },
          );
        }

        updatedSession = editField(session, fieldName, String(newValue));
        summary = `✏️ Field "${fieldName}" updated.`;
        break;
      }

      case "skip": {
        const fieldName = body.fieldName as string | undefined;
        const skip = body.skip !== false; // default: true

        if (!fieldName) {
          return NextResponse.json(
            { success: false, error: "skip action requires fieldName" },
            { status: 400 },
          );
        }

        updatedSession = skipField(session, fieldName, skip);
        summary = skip ? `⏭️ Field "${fieldName}" skipped.` : `🔓 Field "${fieldName}" un-skipped.`;
        break;
      }

      case "replace": {
        const fieldName = body.fieldName as string | undefined;
        const filePath = body.filePath as string | undefined;
        const fileName = body.fileName as string | undefined;

        if (!fieldName || !filePath) {
          return NextResponse.json(
            { success: false, error: "replace action requires fieldName and filePath" },
            { status: 400 },
          );
        }

        updatedSession = replaceFile(session, fieldName, filePath, fileName || filePath.split(/[/\\]/).pop() || filePath);
        summary = `📎 File for "${fieldName}" replaced.`;
        break;
      }

      case "regenerate": {
        const fieldName = body.fieldName as string | undefined;

        if (!fieldName) {
          return NextResponse.json(
            { success: false, error: "regenerate action requires fieldName" },
            { status: 400 },
          );
        }

        updatedSession = await regenerateAIAnswer(session, fieldName);
        summary = `🔄 AI answer for "${fieldName}" regenerated.`;
        break;
      }

      default:
        return NextResponse.json(
          { success: false, error: `Unhandled action: "${action}"` },
          { status: 500 },
        );
    }

    return NextResponse.json({
      success: true,
      review: updatedSession,
      summary,
      dbId,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/review] Error:", errMsg);

    return NextResponse.json(
      { success: false, error: errMsg },
      { status: 500 },
    );
  }
}

/**
 * GET /api/review — return endpoint info or list reviews.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const list = searchParams.get("list");

  if (id) {
    const session = getReviewById(id);
    if (!session) {
      return NextResponse.json(
        { success: false, error: `Review not found: "${id}"` },
        { status: 404 },
      );
    }
    return NextResponse.json({ success: true, review: session });
  }

  if (list === "pending" || list === "draft" || list === "approved") {
    const sessions = list === "pending" ? getPendingReviews() : list === "draft" ? getDraftReviews() : getApprovedReviews();
    return NextResponse.json({ success: true, reviews: sessions });
  }

  return NextResponse.json({
    name: "PakHelper Review Center",
    endpoint: "POST /api/review",
    description: "Phase 8: Human Approval & Review Center. Manage review lifecycle: approve, submit, draft, cancel, go_back, edit, skip, replace, regenerate.",
    actions: [
      { action: "approve", params: { reviewId: "string" } },
      { action: "submit", params: { reviewId: "string", dbId: "string (optional)" } },
      { action: "draft", params: { reviewId: "string" } },
      { action: "cancel", params: { reviewId: "string" } },
      { action: "go_back", params: { reviewId: "string" } },
      { action: "edit", params: { reviewId: "string", fieldName: "string", newValue: "string" } },
      { action: "skip", params: { reviewId: "string", fieldName: "string", skip: "boolean (default: true)" } },
      { action: "replace", params: { reviewId: "string", fieldName: "string", filePath: "string", fileName: "string (optional)" } },
      { action: "regenerate", params: { reviewId: "string", fieldName: "string" } },
    ],
    get_endpoints: [
      { path: "/api/review?id=review-xxx", description: "Get a specific review" },
      { path: "/api/review?list=pending|draft|approved", description: "List reviews by status" },
    ],
  });
}
