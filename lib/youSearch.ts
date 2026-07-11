import { logger } from "@/lib/logger";
/**
 * You.com Web Search API wrapper
 *
 * Uses the native fetch() API instead of axios for better compatibility
 * in Node.js / Next.js environments.
 *
 * Docs: https://you.com/docs/api-reference/search/v1-search
 */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface SearchResponse {
  answer: string;
  results: SearchResult[];
}

const BASE_URL = "https://ydc-index.io/v1/search";

/**
 * Search the web using You.com API.
 * Returns structured search results with titles, URLs, and snippets.
 * Falls back gracefully if API key is missing or request fails.
 */
export async function youSearch(query: string, count: number = 8): Promise<SearchResponse> {
  const apiKey = process.env.YOUCOM_API_KEY;
  if (!apiKey) {
    logger.warn(
      "[youSearch] You.com search disabled — no API key set. " +
      "Add YOUCOM_API_KEY to .env.local for enhanced search results."
    );
    return { answer: "", results: [] };
  }

  try {
    const url = `${BASE_URL}?${new URLSearchParams({ query, count: String(count) })}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const response = await fetch(url, {
      headers: { "X-API-Key": apiKey },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      logger.error(`[youSearch] HTTP ${response.status}: ${response.statusText}`);
      return { answer: "", results: [] };
    }

    const data = await response.json();

    const webResults: SearchResult[] = (data?.results?.web || []).map(
      (item: { title?: string; url?: string; description?: string; snippets?: string[] }) => ({
        title: item.title || "",
        url: item.url || "",
        snippet: item.description || (item.snippets && item.snippets[0]) || "",
      })
    ).filter((r: SearchResult) => r.title && r.url);

    if (webResults.length === 0) {
      logger.log("[youSearch] No results in response");
      return { answer: "No search results found.", results: [] };
    }

    const answer = webResults
      .slice(0, 5)
      .map((r: SearchResult, i: number) => `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}`)
      .join("\n\n");

    return { answer, results: webResults };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error("[youSearch] Failed:", msg);
    return { answer: "", results: [] };
  }
}
