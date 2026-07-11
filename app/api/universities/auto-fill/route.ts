import { NextRequest, NextResponse } from "next/server";
import { autoFillUniversityForm, UniFillField } from "@/lib/universityAutoFill";
import { logger } from "@/lib/logger";

// ─── POST /api/universities/auto-fill ───────────────────────────────────────
// Accepts: { university: string, fields: { key, value }[] }
// university: "fast" | "nust"
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { university, fields } = body as {
      university?: string;
      fields?: { key: string; value: string }[];
    };

    if (!university || !["fast", "nust"].includes(university.toLowerCase())) {
      return NextResponse.json(
        { success: false, message: "University name required: 'fast' or 'nust'" },
        { status: 400 }
      );
    }

    if (!Array.isArray(fields) || fields.length === 0) {
      return NextResponse.json(
        { success: false, message: "fields array required with at least one field" },
        { status: 400 }
      );
    }

    const result = await autoFillUniversityForm(university, fields as UniFillField[]);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("[/api/universities/auto-fill] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Auto-fill failed. Please apply manually on the university portal.",
        filledUrl: null,
        fieldsFound: 0,
        fieldsFilled: 0,
      },
      { status: 500 }
    );
  }
}
