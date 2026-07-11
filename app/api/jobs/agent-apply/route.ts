/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/jobs/agent-apply
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Uses the autonomous AgentEngine to apply for a job.
 *
 * The AgentEngine orchestrates:
 *   - BrowserService (Playwright browser)
 *   - Form Detection (DOM inspection)
 *   - Field Mapping (fuzzy semantic matching)
 *   - Form Filler (intelligentAutoFill)
 *   - AI Reasoning (Gemini for decision making)
 *   - Website Intelligence (page classification)
 *
 * Flow (fully automatic):
 *   1. Launch headless Chromium
 *   2. Navigate to the job apply URL
 *   3. Extract page content + detect blockers (CAPTCHA, login, MFA, OTP)
 *   4. Detect all forms using Playwright DOM inspector
 *   5. Identify the main application form
 *   6. Map detected fields → user profile via field-mapper
 *   7. Generate AI answers for essay fields via Gemini
 *   8. Fill every supported field type
 *   9. Upload matching documents
 *   10. Continue through multi-step forms (AI detects Next/Continue buttons)
 *   11. Take full-page screenshot
 *   12. STOP — never click the final Submit button
 *   13. Return structured result with preview data
 *
 * Request:
 *   {
 *     "jobUrl": "https://example.com/apply",
 *     "fields": [{ "key": "fullName", "value": "Ali Khan" }],
 *     "profile": { "name": "Ali", "email": "ali@example.com", ... },
 *     "files": { "resume": "data:application/pdf;base64,...", ... }
 *   }
 *
 * Response:
 *   {
 *     "success": true,
 *     "summary": "...",
 *     "finalUrl": "https://...",
 *     "pageTitle": "...",
 *     "screenshots": ["..."],
 *     "lastScreenshot": "...",
 *     "needsUserApproval": true,
 *     "approvalMessage": "...",
 *     "formFillResult": { filledFields, missingFields, uploadedFiles, ... },
 *     "blockerDetected": null | { type: "captcha" | "login" | "mfa" | "otp", message: string },
 *     "errors": [],
 *     "durationMs": 12345
 *   }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { runAgentEngine } from "@/lib/agent-engine";
import type { AgentRunInput } from "@/lib/agent-engine";
import type { FormFillerFiles, UserProfileData } from "@/lib/form-filler";
import { saveBase64Files, cleanupTempFiles } from "@/lib/file-upload";
import type { LocalFilePaths } from "@/lib/file-upload";
import { createReviewSession } from "@/lib/review-engine";
import type { CreateReviewInput } from "@/lib/review-engine";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  const startTime = performance.now();
  let tempFiles: LocalFilePaths | null = null;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { jobUrl, fields, profile, files: rawFiles } = body;

    // ── Validate URL ─────────────────────────────────────────────────────────
    if (!jobUrl || typeof jobUrl !== "string") {
      return NextResponse.json(
        { success: false, error: "jobUrl (string) is required" },
        { status: 400 },
      );
    }
    try { new URL(jobUrl); } catch {
      return NextResponse.json(
        { success: false, error: "Invalid jobUrl" },
        { status: 400 },
      );
    }

    // ── Build user profile ───────────────────────────────────────────────────
    const userProfile: UserProfileData = {};
    if (profile && typeof profile === "object") {
      const p = profile as Record<string, unknown>;
      if (typeof p.name === "string") userProfile.name = p.name;
      if (typeof p.email === "string") userProfile.email = p.email;
      if (typeof p.phone === "string") userProfile.phone = p.phone;
      if (typeof p.city === "string") userProfile.city = p.city;
      if (typeof p.profession === "string") userProfile.profession = p.profession;
      if (typeof p.education === "string") userProfile.education = p.education;
      if (typeof p.experience === "string") userProfile.experience = p.experience;
      if (typeof p.skills === "string") userProfile.skills = p.skills;
    }

    // ── Build files — handle both base64 data URLs and raw paths ─────────────
    const formFiles: FormFillerFiles = {};
    if (rawFiles && typeof rawFiles === "object") {
      const f = rawFiles as Record<string, unknown>;

      // Check if these are base64 data URLs (starts with "data:")
      const isBase64 = typeof f.resume === "string" && f.resume.startsWith("data:");
      const isBase64Certs = Array.isArray(f.certificates) &&
        f.certificates.length > 0 &&
        typeof f.certificates[0] === "string" &&
        (f.certificates[0] as string).startsWith("data:");

      if (isBase64 || isBase64Certs) {
        // Decode base64 files to temp files
        const base64Map: Record<string, string | string[]> = {};
        if (typeof f.resume === "string") base64Map.resume = f.resume;
        if (typeof f.photo === "string") base64Map.photo = f.photo;
        if (typeof f.transcript === "string") base64Map.transcript = f.transcript;
        if (typeof f.coverLetter === "string") base64Map.coverLetter = f.coverLetter;
        if (Array.isArray(f.certificates)) base64Map.certificates = f.certificates.map(String);

        tempFiles = saveBase64Files(base64Map);
        if (tempFiles.resume) formFiles.resume = tempFiles.resume;
        if (tempFiles.photo) formFiles.photo = tempFiles.photo;
        if (tempFiles.transcript) formFiles.transcript = tempFiles.transcript;
        if (tempFiles.coverLetter) formFiles.coverLetter = tempFiles.coverLetter;
        if (tempFiles.certificates) formFiles.certificates = tempFiles.certificates;
        if (tempFiles.documents) formFiles.documents = tempFiles.documents;
      } else {
        // Already filesystem paths
        if (typeof f.resume === "string") formFiles.resume = f.resume;
        if (typeof f.photo === "string") formFiles.photo = f.photo;
        if (typeof f.transcript === "string") formFiles.transcript = f.transcript;
        if (typeof f.coverLetter === "string") formFiles.coverLetter = f.coverLetter;
        if (Array.isArray(f.certificates)) formFiles.certificates = f.certificates.map(String);
        if (Array.isArray(f.documents)) formFiles.documents = f.documents.map(String);
      }
    }

    // ── Build additional context from user's form fields ─────────────────────
    let contextSnippet = "";
    if (Array.isArray(fields)) {
      contextSnippet = fields
        .filter((f: Record<string, unknown>) => typeof f.key === "string")
        .map((f: Record<string, unknown>) => `${f.key}: ${f.value || ""}`)
        .join("\n");
    }

    // ── Build the goal for the agent ─────────────────────────────────────────
    const goal = `Apply for this job by filling the application form at ${jobUrl}. ` +
      `Navigate to the page, detect the form, fill all fields using the provided ` +
      `profile data, upload any available files, and advance through multi-step ` +
      `forms. STOP before clicking the final Submit button. ` +
      `If you detect a CAPTCHA, login wall, MFA, or OTP, pause and report it.`;

    // ── Run the AgentEngine ──────────────────────────────────────────────────
    const input: AgentRunInput = {
      goal,
      url: jobUrl,
      userProfile,
      files: formFiles,
      context: contextSnippet || undefined,
      config: {
        headless: true,
        maxIterations: 40,
        loopDetectionThreshold: 4,
        actionTimeoutMs: 15_000,
        navigationTimeoutMs: 30_000,
      },
    };

    const result = await runAgentEngine(input);

    // ── Extract blocker info from errors ─────────────────────────────────────
    let blockerDetected: { type: string; message: string } | null = null;
    for (const err of result.errors) {
      const lower = err.toLowerCase();
      if (lower.includes("captcha") || lower.includes("recaptcha") || lower.includes("hcaptcha")) {
        blockerDetected = { type: "captcha", message: "CAPTCHA detected on the job site. Please complete it manually." };
        break;
      }
      if (lower.includes("login") || lower.includes("sign in") || lower.includes("signin")) {
        blockerDetected = { type: "login", message: "Login required. Please sign in and then resume." };
        break;
      }
      if (lower.includes("mfa") || lower.includes("two factor") || lower.includes("2fa") || lower.includes("otp")) {
        blockerDetected = { type: "mfa", message: "MFA / OTP required. Please complete authentication and resume." };
        break;
      }
    }

    // ── Check for blocker patterns in page text ──────────────────────────────
    const lastAction = result.timeline?.slice(-1)?.[0];
    if (!blockerDetected && lastAction?.result?.output) {
      const out = lastAction.result.output;
      const lower = out.toLowerCase();
      if (/captcha|recaptcha|hcaptcha|verify.*human/i.test(lower)) {
        blockerDetected = { type: "captcha", message: "CAPTCHA detected. Please complete it manually." };
      } else if (/sign.?in|log.?in|create.*account|register/i.test(lower)) {
        blockerDetected = { type: "login", message: "Login required. Please sign in and resume." };
      } else if (/mfa|two.?factor|2fa|otp|verification.*code/i.test(lower)) {
        blockerDetected = { type: "mfa", message: "MFA / OTP required. Please complete authentication." };
      }
    }

    // ── Build final response ─────────────────────────────────────────────────
    const formFillResult = result.formFillResult as Record<string, unknown> | undefined;
    const lastScreenshot = result.screenshots?.slice(-1)?.[0] || null;

    // ── Create review session (Phase 8 integration) ────────────────────────
    let reviewId: string | undefined;
    let reviewFields: Array<{ name: string; label: string; value: string; type: string }> | undefined;
    try {
      const reviewInput: CreateReviewInput = {
        source: "agent_engine",
        url: jobUrl,
        pageTitle: result.pageTitle || undefined,
        organization: result.pageTitle?.split(/[-–—]|\|/)[0]?.trim() || undefined,
        opportunityTitle: result.pageTitle || undefined,
        agentRunResult: result,
        userProfile,
        files: formFiles,
        screenshots: result.screenshots || [],
      };
      const reviewSession = createReviewSession(reviewInput);
      reviewId = reviewSession.id;
      // Extract full field data from the review session so the client can
      // populate its fields state immediately instead of only getting an ID.
      reviewFields = reviewSession.fields.map((f) => ({
        name: f.name,
        label: f.label,
        value: f.value,
        type: f.type,
      }));
    } catch (reviewErr) {
      logger.error("[AgentApply] Failed to create review session:", reviewErr);
    }

    // If the agent engine form fill result lacks allFields but we have a
    // review session with field data, inject those fields so the client can
    // populate its fields state immediately instead of only getting a reviewId.
    const enrichedFormFillResult = (() => {
      const base = formFillResult || {};
      const hasAllFields = Array.isArray((base as Record<string, unknown>).allFields) &&
        ((base as Record<string, unknown>).allFields as unknown[]).length > 0;
      if (!hasAllFields && reviewFields && reviewFields.length > 0) {
        return { ...base, allFields: reviewFields };
      }
      return base;
    })();

    return NextResponse.json({
      success: result.success || result.needsUserApproval,
      summary: result.summary,
      approvalMessage: result.approvalMessage || undefined,
      needsUserApproval: result.needsUserApproval,
      finalUrl: result.finalUrl,
      pageTitle: result.pageTitle,
      screenshots: result.screenshots,
      lastScreenshot,
      formFillResult: Object.keys(enrichedFormFillResult).length > 0 ? enrichedFormFillResult : null,
      blockerDetected,
      reviewId,
      errors: result.errors,
      durationMs: result.durationMs,
      iterations: result.iterations,
      actions: result.actions?.length || 0,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/jobs/agent-apply] Error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        error: errMsg,
        summary: `Agent failed: ${errMsg.slice(0, 150)}`,
        finalUrl: "",
        pageTitle: "",
        screenshots: [],
        lastScreenshot: null,
        formFillResult: null,
        needsUserApproval: false,
        blockerDetected: null,
        errors: [errMsg],
        durationMs: Math.round(performance.now() - startTime),
        iterations: 0,
        actions: 0,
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

/**
 * GET /api/jobs/agent-apply — return endpoint info.
 */
export async function GET() {
  return NextResponse.json({
    name: "Job Agent-Apply API (AgentEngine)",
    endpoint: "POST /api/jobs/agent-apply",
    description:
      "Uses the autonomous AI AgentEngine to apply for jobs. " +
      "Orchestrates BrowserService, FormDetector, FieldMapper, FormFiller, " +
      "and Website Intelligence to fully automate job applications.",
    flow: [
      "1. Launch headless Chromium",
      "2. Navigate to apply URL",
      "3. Extract page info + detect blockers (CAPTCHA/Login/MFA/OTP)",
      "4. Detect all forms via DOM inspection",
      "5. Map fields to user profile via fuzzy matching",
      "6. Generate AI answers for essay fields",
      "7. Fill all fields (text, select, radio, checkbox, textarea)",
      "8. Upload documents (resume, photo, certificates, transcript, cover letter)",
      "9. Advance through multi-step forms (Next/Continue detection)",
      "10. Take final screenshot",
      "11. STOP — never click Submit",
      "12. Ask for user approval",
    ],
    blocker_detection: {
      captcha: "Pauses agent, shows message, allows resume after user action",
      login: "Pauses agent, shows message, allows resume after user action",
      mfa: "Pauses agent, shows message, allows resume after user action",
      otp: "Pauses agent, shows message, allows resume after user action",
    },
    safety: {
      never_submits: true,
      stops_before_submit: true,
      needs_user_approval: true,
    },
  });
}
