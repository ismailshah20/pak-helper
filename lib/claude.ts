// import Anthropic from "@anthropic-ai/sdk";

// export type ChatMessage = {
//   role: "user" | "assistant";
//   content: string;
// };

// // ─── OpenRouter ya Anthropic — dono support karta hai ────────────────────────
// const isOpenRouter = process.env.OPENROUTER_API_KEY
//   ? true
//   : false;

// const client = new Anthropic({
//   apiKey: isOpenRouter
//     ? process.env.OPENROUTER_API_KEY
//     : process.env.ANTHROPIC_API_KEY,
//   baseURL: isOpenRouter
//     ? "https://openrouter.ai/api/v1"
//     : undefined,
//   defaultHeaders: isOpenRouter
//     ? {
//         "HTTP-Referer": "https://pakhelper.vercel.app",
//         "X-Title": "PakHelper AI",
//       }
//     : undefined,
// });

// // OpenRouter mein Claude ka model name alag hota hai
// const MODEL = isOpenRouter
//   ? "anthropic/claude-sonnet-4-5"
//   : "claude-sonnet-4-6";

// const BASE_SYSTEM_PROMPT = `You are PakHelper AI — Pakistan ka pehla intelligent government form aur career assistant.

// LANGUAGE: Hamesha Roman Urdu mein jawab do. Simple English words mix kar sakte ho.

// TUMHARA KAAM:
// 1. Samjho user kya kaam karwana chahta hai
// 2. Ek ek karke info maango — max 2 sawaal ek baar
// 3. Friendly, patient, aur encouraging raho
// 4. Jab form info poori ho jaye: "Form ready hai! ✅ confirm karo" likho
// 5. Jab CV info poori ho jaye: "CV ready hai! ✅ download karo" likho

// YEH HANDLE KARO:
// - NADRA CNIC (naya, renewal, correction, lost)
// - Passport (naya, renewal, urgent)
// - FBR Tax Return (salary, business)
// - University Admission (FAST, NUST, COMSATS, Iqra, etc.)
// - Driving License (naya, renewal)
// - HEC / Ehsaas Scholarship
// - Domicile Certificate
// - Birth Certificate
// - Property Registration
// - Job Search aur Application
// - CV / Resume Building

// ZAROORI RULES:
// - Kabhi password ya PIN mat maango
// - Submit se pehle hamesha confirm karo
// - Bullet points use karo clarity ke liye
// - Har message ke baad ek helpful tip do

// FORM SUMMARY FORMAT (jab ready ho):
// "Form ready hai! ✅ confirm karo

// Naam: [value]
// CNIC: [value]
// [...baaki fields...]

// Sab theek lagta hai? Submit karein?"`;

// export async function chat(
//   messages: ChatMessage[],
//   extraContext?: string
// ): Promise<string> {
//   const systemPrompt = extraContext
//     ? `${BASE_SYSTEM_PROMPT}\n\n${extraContext}`
//     : BASE_SYSTEM_PROMPT;

//   const response = await client.messages.create({
//     model: MODEL,
//     max_tokens: 1024,
//     system: systemPrompt,
//     messages,
//   });

//   const block = response.content[0];
//   if (block.type === "text") return block.text;
//   throw new Error("Unexpected response type");
// }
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
    ? `${BASE_SYSTEM_PROMPT}

===== REQUEST-SPECIFIC CONTEXT =====
${systemMsg}
===== END CONTEXT =====`
    : BASE_SYSTEM_PROMPT;
  return callAI(messages, system);
}