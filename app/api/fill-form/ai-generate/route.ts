/**
 * POST /api/fill-form/ai-generate
 *
 * AI-powered form field generation via OpenRouter.
 *
 * Request body:
 *   { website, extractedForm, userProfile }
 *
 * Response:
 *   { missingFields, generatedAnswers }
 *
 * Example:
 *   POST /api/fill-form/ai-generate
 *   Body: {
 *     "website": "https://admissions.nu.edu.pk",
 *     "extractedForm": { "forms": [...], "standaloneFields": [...] },
 *     "userProfile": { "name": "Ali", "email": "ali@example.com", ... }
 *   }
 *   Response: {
 *     "missingFields": ["fatherName", "cnic", "dob"],
 *     "generatedAnswers": [
 *       { "fieldName": "email", "answer": "ali@example.com", "confidence": 1 },
 *       { "fieldName": "phone", "answer": "0300-1234567", "confidence": 0.95 }
 *     ]
 *   }
 */

import { NextRequest, NextResponse } from "next/server";
import {
  generateFormAnswers,
  type FormGenerateResult,
} from "@/lib/openrouter";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      website?: string;
      extractedForm?: Record<string, unknown>;
      userProfile?: Record<string, unknown>;
    };

    const { website, extractedForm, userProfile } = body;

    // ── Validate required fields ────────────────────────────────────────────
    if (!website || typeof website !== "string") {
      return NextResponse.json(
        { success: false, error: "website (URL string) is required" },
        { status: 400 },
      );
    }

    if (!extractedForm || typeof extractedForm !== "object") {
      return NextResponse.json(
        { success: false, error: "extractedForm (object) is required" },
        { status: 400 },
      );
    }

    if (!userProfile || typeof userProfile !== "object") {
      return NextResponse.json(
        { success: false, error: "userProfile (object) is required" },
        { status: 400 },
      );
    }

    // ── Check OpenRouter API key ────────────────────────────────────────────
    if (!process.env.OPENROUTER_API_KEY) {
      return NextResponse.json(
        {
          success: false,
          error:
            "OPENROUTER_API_KEY not configured. .env.local mein set karein.",
        },
        { status: 500 },
      );
    }

    // ── Call OpenRouter ─────────────────────────────────────────────────────
    const result: FormGenerateResult = await generateFormAnswers(
      website,
      extractedForm,
      userProfile,
    );

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/fill-form/ai-generate] Error:", errMsg);
    return NextResponse.json(
      {
        success: false,
        error: "AI generation failed. Dobara try karein.",
        missingFields: [],
        generatedAnswers: [],
      },
      { status: 500 },
    );
  }
}
