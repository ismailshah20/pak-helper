/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/detect-form
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Uses Playwright to inspect the live rendered DOM of any webpage and detect
 * every form, field, submit button, CAPTCHA, multi-step flow, and disabled
 * fields — returning structured JSON with full metadata.
 *
 * Request:
 *   { "url": "https://example.com/apply" }
 *
 * Optional params:
 *   { "url": "...", "headless": true, "waitForNetworkIdle": true }
 *
 * Success Response (200):
 *   {
 *     "success": true,
 *     "url": "https://...",
 *     "title": "...",
 *     "totalForms": 3,
 *     "totalFields": 24,
 *     "totalSubmitButtons": 3,
 *     "totalCaptchas": 0,
 *     "hasMultiStepForms": false,
 *     "forms": [
 *       {
 *         "index": 0,
 *         "action": "/submit",
 *         "method": "POST",
 *         "id": "application-form",
 *         "name": "",
 *         "hasFileUpload": true,
 *         "fieldCount": 12,
 *         "requiredCount": 5,
 *         "hasSubmitButton": true,
 *         "submitButtonText": "Submit Application",
 *         "isMultiStep": false,
 *         "stepCount": null,
 *         "stepIndicators": [],
 *         "hasCaptcha": false,
 *         "captchaType": null,
 *         "fields": [
 *           {
 *             "name": "fullName",
 *             "id": "name",
 *             "type": "text",
 *             "inputType": "text",
 *             "label": "Full Name",
 *             "required": true,
 *             "placeholder": "Enter your full name",
 *             "value": "",
 *             "options": [],
 *             "optionValues": [],
 *             "checked": false,
 *             "disabled": false,
 *             "readonly": false,
 *             "tagName": "input",
 *             "selector": "#name",
 *             "xpath": "/html/body/form/div[1]/input[1]",
 *             "autocomplete": "name",
 *             "ariaLabel": "",
 *             "ariaLabelledby": "",
 *             "ariaDescribedby": "",
 *             "maxLength": 100,
 *             "minLength": null,
 *             "min": null,
 *             "max": null,
 *             "step": null,
 *             "pattern": null,
 *             "accept": null,
 *             "inForm": true,
 *             "formIndex": 0,
 *             "stepIndex": null
 *           }
 *         ]
 *       }
 *     ],
 *     "standaloneFields": [],
 *     "summary": { "text": 5, "email": 1, "tel": 1, "select": 2, "file": 1, "checkbox": 1 },
 *     "pageLoadMs": 2340,
 *     "detectionDurationMs": 3120
 *   }
 *
 * Error Response (4xx / 5xx):
 *   { "success": false, "error": "...", "code": "..." }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { detectFormsWithPlaywright } from "@/lib/form-detector";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      headless?: boolean;
      waitForNetworkIdle?: boolean;
      viewportWidth?: number;
      viewportHeight?: number;
      navigationTimeout?: number;
    };

    const { url, headless, waitForNetworkIdle, viewportWidth, viewportHeight, navigationTimeout } = body;

    // ── Validate URL ────────────────────────────────────────────────────────
    if (!url || typeof url !== "string" || url.trim().length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "url (string) is required",
          code: "MISSING_URL",
          totalForms: 0,
          totalFields: 0,
          totalSubmitButtons: 0,
          totalCaptchas: 0,
          hasMultiStepForms: false,
          forms: [],
          standaloneFields: [],
          summary: {},
          pageLoadMs: 0,
          detectionDurationMs: 0,
        },
        { status: 400 },
      );
    }

    const trimmedUrl = url.trim();

    // Auto-prepend https:// if no protocol is present
    const finalUrl =
      trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://")
        ? trimmedUrl
        : `https://${trimmedUrl}`;

    // Validate URL format
    try {
      new URL(finalUrl);
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid URL: "${trimmedUrl}"`,
          code: "INVALID_URL",
          totalForms: 0,
          totalFields: 0,
          totalSubmitButtons: 0,
          totalCaptchas: 0,
          hasMultiStepForms: false,
          forms: [],
          standaloneFields: [],
          summary: {},
          pageLoadMs: 0,
          detectionDurationMs: 0,
        },
        { status: 400 },
      );
    }

    // ── Detect forms ────────────────────────────────────────────────────────
    const result = await detectFormsWithPlaywright(finalUrl, {
      headless: headless ?? true,
      waitForNetworkIdle: waitForNetworkIdle ?? true,
      viewportWidth: viewportWidth ?? 1280,
      viewportHeight: viewportHeight ?? 720,
      navigationTimeout: navigationTimeout ?? 20_000,
    });

    const httpStatus = result.success ? 200 : 502;

    return NextResponse.json(result, { status: httpStatus });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/detect-form] Unexpected error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        error: "Form detection failed. Dobara try karein.",
        code: "SERVER_ERROR",
        url: "",
        title: "",
        totalForms: 0,
        totalFields: 0,
        totalSubmitButtons: 0,
        totalCaptchas: 0,
        hasMultiStepForms: false,
        forms: [],
        standaloneFields: [],
        summary: {},
        pageLoadMs: 0,
        detectionDurationMs: 0,
      },
      { status: 500 },
    );
  }
}

/**
 * Handle GET requests — return helpful info about this endpoint.
 */
export async function GET() {
  return NextResponse.json({
    name: "PakHelper Universal Form Detection API",
    endpoint: "POST /api/detect-form",
    description:
      "Uses Playwright to inspect the live rendered DOM of any webpage and " +
      "detect every form, field, submit button, CAPTCHA, multi-step flow, " +
      "and disabled fields — returning structured JSON with full metadata.",
    usage: {
      body: {
        url: "string (required) — the URL to analyze",
        headless: "boolean (optional, default: true) — run browser headless",
        waitForNetworkIdle:
          "boolean (optional, default: true) — wait for network idle before inspection",
        viewportWidth: "number (optional, default: 1280) — browser viewport width",
        viewportHeight: "number (optional, default: 720) — browser viewport height",
        navigationTimeout:
          "number (optional, default: 20000) — navigation timeout in ms",
      },
      response: {
        success: "boolean",
        url: "string — the analyzed URL",
        title: "string — page title",
        totalForms: "number — total forms detected",
        totalFields: "number — total fields across all forms + standalone",
        totalSubmitButtons: "number — total submit buttons found",
        totalCaptchas: "number — total CAPTCHAs detected",
        hasMultiStepForms: "boolean — whether multi-step forms exist",
        forms: "PlaywrightDetectedForm[] — detected forms with full field metadata",
        standaloneFields: "PlaywrightDetectedField[] — fields outside <form> tags",
        summary: "Record<string, number> — field type counts",
        pageLoadMs: "number — page load time",
        detectionDurationMs: "number — total detection time",
      },
    },
    supported_field_types: [
      "text",
      "email",
      "password",
      "tel",
      "number",
      "url",
      "date",
      "file",
      "checkbox",
      "radio",
      "hidden",
      "color",
      "range",
      "search",
      "textarea",
      "select (dropdown)",
      "multi-select",
    ],
    captcha_detection: ["reCAPTCHA", "hCaptcha", "Cloudflare Turnstile", "Friendly Captcha", "altcha"],
    multi_step_detection: [
      "Stepper classes (step, wizard-step, form-step, etc.)",
      "Data attributes (data-step, data-wizard, etc.)",
      "ARIA attributes (aria-current='step', role='tab', etc.)",
      "Next/Previous/Continue navigation buttons",
    ],
  });
}
