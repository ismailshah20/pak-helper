import { logger } from "@/lib/logger";
/**
 * Google Gemini API — Free AI Chat Completion
 * 
 * Replaces OpenRouter for all PakHelper AI calls.
 * Uses gemini-2.5-flash (free tier: ~1,500 requests/day).
 * 
 * Usage: callGemini(messages, system?) — simple text chat
 *        geminiChatOpenAI(oaiMessages, tools?) — OpenAI-compatible function calling
 */

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const MODEL = "gemini-2.5-flash";

function getApiKey(): string {
  return process.env.GEMINI_API_KEY || "";
}

export interface GeminiMessage {
  role: "user" | "model";
  content: string;
}

/**
 * Convert simple GeminiMessage[] to Gemini contents format
 */
function toGeminiContents(messages: GeminiMessage[]) {
  return messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.content }],
  }));
}

/**
 * Call Gemini API for simple text chat completion
 */
export async function callGemini(
  messages: GeminiMessage[],
  systemInstruction?: string
): Promise<string> {
  const key = getApiKey();
  if (!key) {
    return "API key set nahi hai. .env.local mein GEMINI_API_KEY daalein.";
  }

  const body: Record<string, unknown> = {
    contents: toGeminiContents(messages),
    generationConfig: {
      maxOutputTokens: 1024,
    },
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  try {
    const res = await fetch(
      `${API_BASE}/models/${MODEL}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini error ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || "Sorry, jawab nahi mila. 😊";
  } catch (err) {
    logger.error("[Gemini] Error:", err);
    throw err;
  }
}

// ─── OpenAI-Compatible Types (for function calling) ───────────────────────────

interface OpenAIMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

interface ToolDefinition {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, { type: string; description: string }>;
    required: string[];
  };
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

// ─── Gemini ↔ OpenAI Format Converter ─────────────────────────────────────────

/**
 * Convert OpenAI-format messages (with optional function calling) 
 * to Gemini-format contents array.
 */
function oaiToGeminiContents(messages: OpenAIMessage[]): unknown[] {
  const contents: unknown[] = [];
  let i = 0;

  while (i < messages.length) {
    const msg = messages[i];
    
    if (msg.role === "system") {
      i++;
      continue; // System messages are handled separately
    }

    if (msg.role === "user" && msg.content) {
      // Check if next messages are tool results (functionResponse)
      const parts: unknown[] = [{ text: msg.content }];
      let j = i + 1;
      while (j < messages.length && messages[j].role === "tool") {
        const toolMsg = messages[j];
        if (toolMsg.tool_call_id) {
          // Find the function name from a previous assistant message's tool_calls
          const funcName = findFunctionName(messages, toolMsg.tool_call_id);
          parts.push({
            functionResponse: {
              name: funcName,
              response: { result: toolMsg.content },
            },
          });
        }
        j++;
      }
      contents.push({ role: "user", parts });
      i = j;
      continue;
    }

    if (msg.role === "assistant") {
      const parts: unknown[] = [];
      if (msg.content) {
        parts.push({ text: msg.content });
      }
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        for (const tc of msg.tool_calls) {
          let args: Record<string, unknown> = {};
          try { args = JSON.parse(tc.function.arguments); } catch { args = {}; }
          parts.push({
            functionCall: {
              name: tc.function.name,
              args,
            },
          });
        }
      }
      contents.push({ role: "model", parts });
      i++;
      continue;
    }

    // Handle standalone tool messages (no preceding user message)
    if (msg.role === "tool") {
      const funcName = findFunctionName(messages, msg.tool_call_id || "");
      contents.push({
        role: "user",
        parts: [{
          functionResponse: {
            name: funcName,
            response: { result: msg.content },
          },
        }],
      });
      i++;
      continue;
    }

    i++;
  }

  return contents;
}

/**
 * Find the function name for a given tool_call_id from assistant messages
 */
function findFunctionName(messages: OpenAIMessage[], toolCallId: string): string {
  for (const msg of messages) {
    if (msg.role === "assistant" && msg.tool_calls) {
      for (const tc of msg.tool_calls) {
        if (tc.id === toolCallId) {
          return tc.function.name;
        }
      }
    }
  }
  return toolCallId; // fallback
}

/**
 * Convert Gemini response back to OpenAI-format response
 */
function geminiToOAIResponse(geminiData: Record<string, unknown>): OpenAIResponse {
  const candidates = geminiData?.candidates as Array<Record<string, unknown>> | undefined;
  
  if (!candidates || candidates.length === 0) {
    return {
      choices: [{
        message: { role: "assistant", content: "Sorry, jawab nahi mila. 😊" },
        finish_reason: "stop",
      }],
    };
  }

  const candidate = candidates[0];
  const content = candidate?.content as Record<string, unknown> | undefined;
  const parts = (content?.parts as Array<Record<string, unknown>>) || [];
  
  let text = "";
  const toolCalls: ToolCall[] = [];

  for (const part of parts) {
    if (part.text) {
      text += part.text;
    }
    if (part.functionCall) {
      const fc = part.functionCall as Record<string, unknown>;
      toolCalls.push({
        id: `call_${fc.name}`,
        type: "function",
        function: {
          name: fc.name as string,
          arguments: JSON.stringify(fc.args || {}),
        },
      });
    }
  }

  // Check for error/safety blocks
  const finishReason = (candidate?.finishReason as string) || "STOP";
  if (finishReason === "SAFETY" || finishReason === "BLOCKED") {
    return {
      choices: [{
        message: {
          role: "assistant",
          content: "Content safety check failed. Dobara try karein. 😊",
        },
        finish_reason: "stop",
      }],
    };
  }

  return {
    choices: [{
      message: {
        role: "assistant",
        content: text || null,
        tool_calls: toolCalls.length > 0 ? toolCalls : null,
      },
      finish_reason: toolCalls.length > 0 ? "tool_calls" : "stop",
    }],
  };
}

// ─── Main Function: OpenAI-format Gemini Chat ────────────────────────────────

/**
 * Chat with Gemini using OpenAI-compatible message/tool format.
 * 
 * This allows lib/agent.ts to swap OpenRouter → Gemini with minimal changes.
 * 
 * @param oaiMessages - Messages in OpenAI format (system, user, assistant, tool)
 * @param tools - Optional tool definitions in OpenAI-compatible format
 * @param maxTokens - Max output tokens
 * @returns Response in OpenAI-compatible format
 */
export async function geminiChatOpenAI(
  oaiMessages: OpenAIMessage[],
  tools?: ToolDefinition[],
  maxTokens = 1024
): Promise<OpenAIResponse> {
  const key = getApiKey();
  if (!key) {
    throw new Error("GEMINI_API_KEY not configured in .env.local");
  }

  // Extract system instruction
  const systemMsg = oaiMessages.find((m) => m.role === "system");
  const otherMessages = oaiMessages.filter((m) => m.role !== "system");

  // Convert messages to Gemini format
  const contents = oaiToGeminiContents(otherMessages);

  // Build request body
  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature: 0.7,
    },
  };

  if (systemMsg?.content) {
    body.systemInstruction = {
      parts: [{ text: systemMsg.content }],
    };
  }

  if (tools && tools.length > 0) {
    body.tools = [
      {
        function_declarations: tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: {
            type: t.input_schema.type,
            properties: t.input_schema.properties,
            required: t.input_schema.required,
          },
        })),
      },
    ];
  }

  try {
    const res = await fetch(
      `${API_BASE}/models/${MODEL}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini error ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    
    // Check for error in response
    if (data.error) {
      const err = data.error as Record<string, unknown>;
      throw new Error(`Gemini: ${err.message || JSON.stringify(err)}`);
    }

    return geminiToOAIResponse(data);
  } catch (err) {
    logger.error("[Gemini] Error:", err);
    throw err;
  }
}
