/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/fill-form
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Phase 6: Intelligent Auto Form Filling
 *
 * Two modes:
 *
 * MODE 1 — Intelligent Auto Fill (new):
 *   Accepts detected form JSON, user profile, and file paths, then:
 *   1. Maps form fields → profile fields via field-mapper (fuzzy matching)
 *   2. Generates AI content for cover letters, statements, etc. via Gemini
 *   3. Launches Playwright → navigates → fills all field types → uploads files
 *   4. Validates every field after filling
 *   5. Takes a review-stage screenshot
 *   6. NEVER presses Submit — stops at review stage
 *   7. Returns: { success, filledFields, missingFields, uploadedFiles, screenshot }
 *
 *   Request:
 *     {
 *       "url": "https://example.com/apply",
 *       "mode": "intelligent",
 *       "detectedForm": { "success": true, "forms": [...], "standaloneFields": [...] },
 *       "userProfile": { "name": "...", "email": "...", ... },
 *       "files": { "resume": "/path/to/resume.pdf", "photo": "/path/to/photo.jpg" },
 *       "config": { "maxRetries": 3, "headless": true }
 *     }
 *
 *   Response (200):
 *     {
 *       "success": true,
 *       "filledFields": [{ "name": "fullName", "label": "Full Name", ... }],
 *       "missingFields": [{ "name": "fatherName", "reason": "no_profile_match", ... }],
 *       "uploadedFiles": [{ "fieldName": "resume", "success": true, ... }],
 *       "allFields": [...],
 *       "screenshot": "screenshots/screenshot-12345.png",
 *       "readyToSubmit": true,
 *       "finalUrl": "https://...",
 *       "pageTitle": "...",
 *       "message": "12 field(s) filled · 3 from profile · 2 AI-generated · 1 file(s) uploaded ✅",
 *       "errors": [],
 *       "durationMs": 15234
 *     }
 *
 * MODE 2 — Simple Validation (legacy):
 *   Validates a set of form fields and generates a reference number.
 *   Used by FormPreview component.
 *
 *   Request:
 *     { "formType": "NADRA CNIC", "fields": [...] }
 *
 *   Response:
 *     { "success": true, "status": "Ready", "referenceNumber": "NDR-12345-678" }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import {
  intelligentAutoFill,
  type FormFillInput,
  type FormFillerConfig,
  type UserProfileData,
  type FormFillerFiles,
  type DetectedFormResult,
} from "@/lib/form-filler";
import {
  validateFields,
  getFormStatus,
  generateReferenceNumber,
  FormField,
  FormType,
} from "@/lib/formFiller";
import { logger } from "@/lib/logger";

// ─── MODE 1: Intelligent Auto Fill ─────────────────────────────────────────────

async function handleIntelligentFill(body: Record<string, unknown>) {
  const {
    url,
    detectedForm,
    userProfile,
    files,
    config: rawConfig,
  } = body as {
    url?: string;
    detectedForm?: unknown;
    userProfile?: unknown;
    files?: Record<string, unknown>;
    config?: Record<string, unknown>;
  };

  // ── Validate URL ──────────────────────────────────────────────────────────
  if (!url || typeof url !== "string") {
    return NextResponse.json(
      { success: false, error: "url (string) is required for intelligent mode" },
      { status: 400 },
    );
  }

  // Auto-prepend https:// if no protocol
  const finalUrl = url.startsWith("http://") || url.startsWith("https://")
    ? url
    : `https://${url}`;

  try { new URL(finalUrl); } catch {
    return NextResponse.json(
      { success: false, error: `Invalid URL: "${url}"` },
      { status: 400 },
    );
  }

  // ── Validate detectedForm ─────────────────────────────────────────────────
  if (!detectedForm || typeof detectedForm !== "object") {
    return NextResponse.json(
      { success: false, error: "detectedForm (object from form-detector) is required" },
      { status: 400 },
    );
  }

  const form = detectedForm as Record<string, unknown>;
  if (!form.forms || !Array.isArray(form.forms)) {
    return NextResponse.json(
      { success: false, error: "detectedForm.forms array is required" },
      { status: 400 },
    );
  }

  // ── Validate userProfile ──────────────────────────────────────────────────
  if (!userProfile || typeof userProfile !== "object") {
    return NextResponse.json(
      { success: false, error: "userProfile (object) is required" },
      { status: 400 },
    );
  }

  // ── Validate files ────────────────────────────────────────────────────────
  const validatedFiles: FormFillerFiles = {};
  if (files && typeof files === "object") {
    const f = files as Record<string, unknown>;
    if (typeof f.resume === "string") validatedFiles.resume = f.resume;
    if (typeof f.photo === "string") validatedFiles.photo = f.photo;
    if (typeof f.transcript === "string") validatedFiles.transcript = f.transcript;
    if (typeof f.coverLetter === "string") validatedFiles.coverLetter = f.coverLetter;
    if (Array.isArray(f.certificates)) validatedFiles.certificates = f.certificates.map(String);
    if (Array.isArray(f.documents)) validatedFiles.documents = f.documents.map(String);
  }

  // ── Build config ──────────────────────────────────────────────────────────
  const validatedConfig: FormFillerConfig = {};
  if (rawConfig && typeof rawConfig === "object") {
    const c = rawConfig as Record<string, unknown>;
    if (typeof c.maxRetries === "number") validatedConfig.maxRetries = c.maxRetries;
    if (typeof c.retryBaseDelayMs === "number") validatedConfig.retryBaseDelayMs = c.retryBaseDelayMs;
    if (typeof c.actionTimeoutMs === "number") validatedConfig.actionTimeoutMs = c.actionTimeoutMs;
    if (typeof c.navigationTimeoutMs === "number") validatedConfig.navigationTimeoutMs = c.navigationTimeoutMs;
    if (typeof c.headless === "boolean") validatedConfig.headless = c.headless;
    if (typeof c.viewportWidth === "number") validatedConfig.viewportWidth = c.viewportWidth;
    if (typeof c.viewportHeight === "number") validatedConfig.viewportHeight = c.viewportHeight;
    if (typeof c.fieldMatchThreshold === "number") validatedConfig.fieldMatchThreshold = c.fieldMatchThreshold;
  }

  // ── Run intelligent auto-fill ─────────────────────────────────────────────
  try {
    const result = await intelligentAutoFill({
      url: finalUrl,
      detectedForm: detectedForm as DetectedFormResult,
      userProfile: userProfile as UserProfileData,
      files: validatedFiles,
      config: validatedConfig,
    });

    return NextResponse.json(result);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/fill-form] intelligentAutoFill failed:", errMsg);
    return NextResponse.json(
      {
        success: false,
        error: `Auto-fill failed: ${errMsg}`,
        filledFields: [],
        missingFields: [],
        uploadedFiles: [],
        allFields: [],
        screenshot: null,
        readyToSubmit: false,
        finalUrl,
        pageTitle: "",
        message: `Auto-fill failed: ${errMsg.slice(0, 100)}`,
        errors: [errMsg],
        durationMs: 0,
      },
      { status: 500 },
    );
  }
}

// ─── MODE 2: Simple Validation (Legacy) ────────────────────────────────────────

async function handleSimpleValidation(body: Record<string, unknown>) {
  const { formType, fields } = body as {
    formType?: FormType | "Unknown";
    fields?: FormField[];
  };

  if (!Array.isArray(fields)) {
    return NextResponse.json(
      { error: "Missing or invalid fields array" },
      { status: 400 },
    );
  }

  const errors = validateFields(fields);
  const status = getFormStatus(fields);

  if (errors.length > 0) {
    return NextResponse.json({
      success: false,
      status,
      errors,
      message: "Kuch fields adhuri hain. Pehle unhe complete karo.",
    });
  }

  const referenceNumber = generateReferenceNumber(formType ?? "Unknown");

  return NextResponse.json({
    success: true,
    status,
    referenceNumber,
    message: "Form submit ho gaya! ✅",
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/fill-form
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as Record<string, unknown>;
    const mode = body.mode as string | undefined;

    // Mode detection:
    // - Explicit "mode": "intelligent" → Mode 1
    // - Has "url" AND "detectedForm" → Mode 1 (auto-detect)
    // - Has "formType" AND "fields" → Mode 2 (legacy)
    // - Default: Mode 2 for backward compatibility

    const hasUrl = typeof body.url === "string" && body.url.trim().length > 0;
    const hasDetectedForm = body.detectedForm && typeof body.detectedForm === "object";
    const hasFormType = typeof body.formType === "string";
    const hasFields = Array.isArray(body.fields);

    if (mode === "intelligent" || (hasUrl && hasDetectedForm)) {
      return await handleIntelligentFill(body);
    } else if (hasFormType || hasFields) {
      return await handleSimpleValidation(body);
    } else {
      // Ambiguous — return helpful error
      return NextResponse.json(
        {
          success: false,
          error:
            "Unrecognized request format. For intelligent auto-fill, send " +
            '{ mode: "intelligent", url, detectedForm, userProfile, files }. ' +
            "For simple validation, send { formType, fields }.",
          hints: {
            intelligent_mode: {
              required: ["url", "detectedForm", "userProfile"],
              optional: ["files", "config"],
            },
            validation_mode: {
              required: ["formType", "fields"],
            },
          },
        },
        { status: 400 },
      );
    }
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/fill-form] Error:", errMsg);
    return NextResponse.json(
      {
        success: false,
        error: errMsg,
        filledFields: [],
        missingFields: [],
        uploadedFiles: [],
        allFields: [],
        screenshot: null,
        readyToSubmit: false,
        finalUrl: "",
        pageTitle: "",
        message: "Sorry, thoda masla aa gaya. Dobara try karo.",
        errors: [errMsg],
        durationMs: 0,
      },
      { status: 500 },
    );
  }
}

/**
 * Handle GET — return endpoint info.
 */
export async function GET() {
  return NextResponse.json({
    name: "PakHelper Intelligent Form Filling API",
    endpoint: "POST /api/fill-form",
    description:
      "Phase 6: Intelligent Auto Form Filling. Accepts detected form JSON, " +
      "user profile, and file paths, then uses Playwright + Gemini AI to " +
      "intelligently fill form fields, generate personalized content, upload files, " +
      "and capture a review screenshot. NEVER submits the form.",
    modes: {
      intelligent: {
        description: "Full intelligent auto-fill with browser automation + AI",
        required: ["url", "detectedForm", "userProfile"],
        optional: ["files", "config"],
        response: {
          success: "boolean",
          filledFields: "FilledField[] — fields successfully filled",
          missingFields: "MissingField[] — fields that need values",
          uploadedFiles: "UploadedFile[] — file upload results",
          screenshot: "string | null — path to review screenshot",
          readyToSubmit: "boolean — all required fields filled?",
          finalUrl: "string — URL after navigation",
          pageTitle: "string — page title",
          message: "string — human-readable summary",
          errors: "string[]",
          durationMs: "number",
        },
      },
      validation: {
        description: "Simple field validation and reference number generation (legacy)",
        required: ["formType", "fields"],
        response: {
          success: "boolean",
          status: "'Ready' | 'Partial' | 'Empty'",
          referenceNumber: "string",
          errors: "ValidationError[]",
        },
      },
    },
    supported_field_types: [
      "text, email, tel, number, date, url, password, textarea",
      "select (single & multi-select)",
      "radio buttons",
      "checkboxes",
      "file upload (resume, photo, certificates, transcript, cover letter, documents)",
      "hidden fields (only when safe — no CSRF/token fields)",
    ],
    ai_generatable_fields: [
      "Why should we hire you?",
      "Personal Statement",
      "Motivation Letter",
      "Cover Letter",
      "Career Objective",
      "Research Interest",
      "Project Description",
      "About Yourself / Introduction",
      "Additional Comments / Message",
    ],
    ai_models: {
      primary: "Gemini 2.5 Flash (free tier)",
      fallback: "OpenRouter (GPT-4o-mini)",
    },
    retry_policy: {
      max_retries: "3 (configurable)",
      strategy: "Exponential backoff with jitter",
      retry_on: "Timeout, network errors, navigation failures",
    },
    safety: {
      never_submits: true,
      stops_at_review: true,
      validates_after_fill: true,
    },
  });
}
