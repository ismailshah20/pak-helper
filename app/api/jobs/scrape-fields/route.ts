import { NextRequest, NextResponse } from "next/server";
import { scrapeJobFormFields, getDefaultScrapedFields } from "@/lib/jobFormScraper";
import { logger } from "@/lib/logger";

// ─── POST /api/jobs/scrape-fields ───────────────────────────────────────────
// Accepts: { url: string }
// Returns: { success, fields, formAction, formMethod, source }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url } = body as { url?: string };

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: "URL required" },
        { status: 400 }
      );
    }

    // Validate URL
    try {
      new URL(url);
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid URL" },
        { status: 400 }
      );
    }

    const result = await scrapeJobFormFields(url);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("[/api/jobs/scrape-fields] Error:", error);
    return NextResponse.json(
      { success: false, error: "Scraping failed", fields: getDefaultScrapedFields() },
      { status: 500 }
    );
  }
}
