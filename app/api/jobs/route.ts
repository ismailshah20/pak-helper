import { NextRequest, NextResponse } from "next/server";
import { fetchJobs } from "@/lib/jobScraper";
import { logger } from "@/lib/logger";

// ─── POST /api/jobs ──────────────────────────────────────────────────────────
// Accepts: { query, city, category, page }
// Returns: { jobs, total, page, pageSize }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { query, city, category, page } = body as {
      query?: string;
      city?: string;
      category?: string;
      page?: number;
    };

    const result = await fetchJobs(
      query || "jobs",
      city || "",
      category,
      page || 1
    );
    return NextResponse.json(result);
  } catch (error) {
    logger.error("[/api/jobs] Error:", error);
    return NextResponse.json(
      { jobs: [], total: 0, page: 1, pageSize: 6, error: "Maaf kijiye, masla aa gaya hai. Dobara try karo." },
      { status: 500 }
    );
  }
}

// ─── GET /api/jobs ───────────────────────────────────────────────────────────
// Also supports GET with query params: ?query=&city=&category=&page=
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query") || "jobs";
    const city = searchParams.get("city") || "";
    const category = searchParams.get("category") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);

    const result = await fetchJobs(query, city, category, page);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("[/api/jobs] Error:", error);
    return NextResponse.json(
      { jobs: [], total: 0, page: 1, pageSize: 6, error: "Maaf kijiye, masla aa gaya hai. Dobara try karo." },
      { status: 500 }
    );
  }
}
