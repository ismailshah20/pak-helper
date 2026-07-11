import { NextRequest, NextResponse } from "next/server";
import { callGemini } from "@/lib/gemini";
import { logger } from "@/lib/logger";

// ─── POST /api/ai-improve ─────────────────────────────────────────────────────
// Takes a CV section type + current content and returns AI-enhanced version.
type SectionType = "personal" | "education" | "experience" | "skill";

const SECTION_PROMPTS: Record<SectionType, string> = {
  personal:
    "You are a professional CV writer. Enhance this personal summary/profile section. Make it compelling, professional, and ATS-friendly. Return ONLY the enhanced text, no extra formatting, no JSON. Keep it concise (2-3 sentences).",
  education:
    "You are a professional CV writer. Enhance this education entry to sound more impressive and professional. Format it nicely. Return ONLY the enhanced text, no extra formatting, no JSON. Keep it concise.",
  experience:
    "You are a professional CV writer. Rewrite this work experience entry using strong action verbs and measurable achievements. Use the STAR method style. Return ONLY the enhanced text, no extra formatting, no JSON. Keep it to 2-3 bullet points max.",
  skill:
    "You are a professional CV writer. Organize these skills into categories and add relevant modern skills. Return ONLY a comma-separated list of enhanced skills, no extra text, no JSON.",
};

export async function POST(req: NextRequest) {
  try {
    const { section, content } = (await req.json()) as {
      section: SectionType;
      content: string;
    };

    if (!section || !content) {
      return NextResponse.json(
        { error: "Missing section or content" },
        { status: 400 }
      );
    }

    const systemPrompt = SECTION_PROMPTS[section];
    if (!systemPrompt) {
      return NextResponse.json(
        { error: "Invalid section type" },
        { status: 400 }
      );
    }

    try {
      const enhanced = await callGemini(
        [{ role: "user", content: `Please enhance this CV section content:\n\n${content}` }],
        systemPrompt
      );
      return NextResponse.json({ enhanced: enhanced.trim() });
    } catch (err) {
      // Fallback: return content as-is if Gemini fails
      logger.error("[/api/ai-improve] Gemini call failed:", err);
      return NextResponse.json({ enhanced: content });
    }
  } catch (error) {
    logger.error("[/api/ai-improve] Error:", error);
    return NextResponse.json(
      { error: "Enhancement failed. Dobara try karo." },
      { status: 500 }
    );
  }
}
