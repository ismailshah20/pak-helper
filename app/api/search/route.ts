import { NextRequest, NextResponse } from "next/server";
import {
  checkAdmissionStatus,
  checkNadraAppointment,
  checkFBRStatus,
  searchJobs,
  searchWithClaude,
} from "@/lib/webSearch";
import { logger } from "@/lib/logger";

// ─── POST /api/search ────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { type, query } = body as { type?: string; query?: string };

    if (!type || typeof type !== "string") {
      return NextResponse.json(
        { found: false, data: null, source: null },
        { status: 400 }
      );
    }

    let result;

    switch (type) {
      case "admission":
        result = await checkAdmissionStatus(query ?? "");
        break;
      case "nadra":
        result = await checkNadraAppointment();
        break;
      case "fbr":
        result = await checkFBRStatus(query ?? "");
        break;
      case "jobs": {
        const [jobTitle, city] = (query ?? "").split(",").map((s) => s.trim());
        result = await searchJobs(jobTitle ?? query ?? "", city ?? "Pakistan");
        break;
      }
      case "general":
        result = await searchWithClaude(query ?? "");
        break;
      default:
        return NextResponse.json(
          { found: false, data: null, source: null },
          { status: 400 }
        );
    }

    const found = result.results.length > 0 || !!result.answer;
    const source = result.results[0]?.url ?? null;

    return NextResponse.json({
      found,
      data: result,
      source,
    });
  } catch (error) {
    logger.error("[/api/search] Error:", error);
    return NextResponse.json(
      { found: false, data: "Website check nahi ho saka", source: null },
      { status: 500 }
    );
  }
}
