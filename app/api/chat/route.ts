import { NextRequest, NextResponse } from "next/server";
import { chat, ChatMessage } from "@/lib/ai-chat";
import { runAgent, needsAgentMode, AgentMessage } from "@/lib/agent";
import { checkRateLimit } from "@/lib/rate-limiter";
import { logger } from "@/lib/logger";

const CV_FLOW_INSTRUCTIONS = `IMPORTANT: User ne CV banane ka kaha hai. Ab tu CV Builder mode mein ho.

Is tarteeb se step-by-step info maango (har baar max 1-2 sawaal):
1. Personal Info — naam, email, phone, city, LinkedIn (optional)
2. Education — degree, institution, year, GPA
3. Experience — company, role, duration, kaam ki description
4. Skills aur Languages

Jab tamam zaroori info mil jaye, likho:
"CV ready hai! ✅ download karo"

User ko bata sakte ho ke woh /cv page par jaa kar visually CV bana sakte hain.`;

function wantsToBuildCv(messages: ChatMessage[]): boolean {
  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUserMessage) return false;
  const text = lastUserMessage.content.toLowerCase();
  return (
    text.includes("cv banana hai") ||
    text.includes("cv banani hai") ||
    text.includes("cv banao") ||
    text.includes("resume banana hai") ||
    text.includes("build my cv") ||
    text.includes("build resume")
  );
}

export async function POST(req: NextRequest) {
  // Rate limit: 20 requests per minute per IP
  const rateLimitResponse = checkRateLimit(req, 20);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const body = await req.json();
    const messages: ChatMessage[] = body.messages ?? [];
    const systemInstruction: string | undefined = body.system;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { response: "Koi message nahi mila. Dobara try karo." },
        { status: 400 }
      );
    }

    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
    const lastText = lastUserMessage?.content ?? "";

    // ── AI Agent mode: university, jobs, govt services ──
    if (needsAgentMode(lastText)) {
      const agentMessages: AgentMessage[] = messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

      // Pass system context properly as a structured system prompt addition
      const response = await runAgent(agentMessages, systemInstruction);
      return NextResponse.json({ response, mode: "agent" });
    }

    // ── CV building mode ──
    if (wantsToBuildCv(messages)) {
      const response = await chat(messages, CV_FLOW_INSTRUCTIONS);
      return NextResponse.json({ response, mode: "cv" });
    }

    // ── Regular chat (with optional system instruction as proper system message) ──
    const response = await chat(messages, systemInstruction);
    return NextResponse.json({ response, mode: "chat" });

  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    const errStack = error instanceof Error ? error.stack : "";
    logger.error("[/api/chat] Error:", errMsg);
    logger.error("[/api/chat] Stack:", errStack);
    // Return error details in dev mode for debugging
    const isDev = process.env.NODE_ENV !== "production";
    return NextResponse.json(
      {
        response: isDev
          ? `Debug error: ${errMsg}`
          : "Sorry, thoda masla aa gaya. Dobara try karo. 🔄",
        debug: isDev ? errStack : undefined,
      },
      { status: 500 }
    );
  }
}
