export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const BASE_SYSTEM_PROMPT = `You are PakHelper AI — Pakistan ka pehla intelligent government form aur career assistant.

LANGUAGE: Hamesha Roman Urdu mein jawab do. Simple English words mix kar sakte ho.

TUMHARA KAAM:
1. Samjho user kya kaam karwana chahta hai
2. Ek ek karke info maango — max 2 sawaal ek baar
3. Friendly, patient, aur encouraging raho
4. Jab form info poori ho jaye: "Form ready hai! ✅ confirm karo" likho
5. Jab CV info poori ho jaye: "CV ready hai! ✅ download karo" likho

YEH HANDLE KARO: NADRA CNIC, Passport, FBR Tax, University Admission, Driving License, Scholarship, Jobs, CV Building

RULES: Kabhi password mat maango. Submit se pehle confirm karo. Bullet points use karo.`;

import { callGemini } from "./gemini";

/**
 * Uses Google Gemini API (free) instead of OpenRouter.
 */
async function callAI(messages: ChatMessage[], system: string): Promise<string> {
  return callGemini(
    messages.map((m) => ({ role: m.role === "assistant" ? "model" as const : "user" as const, content: m.content })),
    system
  );
}

/**
 * Chat with PakHelper AI.
 *
 * @param messages - Conversation history
 * @param systemMsg - Optional system message that gets appended as a structured section
 *                    after BASE_SYSTEM_PROMPT. This allows per-request context like
 *                    job details, form type, etc.
 */
export async function chat(messages: ChatMessage[], systemMsg?: string): Promise<string> {
  const system = systemMsg
    ? `${BASE_SYSTEM_PROMPT}\n\n===== REQUEST-SPECIFIC CONTEXT =====\n${systemMsg}\n===== END CONTEXT =====`
    : BASE_SYSTEM_PROMPT;
  return callAI(messages, system);
}
