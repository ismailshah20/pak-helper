/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/jobs/auto-fill
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Automatically fills a job application form on the original website using
 * Playwright browser automation.
 *
 * Flow:
 *   1. Launch headless Chromium via BrowserEngine
 *   2. Navigate to the Apply URL
 *   3. Detect all forms using DOM inspection
 *   4. Map detected fields → user profile / provided values
 *   5. Generate AI answers for essay fields (cover letter, statement, etc.)
 *   6. Fill every supported field (text, email, tel, select, radio, checkbox)
 *   7. Upload matching documents (resume, photo, certificates)
 *   8. Continue through multi-step forms
 *   9. Take a full-page screenshot
 *   10. Stop — never click Submit
 *   11. Return structured result for review + approval
 *
 * Request:
 *   {
 *     "jobUrl": "https://example.com/apply",
 *     "fields": [{ "key": "fullName", "value": "Ali Khan" }],
 *     "profile": { "name": "Ali", "email": "ali@example.com", ... },
 *     "files": { "resume": "/path/to/resume.pdf", ... },
 *     "config": { "headless": true }
 *   }
 *
 * Response:
 *   {
 *     "success": true,
 *     "filledUrl": "https://...",
 *     "message": "5 field(s) filled · 1 file(s) uploaded · Stopped before Submit ⏸️",
 *     "filledFields": [...],
 *     "missingFields": [...],
 *     "uploadedFiles": [...],
 *     "screenshotPath": "screenshots/screenshot-xxx.png",
 *     "allFields": [...],
 *     "readyToSubmit": true,
 *     "finalUrl": "https://...",
 *     "pageTitle": "...",
 *     "loginRequired": false,
 *     "captchaDetected": false
 *   }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { autoFillJobForm } from "@/lib/jobAutoFill";
import type { AutoFillField, AutoFillProfile, AutoFillFiles, AutoFillConfig } from "@/lib/jobAutoFill";
import { saveBase64Files, cleanupTempFiles } from "@/lib/file-upload";
import type { LocalFilePaths } from "@/lib/file-upload";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  let tempFiles: LocalFilePaths | null = null;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const { jobUrl, fields, profile, files, config } = body;

    // ── Validate URL ─────────────────────────────────────────────────────────
    if (!jobUrl || typeof jobUrl !== "string") {
      return NextResponse.json(
        { success: false, message: "jobUrl (string) is required" },
        { status: 400 },
      );
    }

    try {
      new URL(jobUrl);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid jobUrl" },
        { status: 400 },
      );
    }

    // ── Validate fields (optional — the new flow auto-detects fields) ────────
    const validatedFields: AutoFillField[] = [];
    if (Array.isArray(fields)) {
      for (const f of fields) {
        if (typeof f.key === "string") {
          validatedFields.push({
            key: f.key,
            value: typeof f.value === "string" ? f.value : "",
            selector: typeof f.selector === "string" ? f.selector : undefined,
          });
        }
      }
    }

    // ── Validate profile (optional) ──────────────────────────────────────────
    const validatedProfile: AutoFillProfile = {};
    if (profile && typeof profile === "object") {
      const p = profile as Record<string, unknown>;
      if (typeof p.name === "string") validatedProfile.name = p.name;
      if (typeof p.email === "string") validatedProfile.email = p.email;
      if (typeof p.phone === "string") validatedProfile.phone = p.phone;
      if (typeof p.city === "string") validatedProfile.city = p.city;
      if (typeof p.profession === "string") validatedProfile.profession = p.profession;
      if (typeof p.education === "string") validatedProfile.education = p.education;
      if (typeof p.experience === "string") validatedProfile.experience = p.experience;
      if (typeof p.skills === "string") validatedProfile.skills = p.skills;
    }

    // ── Validate files (optional) — handle both base64 and file paths ──
    const validatedFiles: AutoFillFiles = {};
    if (files && typeof files === "object") {
      const f = files as Record<string, unknown>;

      // Check if these are base64 data URLs
      const isBase64 = typeof f.resume === "string" && (f.resume as string).startsWith("data:");

      if (isBase64) {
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
        if (tempFiles.transcript) validatedFiles.transcript = tempFiles.transcript;
        if (tempFiles.coverLetter) validatedFiles.coverLetter = tempFiles.coverLetter;
        if (tempFiles.certificates) validatedFiles.certificates = tempFiles.certificates;
        if (tempFiles.documents) validatedFiles.documents = tempFiles.documents;
      } else {
        // Already filesystem paths
        if (typeof f.resume === "string") validatedFiles.resume = f.resume;
        if (typeof f.photo === "string") validatedFiles.photo = f.photo;
        if (typeof f.transcript === "string") validatedFiles.transcript = f.transcript;
        if (typeof f.coverLetter === "string") validatedFiles.coverLetter = f.coverLetter;
        if (Array.isArray(f.certificates)) validatedFiles.certificates = f.certificates.map(String);
        if (Array.isArray(f.documents)) validatedFiles.documents = f.documents.map(String);
      }
    }

    // ── Validate config (optional) ───────────────────────────────────────────
    const validatedConfig: AutoFillConfig = {};
    if (config && typeof config === "object") {
      const c = config as Record<string, unknown>;
      if (typeof c.headless === "boolean") validatedConfig.headless = c.headless;
      if (typeof c.viewportWidth === "number") validatedConfig.viewportWidth = c.viewportWidth;
      if (typeof c.viewportHeight === "number") validatedConfig.viewportHeight = c.viewportHeight;
      if (typeof c.actionTimeoutMs === "number") validatedConfig.actionTimeoutMs = c.actionTimeoutMs;
      if (typeof c.navigationTimeoutMs === "number") validatedConfig.navigationTimeoutMs = c.navigationTimeoutMs;
      if (typeof c.fieldMatchThreshold === "number") validatedConfig.fieldMatchThreshold = c.fieldMatchThreshold;
    }

    // ── Run the auto-fill ────────────────────────────────────────────────────
    const result = await autoFillJobForm(
      jobUrl,
      validatedFields,
      validatedProfile,
      validatedFiles,
      validatedConfig,
    );

    return NextResponse.json(result);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/jobs/auto-fill] Error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        message: `Auto-fill failed: ${errMsg.slice(0, 100)}`,
        filledUrl: null,
        filledFields: [],
        missingFields: [],
        uploadedFiles: [],
        screenshotPath: null,
        allFields: [],
        readyToSubmit: false,
        finalUrl: "",
        pageTitle: "",
        loginRequired: false,
        captchaDetected: false,
      },
      { status: 500 },
    );
  } finally {
    if (tempFiles) {
      try { cleanupTempFiles(tempFiles); } catch { /* non-fatal */ }
    }
  }
}

/**
 * GET /api/jobs/auto-fill — return endpoint info.
 */
export async function GET() {
  return NextResponse.json({
    name: "Job Auto-Fill API (Phase 6+)",
    endpoint: "POST /api/jobs/auto-fill",
    description:
      "Automatically fills job application forms using Playwright browser automation. " +
      "Detects forms, maps fields to user profile, generates AI content, uploads files, " +
      "handles multi-step forms, and stops before Submit. Never asks user to manually open the site.",
    request: {
      jobUrl: "string (required) — URL of the job application page",
      fields: "Array<{ key: string, value: string, selector?: string }> (optional) — field values from form editor",
      profile: "object (optional) — user profile data for auto-filling",
      files: "object (optional) — file paths for uploads",
      config: "object (optional) — browser/config overrides",
    },
    response: {
      success: "boolean",
      filledUrl: "string | undefined",
      message: "string",
      filledFields: "FilledFieldInfo[]",
      missingFields: "MissingFieldInfo[]",
      uploadedFiles: "UploadedFileInfo[]",
      screenshotPath: "string | null",
      allFields: "Array<{ name, label, value, type }>",
      readyToSubmit: "boolean",
      finalUrl: "string",
      pageTitle: "string",
      loginRequired: "boolean",
      captchaDetected: "boolean",
    },
    safety: {
      never_submits: true,
      stops_before_submit: true,
      detects_blockers: true,
      takes_screenshot: true,
    },
  });
}
