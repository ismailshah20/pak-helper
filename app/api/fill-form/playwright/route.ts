/**
 * POST /api/fill-form/playwright
 *
 * Automated form filling via Playwright.
 *
 * Request body:
 *   { url, fields, files?, profile? }
 *
 * Response:
 *   { success, url, title, fieldsFilled, fieldsTotal, fileUploads,
 *     screenshotPath, stoppedBeforeSubmit, message, errors }
 *
 * Example:
 *   POST /api/fill-form/playwright
 *   Body: {
 *     "url": "https://example.com/apply",
 *     "fields": [
 *       { "name": "fullName", "value": "Ali Ahmed", "selector": "input[name='name']" },
 *       { "name": "email", "value": "ali@example.com", "selector": "input[type='email']" }
 *     ],
 *     "files": {
 *       "resume": "/path/to/resume.pdf",
 *       "photo": "/path/to/photo.jpg",
 *       "documents": ["/path/to/doc1.pdf", "/path/to/doc2.pdf"]
 *     }
 *   }
 */

import { NextRequest, NextResponse } from "next/server";
import {
  fillFormWithPlaywright,
  type PlaywrightFillField,
  type PlaywrightFillFiles,
  type PlaywrightFillResult,
} from "@/lib/playwrightFormFiller";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      fields?: PlaywrightFillField[];
      files?: PlaywrightFillFiles;
      profile?: Record<string, string>;
    };

    const { url, fields, files, profile } = body;

    // ── Validate required fields ────────────────────────────────────────────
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

    // Validate URL format
    try {
      new URL(url);
    } catch {
      return NextResponse.json(
        { success: false, error: `Invalid URL: "${url}"` },
        { status: 400 },
      );
    }

    // Validate field structure
    for (const field of fields) {
      if (!field.name || !field.value || !field.selector) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Each field must have name, value, and selector properties",
          },
          { status: 400 },
        );
      }
    }

    // Validate file paths if provided (basic check)
    if (files) {
      if (files.resume && typeof files.resume !== "string") {
        return NextResponse.json(
          { success: false, error: "files.resume must be a string path" },
          { status: 400 },
        );
      }
      if (files.photo && typeof files.photo !== "string") {
        return NextResponse.json(
          { success: false, error: "files.photo must be a string path" },
          { status: 400 },
        );
      }
      if (files.documents && !Array.isArray(files.documents)) {
        return NextResponse.json(
          { success: false, error: "files.documents must be a string array" },
          { status: 400 },
        );
      }
    }

    // ── Run the Playwright form filler ──────────────────────────────────────
    const result: PlaywrightFillResult = await fillFormWithPlaywright(
      url,
      fields,
      files,
      profile,
    );

    return NextResponse.json(result);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/fill-form/playwright] Error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        url: "",
        title: "",
        fieldsFilled: 0,
        fieldsTotal: 0,
        fileUploads: { resume: false, photo: false, documents: false, documentsCount: 0 },
        screenshotPath: null,
        stoppedBeforeSubmit: true,
        message: `Playwright fill failed: ${errMsg}`,
        errors: [errMsg],
      },
      { status: 500 },
    );
  }
}
