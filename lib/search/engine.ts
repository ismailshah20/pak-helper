/**
 * PakHelper Multi-Engine Search — Orchestrator
 *
 * Runs Google, Bing, and DuckDuckGo searches in parallel,
 * deduplicates result URLs, and returns a clean structured JSON response.
 *
 * Core features:
 *   - Parallel search across all 3 engines
 *   - URL deduplication (normalized: strip trailing slash, www, protocol)
 *   - Per-engine error isolation (one failing engine doesn't block others)
 *   - Clean structured output with no AI processing
 */

import { searchGoogle } from "./google";
import { searchBing } from "./bing";
import { searchDuckDuckGo } from "./duckduckgo";
import type { SearchResponse, SearchOptions, SearchResultItem } from "./types";
import { logger } from "@/lib/logger";

/**
 * Normalize a URL for deduplication.
 *
 * Strips protocol (http/https), www prefix, trailing slashes,
 * and query params to compare URLs from different engines as equal.
 *
 * Examples:
 *   https://example.com/page/ vs http://www.example.com/page → example.com/page
 *   https://github.com/foo    vs https://github.com/foo?ref=search → github.com/foo
 */
export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    // Strip protocol (http vs https)
    let host = parsed.hostname;
    // Strip www prefix
    if (host.startsWith("www.")) {
      host = host.slice(4);
    }
    // Strip trailing slash from path
    // If path is just "/", omit it entirely
    let path = parsed.pathname;
    if (path === "/") {
      path = "";
    } else if (path.endsWith("/") && path.length > 1) {
      path = path.slice(0, -1);
    }
    // Keep fragment-less normalized form (no query params, no hash)
    return `${host}${path}`.toLowerCase();
  } catch {
    // If URL parsing fails, return original lowercased
    return url.toLowerCase().trim();
  }
}

/**
 * Deduplicate an array of search results by normalized URL.
 *
 * When multiple engines return the same URL (with different source tags),
 * the first occurrence (in array order) is kept. Sources are merged.
 *
 * @param results - Array of results from all engines
 * @param keepSourceDuplicates - If true, keeps results from different
 *   engines even if URL is the same (adds source tag to URL for uniqueness)
 */
export function deduplicateResults(
  results: SearchResultItem[],
  keepSourceDuplicates: boolean = false,
): SearchResultItem[] {
  const seen = new Set<string>();
  const unique: SearchResultItem[] = [];

  for (const item of results) {
    let key: string;

    if (keepSourceDuplicates) {
      key = `${item.source}:${normalizeUrl(item.url)}`;
    } else {
      key = normalizeUrl(item.url);
    }

    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }

  return unique;
}

/**
 * Run a single search engine with error isolation.
 * Returns results array and captures any error message without throwing.
 */
async function runEngine(
  name: string,
  fn: (query: string, count: number, timeout: number) => Promise<SearchResultItem[]>,
  query: string,
  count: number,
  timeout: number,
): Promise<{ results: SearchResultItem[]; error: string | null }> {
  const start = performance.now();
  try {
    const results = await fn(query, count, timeout);
    const elapsed = Math.round(performance.now() - start);
    logger.log(
      `[search] ${name}: ${results.length} results in ${elapsed}ms ${results.length > 0 ? "✅" : "⚠️"}`,
    );
    return { results, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn(`[search] ${name} failed: ${msg}`);
    return { results: [], error: msg };
  }
}

/**
 * Run a multi-engine web search.
 *
 * Searches Google, Bing, and DuckDuckGo in parallel, extracts result URLs,
 * deduplicates them, and returns a structured JSON response.
 *
 * @example
 * ```ts
 * const result = await searchWeb({ query: "best laptops 2025" });
 * console.log(result.results.map(r => r.url));
 * ```
 */
export async function searchWeb(options: SearchOptions): Promise<SearchResponse> {
  const {
    query,
    resultsPerEngine = 5,
    maxResults = 15,
    timeout = 10000,
    keepSourceDuplicates = false,
  } = options;

  if (!query || typeof query !== "string" || query.trim().length === 0) {
    return {
      query: query ?? "",
      results: [],
      totalResults: 0,
      sources: [],
      durationMs: 0,
      errors: { query: "Search query is required" },
    };
  }

  const startTime = performance.now();

  // ── Run all three engines in parallel ────────────────────────────────
  const [googleResult, bingResult, ddgResult] = await Promise.all([
    runEngine("google", searchGoogle, query, resultsPerEngine, timeout),
    runEngine("bing", searchBing, query, resultsPerEngine, timeout),
    runEngine("duckduckgo", searchDuckDuckGo, query, resultsPerEngine, timeout),
  ]);

  // ── Collect all results ──────────────────────────────────────────────
  const allResults: SearchResultItem[] = [
    ...googleResult.results,
    ...bingResult.results,
    ...ddgResult.results,
  ];

  // ── Deduplicate ──────────────────────────────────────────────────────
  const uniqueResults = deduplicateResults(allResults, keepSourceDuplicates);
  const finalResults = uniqueResults.slice(0, maxResults);

  // ── Build error map ──────────────────────────────────────────────────
  const errors: Record<string, string> = {};
  if (googleResult.error) errors.google = googleResult.error;
  if (bingResult.error) errors.bing = bingResult.error;
  if (ddgResult.error) errors.duckduckgo = ddgResult.error;

  // ── Collect successful sources ───────────────────────────────────────
  const sources: string[] = [];
  if (googleResult.results.length > 0) sources.push("google");
  if (bingResult.results.length > 0) sources.push("bing");
  if (ddgResult.results.length > 0) sources.push("duckduckgo");

  const durationMs = Math.round(performance.now() - startTime);

  logger.log(
    `[search] Total: ${finalResults.length} unique results from ${sources.length} sources in ${durationMs}ms`,
  );

  return {
    query,
    results: finalResults,
    totalResults: finalResults.length,
    sources,
    durationMs,
    errors,
  };
}

/**
 * Convenience function — returns just the unique URLs from a search.
 *
 * @example
 * ```ts
 * const urls = await searchUrls("typescript tutorials");
 * // ["https://...", "https://...", ...]
 * ```
 */
export async function searchUrls(
  query: string,
  maxResults: number = 15,
): Promise<string[]> {
  const result = await searchWeb({ query, maxResults });
  return result.results.map((r) => r.url);
}

/**
 * Convenience function — returns unique results without source tags.
 *
 * @example
 * ```ts
 * const results = await searchResults("best laptops 2025");
 * results.forEach(r => console.log(`${r.title}: ${r.url}`));
 * ```
 */
export async function searchResults(
  query: string,
  maxResults: number = 15,
): Promise<SearchResultItem[]> {
  const result = await searchWeb({ query, maxResults });
  return result.results;
}
