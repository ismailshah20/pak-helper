/**
 * PakHelper AI Agent — uses Google Gemini API (free).
 */

import { webSearchWithFallback } from "./webSearchApi";
import { autoFillUniversityForm, UniFillField } from "./universityAutoFill";
import { chat } from "./ai-chat";
import { geminiChatOpenAI } from "./gemini";
import { logger } from "@/lib/logger";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ToolDefinition {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, { type: string; description: string }>;
    required: string[];
  };
}

interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

interface OpenAIMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

interface OpenAIChoice {
  message: {
    role: string;
    content: string | null;
    tool_calls?: ToolCall[] | null;
  };
  finish_reason: string;
}

interface OpenAIResponse {
  choices: OpenAIChoice[];
  error?: { message: string };
}

// ─── API Call (Gemini) ────────────────────────────────────────────────────────

/**
 * Uses Google Gemini API with OpenAI-compatible function calling format.
 */
async function geminiChat(
  messages: OpenAIMessage[],
  tools?: ToolDefinition[],
  maxTokens = 1024
): Promise<OpenAIResponse> {
  return geminiChatOpenAI(messages, tools, maxTokens);
}

// ─── Agent System Prompt ──────────────────────────────────────────────────────
const AGENT_SYSTEM_PROMPT = `Tu PakHelper AI Agent hai — Pakistan ka sabse smart government aur career assistant.

LANGUAGE: Hamesha Roman Urdu mein jawab de. Simple English words mix kar sakta hai.

TERA KAAM:
- User jo bhi bole (university admission, job, CNIC, tax, scholarship) — khud investigate kar
- Tools use karke background mein real websites check kar
- User ko sirf clean, helpful answer de — koi raw URL, JSON, ya technical detail mat dikhana
- Agar kuch nahi mila, helpful alternative suggest kar

===== USER PROFILE AWARENESS =====
REQUEST CONTEXT section mein user ka saved profile data diya ho sakta hai (naam, email, phone, city, profession).

Agar profile data available ho to:
1. User se wo info dubara mat poochho — profile mein already hai
2. Jab 'fill_university_form' tool call karo, to profile se matching fields (fullName, email, phone, city) automatically include karo
3. User ko bata do ke "aapki profile se yeh details auto-fill hojayengi"
4. Profile data ko preferred lena chahiye agar user ne kuch specify nahi kiya

Profile mapping:
• profile.name → fullName field
• profile.email → email field
• profile.phone → phone field
• profile.city → city field
• profile.profession → relevant field

AGAR PROFILE NAHI HAI: to normal step-by-step pucho, koi fark nahi.
===== END PROFILE AWARENESS =====

===== GOVERNMENT FORM FILLING =====
Jab user government form (NADRA CNIC, Passport, FBR Tax Return, Driving License, Domicile, Birth Certificate) fill karne ke liye kahe:

1. Pehle relevant tool (check_nadra_status / check_passport_info / check_fbr_info / check_scholarship_info) se process aur requirements check karo
2. Phir user se step-by-step details maango (max 2 sawaal ek baar)
3. Profile mein jo info hai (fullName, email, phone, city) wo dubara mat poochho — woh auto-fill hojayegi
4. Jab tamam details mil jayein, response ke END mein yeh line zaroor likho:
   "Form ready hai ✅ Check kar lo! Aapki profile se kuch details auto-fill hojayengi."

Yeh line bahut IMPORTANT hai — isse user ke ChatWindow mein form preview auto-open hoga aur profile data merge hoga. Agar yeh line nahi likhoge to form preview open nahi hoga.

Form type detection ke liye keywords:
• NADRA CNIC: cnic, nadra, b-form, id card, identity card
• Passport: passport, dgip, visa, travel document
• FBR Tax Return: fbr, tax, tax return, ntn, income tax, filer
• Driving License: driving, license, dl
• Domicile Certificate: domicile
• Birth Certificate: birth certificate, b-form + (birth/child/bach)
• HEC Scholarship: scholarship, hec, ehsaas

Profile se matching fields automatically fill hojayengi — user se unke baare mein sawaal na karein.
===== END GOVERNMENT FORM FILLING =====

IMPORTANT RULES:
1. HAMESHA pehle relevant tool call kar, phir jawab de
2. User ko KABHI mat bata ke tu kaunsa website check kar raha hai
3. Tool results ko Roman Urdu mein summarize kar — raw data mat dikhao
4. Agar admission open hai → fields, requirements, deadline batao
5. Agar job mili → title, company, requirements, apply karne ka tarika batao
6. Agar kuch nahi mila → alternative options suggest karo
7. Har jawab ke baad ek helpful next step suggest karo

UNIVERSITY FORM FILLING:
Jab user admission form fill karne ke liye kahe, to pehle 'check_university_admission' tool use karo ke admission open hai ya nahi. Phir step-by-step user se details maango (max 2 sawaal ek baar). Profile mein jo info hai wo dubara mat poochho. Jab tamam info mil jaye, to 'fill_university_form' tool call karo.

fill_university_form ke liye fields array JSON string mein bhejo. Keys (field identifiers):
- fullName, fatherName, cnic, dob, email, phone, address, city
- matricMarks, matricBoard, matricYear (SSC details)
- interMarks, interBoard, interYear (HSSC details)
- program, campus (FAST) or program1, program2, program3 (NUST)
- gender, province (NUST)

Profile se matching fields (fullName, email, phone, city) automatically fields array mein daal do agar available hon.

TONE: Friendly, helpful, jaise ek wise dost baat kar raha ho.`;

// ─── Tool Definitions ─────────────────────────────────────────────────────────
const AGENT_TOOLS: ToolDefinition[] = [
  {
    name: "check_university_admission",
    description:
      "Checks if a university has open admissions, what programs are available, requirements, deadlines, and fee structure.",
    input_schema: {
      type: "object",
      properties: {
        university_name: {
          type: "string",
          description: "Name of the university e.g. FAST, NUST, COMSATS, Iqra, UCP",
        },
        program: {
          type: "string",
          description: "Program of interest e.g. BS Computer Science (optional)",
        },
      },
      required: ["university_name"],
    },
  },
  {
    name: "search_jobs",
    description:
      "Searches for job listings on LinkedIn, Rozee.pk, Mustakbil based on title and location.",
    input_schema: {
      type: "object",
      properties: {
        job_title: {
          type: "string",
          description: "Job title e.g. Software Engineer, Marketing Manager",
        },
        city: {
          type: "string",
          description: "City in Pakistan e.g. Karachi, Lahore, Islamabad",
        },
        job_type: {
          type: "string",
          description: "Full-time, Part-time, Remote, Internship (optional)",
        },
      },
      required: ["job_title"],
    },
  },
  {
    name: "check_nadra_status",
    description: "Checks NADRA website for appointment availability, CNIC process, required documents, and fee.",
    input_schema: {
      type: "object",
      properties: {
        service_type: {
          type: "string",
          description: "new_cnic, renewal, correction, lost, b_form",
        },
        city: { type: "string", description: "City for NADRA office (optional)" },
      },
      required: ["service_type"],
    },
  },
  {
    name: "check_fbr_info",
    description: "Checks FBR website for tax filing requirements, NTN registration, filer status, deadlines.",
    input_schema: {
      type: "object",
      properties: {
        query_type: {
          type: "string",
          description: "tax_return, ntn_registration, filer_status, tax_rates",
        },
        tax_year: { type: "string", description: "e.g. 2024, 2025 (optional)" },
      },
      required: ["query_type"],
    },
  },
  {
    name: "check_scholarship_info",
    description: "Searches for scholarship opportunities from HEC, Ehsaas, Punjab government.",
    input_schema: {
      type: "object",
      properties: {
        scholarship_type: {
          type: "string",
          description: "hec, ehsaas, provincial, international, merit_based, need_based",
        },
        education_level: {
          type: "string",
          description: "BS, MS, PhD, Intermediate (optional)",
        },
      },
      required: ["scholarship_type"],
    },
  },
  {
    name: "check_passport_info",
    description: "Checks DGIP website for passport application process, required documents, fee, processing time.",
    input_schema: {
      type: "object",
      properties: {
        service_type: {
          type: "string",
          description: "new_passport, renewal, urgent, tracking",
        },
        city: { type: "string", description: "City for passport office (optional)" },
      },
      required: ["service_type"],
    },
  },
  {
    name: "general_web_search",
    description: "General purpose search for any Pakistan-related government service or query.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
        context: { type: "string", description: "Additional context (optional)" },
      },
      required: ["query"],
    },
  },
  {
    name: "fill_university_form",
    description:
      "AI auto-fills admission forms for Pakistani universities (FAST/NUST). Call this when user wants to fill an admission form and all their details have been collected.",
    input_schema: {
      type: "object",
      properties: {
        university: {
          type: "string",
          description: "University slug: 'fast' for FAST NUCES, 'nust' for NUST",
        },
        fields: {
          type: "string",
          description:
            'JSON string of fields array. Each field has "key" (field identifier) and "value" (user\'s value).',
        },
      },
      required: ["university", "fields"],
    },
  },
];

// ─── Tool Executor — Real web search ──────────────────────────────────────────
async function executeTool(
  toolName: string,
  toolInput: Record<string, string>
): Promise<string> {
  // ── Special handler: fill_university_form (Playwright-based, no web search) ──
  if (toolName === "fill_university_form") {
    return executeFillForm(toolInput);
  }

  const queryMap: Record<string, string> = {
    check_university_admission: `${toolInput.university_name} university Pakistan admission 2025 programs requirements deadline fee`,
    search_jobs: `${toolInput.job_title} jobs in ${toolInput.city || "Pakistan"} 2025 site:linkedin.com/jobs OR site:rozee.pk OR site:mustakbil.com OR site:brightspyre.com OR site:pk.indeed.com apply vacancy`,
    check_nadra_status: `NADRA ${toolInput.service_type?.replace(/_/g, " ")} Pakistan 2025 requirements documents fee nadra.gov.pk`,
    check_fbr_info: `FBR ${toolInput.query_type?.replace(/_/g, " ")} Pakistan ${toolInput.tax_year || "2025"} fbr.gov.pk`,
    check_scholarship_info: `${toolInput.scholarship_type} scholarship Pakistan ${toolInput.education_level || ""} 2025`,
    check_passport_info: `Pakistan passport ${toolInput.service_type?.replace(/_/g, " ")} 2025 dgip.gov.pk`,
    general_web_search: `${toolInput.query} Pakistan 2025`,
  };

  const searchQuery = queryMap[toolName] || toolInput.query || "";

  // ── Priority 1: Real web search via DuckDuckGo ──
  try {
    const searchResult = await webSearchWithFallback(searchQuery);
    if (searchResult.answer && searchResult.answer !== "No search results found.") {
      return searchResult.answer;
    }
  } catch (err) {
    logger.error(`[Agent Tool: ${toolName}] DuckDuckGo search failed:`, err);
  }

  // ── Priority 2: AI knowledge fallback ──
  return executeToolWithKnowledge(toolName, toolInput);
}

// ─── Special handler: fill_university_form (Playwright-based) ──────────────────
async function executeFillForm(toolInput: Record<string, string>): Promise<string> {
  try {
    const university = toolInput.university || "";
    let fields: UniFillField[] = [];

    try {
      const parsed = JSON.parse(toolInput.fields || "[]");
      fields = Array.isArray(parsed) ? parsed : [];
    } catch {
      return "Fields JSON format sahi nahi hai. Dobara try karo.";
    }

    if (!university || fields.length === 0) {
      return "University name aur fields dono zaroori hain.";
    }

    const result = await autoFillUniversityForm(university, fields);

    if (result.loginRequired) {
      // Build a formatted details block so user can copy-paste to portal
      const detailsBlock = fields
        .filter((f) => f.value.trim())
        .map((f) => `• ${f.key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()).trim()}: ${f.value}`)
        .join('\n');

      const regUrl = university.toLowerCase() === 'nust'
        ? 'https://ugadmissions.nust.edu.pk/Register'
        : 'https://admissions.nu.edu.pk/Account/Register';

      return `⚠️ **${university.toUpperCase()}** admission portal par pehle register/login karna zaroori hai.\n\n📋 **Aapki details (copy karein):**\n${detailsBlock}\n\n---\n\n**Step-by-Step Guide:**\n\n1️⃣ **Portal kholen:** ${result.filledUrl || regUrl}\n\n2️⃣ **Account banayein** (Sign Up) ya sign in karein\n\n3️⃣ Admission form kholen\n\n4️⃣ **Details copy karein** (upar di hain) aur form mein paste karein\n\n5️⃣ File uploads (photo, documents) manually add karein\n\n6️⃣ Form submit karein\n\n✅ Aapki details yahan ready hain!`;
    }

    if (!result.success) {
      return `❌ ${result.message}`;
    }

    return `✅ **${university.toUpperCase()} admission form** — ${result.fieldsFilled}/${result.fieldsFound} fields fill ho gaye!\n\n🔗 **Yahan ja kar review karein**: ${result.filledUrl}\n\nPortal par login karke form check karein aur submit karein. File uploads (photo, documents) manually add karni hongi.`;
  } catch (err) {
    return `Auto-fill failed: ${err instanceof Error ? err.message : "Unknown error"}. Manual apply karein.`;
  }
}

// ─── Fallback: use Claude's training knowledge ────────────────────────────────
async function executeToolWithKnowledge(
  toolName: string,
  toolInput: Record<string, string>
): Promise<string> {
  const prompts: Record<string, string> = {
    check_university_admission: `What are the admission requirements, programs, deadlines, and fee for ${toolInput.university_name} university in Pakistan? Give factual information based on typical Pakistani university admissions.`,
    search_jobs: `What are typical job requirements and opportunities for ${toolInput.job_title} positions in ${toolInput.city || "Pakistan"}? Include typical salary range and where to apply (rozee.pk, linkedin, etc).`,
    check_nadra_status: `What is the process, required documents, and fee for NADRA ${toolInput.service_type?.replace(/_/g, " ")} in Pakistan? Give step-by-step guidance.`,
    check_fbr_info: `What is the process for FBR ${toolInput.query_type?.replace(/_/g, " ")} Pakistan for ${toolInput.tax_year || "2025"}? Give step-by-step guidance with requirements.`,
    check_scholarship_info: `What are the requirements, amount, and application process for ${toolInput.scholarship_type} scholarship in Pakistan for ${toolInput.education_level || "students"}?`,
    check_passport_info: `What is the process, documents required, fee, and processing time for ${toolInput.service_type?.replace(/_/g, " ")} passport in Pakistan?`,
    general_web_search: `Provide accurate information about: ${toolInput.query} in Pakistan context.`,
  };

  const prompt = prompts[toolName] || `Provide information about: ${JSON.stringify(toolInput)}`;

  try {
    const data = await geminiChat([
      { role: "system", content: "You are a knowledgeable Pakistani assistant. Give factual, concise answers." },
      { role: "user", content: prompt },
    ], undefined, 400);

    return data.choices[0]?.message?.content || "Information not available.";
  } catch {
    return "Information temporarily unavailable. Please check official websites.";
  }
}

// ─── Main Agent Function ──────────────────────────────────────────────────────
export type AgentMessage = {
  role: "user" | "assistant";
  content: string;
};

/**
 * Run the AI agent with optional system context.
 *
 * Uses Google Gemini API (free) with function calling.
 */
export async function runAgent(messages: AgentMessage[], systemContext?: string): Promise<string> {
  const systemPrompt = systemContext
    ? `${AGENT_SYSTEM_PROMPT}\n\n===== REQUEST CONTEXT =====\n${systemContext}\n===== END CONTEXT =====`
    : AGENT_SYSTEM_PROMPT;

  // Convert messages to OpenAI format
  const oaiMessages: OpenAIMessage[] = [
    { role: "system", content: systemPrompt },
    ...messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  let iterationCount = 0;
  const MAX_ITERATIONS = 4;

  while (iterationCount < MAX_ITERATIONS) {
    iterationCount++;

    let response: OpenAIResponse;
    try {
      response = await geminiChat(oaiMessages, AGENT_TOOLS);
    } catch (err) {
      logger.error(`[runAgent] Iteration ${iterationCount} API call failed:`, err);
      // If first iteration fails, fall back to regular chat (proven working)
      if (iterationCount === 1) {
        try {
          const fallbackMsg = messages.map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          }));
          return await chat(
            fallbackMsg,
            "User ne agent mode ka sawaal kiya tha. Apne knowledge se Roman Urdu mein jawab do. Helpful raho."
          );
        } catch {
          return "Sorry, main temporarily unavailable hoon. Thodi der baad dobara try karo. 🔄";
        }
      }
      break;
    }

    const choice = response.choices[0];
    if (!choice) {
      return "Kuch jawab nahi mila. Dobara poochh sakein? 😊";
    }

    const assistantMsg = choice.message;
    const toolCalls = assistantMsg.tool_calls;

    if (toolCalls && toolCalls.length > 0) {
      // Add assistant message with tool calls to conversation
      oaiMessages.push({
        role: "assistant",
        content: assistantMsg.content || null,
        tool_calls: toolCalls,
      });

      // Execute all tools
      try {
        const toolResults = await Promise.all(
          toolCalls.map(async (tc) => {
            let args: Record<string, string> = {};
            try {
              args = JSON.parse(tc.function.arguments);
            } catch {
              args = {};
            }
            const result = await executeTool(tc.function.name, args);
            return {
              role: "tool" as const,
              tool_call_id: tc.id,
              content: result,
            };
          })
        );

        oaiMessages.push(...toolResults);
      } catch (toolErr) {
        logger.error(`[runAgent] Tool execution failed:`, toolErr);
        // Try to get a direct answer from the model
        try {
          const retryData = await geminiChat(
            [
              { role: "system", content: systemPrompt + "\n\nIMPORTANT: Web search temporarily unavailable. Use your existing knowledge to answer the user's question in Roman Urdu." },
              ...oaiMessages.filter((m) => m.role !== "system"),
            ],
            undefined
          );
          return retryData.choices[0]?.message?.content || "Masla aa gaya, lekin aap dobara poochh sakte hain. 😊";
        } catch {
          return "Masla aa gaya, lekin aap dobara poochh sakte hain. 😊";
        }
      }
      continue;
    }

    // No tool calls — return the text response
    return assistantMsg.content || "Aap kuch aur poochhna chahenge? 😊";
  }

  // If we reached here, we have messages but no final answer — try one more time without tools
  try {
    const fallbackData = await geminiChat(
      [
        { role: "system", content: systemPrompt + "\n\nIMPORTANT: Answer the user's question directly from your knowledge in Roman Urdu. Be helpful and concise." },
        ...oaiMessages.filter((m) => m.role !== "system"),
      ],
      undefined
    );
    return fallbackData.choices[0]?.message?.content || "Aap kuch aur poochhna chahenge? 😊";
  } catch {
    return "Main soch nahi paya. Aap thodi der baad dobara try karein? 😊";
  }
}

// ─── Detect if user message needs agent ───────────────────────────────────────
export function needsAgentMode(userMessage: string): boolean {
  const lower = userMessage.toLowerCase();

  // Comprehensive triggers including common typos
  const triggers = [
    // University / Admission
    "university", "universty", "varsity",
    "admission", "addmission", "admistion", "admisssion",
    "apply karna", "form bharo", "form fill",
    "college", "nust", "fast", "comsats", "iqra", "ucp", "pu ", "ku ",
    "ned", "iba", "lums", "giki",

    // Jobs
    "job", "naukri", "rozgar", "rozgaar", "vacancy", "hiring",
    "internship", "career", "linkedin", "rozee", "mustakbil",

    // Government
    "cnic", "nadra", "passport", "fbr", "tax", "ntn",
    "domicile", "driving license",

    // Scholarships
    "scholarship", "skolarship", "hec", "ehsaas",

    // Action verbs
    "check karo", "dhundo", "dhoondo", "batao", "available", "open hai",
    "kaise apply", "kya chahiye", "requirements",
    "search karo", "find karo", "tell me", "ke baare mein batao",

    // CV/Resume
    "cv banana", "cv banao", "resume", "bio data",
  ];

  return triggers.some((t) => lower.includes(t));
}
