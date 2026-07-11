import { logger } from "@/lib/logger";
/**
 * OpenRouter AI Integration — OpenAI-compatible API client.
 *
 * Provides a structured form-filling function that:
 *   Receives: Website URL, Extracted Form, User Profile
 *   Returns:  Missing Fields, Generated Answers, Confidence scores
 *
 * Uses OpenRouter's chat completions endpoint:
 *   https://openrouter.ai/api/v1/chat/completions
 *
 * Required env vars:
 *   OPENROUTER_API_KEY   — Your OpenRouter API key
 *   OPENROUTER_MODEL     — Model slug (default: openai/gpt-4o-mini)
 */

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

// ─── Startup check — warn immediately if key is missing ──────────────────────
(function checkOpenRouterKey() {
  if (!process.env.OPENROUTER_API_KEY) {
    logger.warn(
      "[OpenRouter] OpenRouter fallback disabled — no API key set. " +
      "Add OPENROUTER_API_KEY to .env.local to enable AI form generation fallback."
    );
  }
})();

// ─── Types ───────────────────────────────────────────────────────────────────

interface OpenRouterMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface OpenRouterChoice {
  message: { content: string };
}

interface OpenRouterResponse {
  choices: OpenRouterChoice[];
}

/** A single generated answer for a form field */
export interface GeneratedAnswer {
  /** Name/key of the form field */
  fieldName: string;
  /** The AI-generated value for this field */
  answer: string;
  /** Confidence score 0–1 (1 = exact from profile, 0 = best guess) */
  confidence: number;
}

/** Result of the AI form generation */
export interface FormGenerateResult {
  /** List of field names that need values (including profile-matched ones) */
  missingFields: string[];
  /** Generated/filled values with confidence scores */
  generatedAnswers: GeneratedAnswer[];
}

// ─── Core API Call ───────────────────────────────────────────────────────────

/**
 * Call OpenRouter chat completions endpoint.
 * Returns the raw text response.
 */
async function callOpenRouter(
  messages: OpenRouterMessage[],
  responseFormat?: { type: "json_object" },
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    logger.warn(
      "[OpenRouter] OpenRouter fallback disabled — no API key set. " +
      "Skipping API call and returning empty result."
    );
    return "";
  }

  const model = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";

  const body: Record<string, unknown> = {
    model,
    messages,
    max_tokens: 2048,
    temperature: 0.3,
  };

  if (responseFormat) {
    body.response_format = responseFormat;
  }

  try {
    const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://pakhelper.vercel.app",
        "X-OpenRouter-Title": "PakHelper AI",
        "X-Title": "PakHelper AI",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(
        `OpenRouter error ${res.status}: ${errText.slice(0, 200)}`,
      );
    }

    const data = (await res.json()) as OpenRouterResponse;
    return data.choices[0]?.message?.content || "";
  } catch (err) {
    logger.error("[OpenRouter] API call failed:", err);
    throw err;
  }
}

// ─── Main Function ───────────────────────────────────────────────────────────

/**
 * AI-powered form field generation.
 *
 * Takes a website URL, extracted form fields, and the user's saved profile,
 * then uses OpenRouter to determine which fields are missing and generate
 * smart answers with confidence scores.
 *
 * @param website       — The target website URL (for context)
 * @param extractedForm — The form fields extracted from the website
 *                        (from form-detector or any structured form data)
 * @param userProfile   — The user's saved profile data
 *                        (name, email, phone, city, profession, etc.)
 * @returns             — { missingFields, generatedAnswers }
 *                         missingFields: field names needing values
 *                         generatedAnswers: answers with confidence (0–1)
 */
export async function generateFormAnswers(
  website: string,
  extractedForm: Record<string, unknown>,
  userProfile: Record<string, unknown>,
): Promise<FormGenerateResult> {
  const systemPrompt = `Tu PakHelper ka smart form-filling assistant hai.

TERA KAAM:
Diye gaye form fields aur user profile ko dekh kar:
1. Pehchan konse fields mein values nahi hain (missing fields)
2. User profile se match hone wale fields ko auto-fill kar
3. Profile mein na ho to reasonable default values generate kar
4. Har generated answer ke saath confidence score de (0 to 1)

CONFIDENCE RULES:
- 0.9–1.0: Value seedha user profile se aayi hai (exact match)
- 0.7–0.8: Value profile se infer ki gayi hai (e.g., city from address)
- 0.5–0.6: Reasonable default based on form context
- 0.0–0.4: Pure guess — profile mein koi clue nahi

IMPORTANT:
- Sirf JSON return karo, koi aur text nahi
- Profile mein jo values hain unhe dobara "missing" mat dikhao
- Sirf unhi fields ke answers do jinme values nahi hain
- Agar profile ka koi field form se match karta hai to usay generatedAnswers mein daalo`;

  const userPrompt = `Form aur profile ka analysis karo aur missing fields ke liye answers generate karo.

WEBSITE (context ke liye):
${website}

FORM FIELDS (extracted form):
${JSON.stringify(extractedForm, null, 2)}

USER PROFILE (saved data):
${JSON.stringify(userProfile, null, 2)}

Sirf yeh JSON return karo (kuch aur nahi):
{
  "missingFields": ["field_name_1", "field_name_2"],
  "generatedAnswers": [
    {
      "fieldName": "field_name_1",
      "answer": "generated value yahan",
      "confidence": 0.95
    }
  ]
}

missingFields: Un sab fields ki list jinme abhi value nahi hai aur fill karni hai.
generatedAnswers: Un fields ke liye generated values jo profile se match hui hain ya generate ki gayi hain.`;

  try {
    const response = await callOpenRouter(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { type: "json_object" },
    );

    let result: FormGenerateResult;
    try {
      result = JSON.parse(response) as FormGenerateResult;
    } catch {
      logger.error("[OpenRouter] Failed to parse JSON response:", response);
      return { missingFields: [], generatedAnswers: [] };
    }

    // Validate & sanitize
    if (!Array.isArray(result.missingFields)) {
      result.missingFields = [];
    }
    if (!Array.isArray(result.generatedAnswers)) {
      result.generatedAnswers = [];
    }

    // Clamp confidence to 0–1
    for (const ans of result.generatedAnswers) {
      ans.confidence = Math.max(0, Math.min(1, ans.confidence));
    }

    return result;
  } catch (err) {
    logger.error("[OpenRouter] generateFormAnswers failed:", err);
    return { missingFields: [], generatedAnswers: [] };
  }
}

