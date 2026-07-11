/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/analyze-website
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Analyzes any website URL using the Website Intelligence Service.
 *
 * Request:
 *   { "url": "https://example.com" }
 *
 * Success Response (200):
 *   {
 *     "success": true,
 *     "type": "Job",
 *     "confidence": 98,
 *     "title": "...",
 *     "organization": "...",
 *     "deadline": "...",
 *     "salary": "...",
 *     "documents": [...],
 *     "eligibility": "...",
 *     "description": "...",
 *     "applyUrl": "...",
 *     "fees": "...",
 *     "benefits": "...",
 *     "location": "...",
 *     "contact": "...",
 *     "importantNotes": "..."
 *   }
 *
 * Error Response (4xx / 5xx):
 *   { "success": false, "error": "..." }
 *
 * Cache-busting via query:
 *   POST /api/analyze-website   Body: { "url": "...", "bypassCache": true }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import {
  analyzeWebsite,
  WebsiteIntelligenceError,
} from "@/lib/website-intelligence";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      url?: string;
      bypassCache?: boolean;
    };

    const { url, bypassCache } = body;

    // ── Validate URL ────────────────────────────────────────────────────────
    if (!url || typeof url !== "string" || url.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "url (string) is required" },
        { status: 400 },
      );
    }

    const trimmedUrl = url.trim();

    // Auto-prepend https:// if no protocol is present
    const finalUrl =
      trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://")
        ? trimmedUrl
        : `https://${trimmedUrl}`;

    // ── Check Gemini API key ────────────────────────────────────────────────
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          success: false,
          error:
            "GEMINI_API_KEY not configured. .env.local mein set karein.",
        },
        { status: 500 },
      );
    }

    // ── Analyze ─────────────────────────────────────────────────────────────
    const result = await analyzeWebsite(finalUrl, bypassCache === true);

    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof WebsiteIntelligenceError) {
      logger.error("[/api/analyze-website] IntelligenceError:", error.message);

      const status =
        error.code === "INVALID_URL"
          ? 400
          : error.code === "TIMEOUT"
            ? 504
            : 502;

      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status },
      );
    }

    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/analyze-website] Unexpected error:", errMsg);

    return NextResponse.json(
      {
        success: false,
        error: "Website analysis failed. Dobara try karein.",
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
    name: "PakHelper Website Intelligence API",
    endpoint: "POST /api/analyze-website",
    usage: {
      body: {
        url: "string (required) — the URL to analyze",
        bypassCache: "boolean (optional) — force fresh analysis",
      },
      response: {
        success: "boolean",
        type: "string — page classification",
        confidence: "number — 0–100",
        title: "string",
        organization: "string",
        deadline: "string",
        salary: "string",
        documents: "string[]",
        eligibility: "string",
        description: "string",
        applyUrl: "string",
        fees: "string",
        benefits: "string",
        location: "string",
        contact: "string",
        importantNotes: "string",
      },
    },
  });
}
