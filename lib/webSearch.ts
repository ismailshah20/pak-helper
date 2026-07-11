/**
 * Web Search with AI synthesis — uses Google Gemini API (free).
 */

import { webSearchWithFallback } from "./webSearchApi";
import { callGemini } from "./gemini";
import { logger } from "@/lib/logger";

async function callAI(system: string, user: string, maxTokens = 1024): Promise<string> {
  return callGemini(
    [{ role: "user", content: `${system}\n\n${user}` }],
    "You are a helpful Pakistani assistant. Answer in Roman Urdu."
  );
}

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface SearchResponse {
  answer: string;
  results: SearchResult[];
}

export async function searchWithClaude(query: string): Promise<SearchResponse> {
  try {
    // ── Step 1: Try DuckDuckGo web search ──
    const ddgResults = await webSearchWithFallback(query);
    if (ddgResults.results.length > 0) {
      // We have real web results — use Claude to synthesize an answer
      const searchContext = ddgResults.results
        .slice(0, 5)
        .map((r) => `Title: ${r.title}\nURL: ${r.url}\nSnippet: ${r.snippet}`)
        .join("\n\n");

      const answer = await callAI(
        "Roman Urdu mein jawab do. Results se relevant facts do aur sources batao.",
        `Yeh web search results hain:\n\n${searchContext}\n\nUser ka sawaal: ${query}`
      );

      return { answer, results: ddgResults.results.slice(0, 5) };
    }

    // ── Step 2: Fallback — use Claude's training knowledge ──
    const answer = await callAI(
      "Roman Urdu mein batao (Pakistan context).",
      query,
      800
    );

    return { answer: answer || "Information available nahi hai.", results: [] };
  } catch (err) {
    logger.error("[webSearch] Error:", err);
    return { answer: "Website check nahi ho saka. Baad mein try karo.", results: [] };
  }
}

export async function checkAdmissionStatus(universityName: string): Promise<SearchResponse> {
  return searchWithClaude(`${universityName} university Pakistan admission 2025 open programs requirements deadline fee`);
}

export async function checkNadraAppointment(): Promise<SearchResponse> {
  return searchWithClaude("NADRA appointment availability 2025 online booking process Pakistan");
}

export async function checkFBRStatus(cnic: string): Promise<SearchResponse> {
  return searchWithClaude(`FBR filer status check 2025 CNIC ${cnic} iris.fbr.gov.pk`);
}

export async function searchJobs(title: string, city: string): Promise<SearchResponse> {
  return searchWithClaude(`${title} jobs in ${city || "Pakistan"} 2025 site:linkedin.com/jobs OR site:rozee.pk OR site:mustakbil.com OR site:brightspyre.com OR site:pk.indeed.com apply vacancy`);
}
