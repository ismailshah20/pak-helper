/**
 * PakHelper Multi-Engine Search — Barrel Export
 *
 * Usage:
 *   import { searchWeb, searchUrls, searchResults } from "@/lib/search";
 *   import type { SearchResponse, SearchResultItem } from "@/lib/search";
 *
 * Features:
 *   - Searches Google, Bing, and DuckDuckGo in parallel
 *   - Collects URLs from all three engines
 *   - Deduplicates results by normalized URL
 *   - Returns structured JSON
 *   - No AI, no form filling
 */

export { searchWeb, searchUrls, searchResults } from "./engine";

export type {
  SearchResponse,
  SearchResultItem,
  SearchOptions,
} from "./types";
