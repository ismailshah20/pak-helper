import { NextRequest, NextResponse } from "next/server";
import { autoFillJobForm } from "@/lib/jobAutoFill";

// ─── POST /api/jobs/auto-fill ───────────────────────────────────────────────
// Accepts: { jobUrl: string, fields: { key: string, value: string }[] }
// Returns: { success, filledUrl, message, loginRequired?, captchaDetected? }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { jobUrl, fields } = body as {
      jobUrl?: string;
      fields?: { key: string; value: string }[];
    };

    if (!jobUrl || !Array.isArray(fields)) {
      return NextResponse.json(
        { success: false, message: "jobUrl and fields array required" },
        { status: 400 }
      );
    }

    // Validate URL
    try {
      new URL(jobUrl);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid jobUrl" },
        { status: 400 }
      );
    }

    const result = await autoFillJobForm(jobUrl, fields);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[/api/jobs/auto-fill] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Auto-fill failed. Please apply manually.",
        filledUrl: null,
      },
      { status: 500 }
    );
  }
}
