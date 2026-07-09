/**
 * PakHelper Multi-Engine Search — Type Definitions
 *
 * Types for searching Google, Bing, and DuckDuckGo,
 * collecting URLs, deduplicating, and returning structured JSON.
 */

/** A single search result from any engine */
export interface SearchResultItem {
  /** Result title */
  title: string;
  /** Result URL */
  url: string;
  /** Text snippet / description */
  snippet: string;
  /** Which search engine produced this result */
  source: "google" | "bing" | "duckduckgo";
}

/** Response from the multi-engine search */
export interface SearchResponse {
  /** The original search query */
  query: string;
  /** Deduplicated search results */
  results: SearchResultItem[];
  /** Total number of unique results */
  totalResults: number;
  /** Which engines were successfully queried */
  sources: string[];
  /** How long the search took (ms) */
  durationMs: number;
  /** Per-engine error messages (if any) */
  errors: Record<string, string>;
}

/** Options for the search engine */
export interface SearchOptions {
  /** Search query string */
  query: string;
  /** Max results per engine (default: 5) */
  resultsPerEngine?: number;
  /** Total max unique results after dedup (default: 15) */
  maxResults?: number;
  /** Timeout per engine in ms (default: 10000) */
  timeout?: number;
  /** Whether to include engine name in dedup key (default: false) */
  keepSourceDuplicates?: boolean;
}
