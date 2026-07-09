/**
 * Google Search — Extracts result URLs from Google's mobile search page.
 *
 * Uses a mobile user-agent to get the lighter HTML version, then
 * parses result links with cheerio.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import type { SearchResultItem } from "./types";

const USER_AGENT_MOBILE =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Mobile Safari/537.36";

const USER_AGENT_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

/**
 * Search Google and return result items with URLs, titles, and snippets.
 * Tries mobile first, then desktop as fallback.
 */
export async function searchGoogle(
  query: string,
  count: number = 5,
  timeoutMs: number = 10000,
): Promise<SearchResultItem[]> {
  const results: SearchResultItem[] = [];

  try {
    // Step 1: Try mobile Google search (lighter HTML, easier to parse)
    const mobileUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=${count + 2}&hl=en`;

    const { data: html } = await axios.get(mobileUrl, {
      headers: {
        "User-Agent": USER_AGENT_MOBILE,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate",
      },
      timeout: timeoutMs,
    });

    // Detect CAPTCHA block
    if (
      html.includes("sorry") ||
      html.includes("captcha") ||
      html.includes("unusual traffic") ||
      html.includes("_captcha")
    ) {
      // Fall through to desktop attempt
      return searchGoogleDesktop(query, count, timeoutMs);
    }

    const $ = cheerio.load(html);

    // Google mobile: results are in div.g, with h3 for titles
    $("div.g, div[data-sokoban-container]").each((_, el) => {
      const $el = $(el);
      const linkEl = $el.find("a[href^='http']").first();
      const titleEl = $el.find("h3").first();
      const snippetEl = $el.find(".VwiC3b, .IsZvec, span.aCOpRe").first();

      const title = titleEl.text().trim();
      const url = linkEl.attr("href") || "";
      const snippet = snippetEl.text().trim().replace(/\s+/g, " ");

      if (title && url && url.startsWith("http")) {
        results.push({ title, url, snippet, source: "google" });
      }
    });

    if (results.length > 0) {
      return results.slice(0, count);
    }

    // No results on mobile — try desktop
    return searchGoogleDesktop(query, count, timeoutMs);
  } catch (err) {
    // On timeout or error, try desktop as fallback
    if (
      axios.isAxiosError(err) &&
      (err.code === "ECONNABORTED" || err.code === "ECONNRESET")
    ) {
      return searchGoogleDesktop(query, count, timeoutMs);
    }
    return results;
  }
}

/**
 * Desktop Google search fallback — uses different selectors.
 */
async function searchGoogleDesktop(
  query: string,
  count: number = 5,
  timeoutMs: number = 10000,
): Promise<SearchResultItem[]> {
  const results: SearchResultItem[] = [];

  try {
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=${count + 2}&hl=en`;

    const { data: html } = await axios.get(url, {
      headers: {
        "User-Agent": USER_AGENT_DESKTOP,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: timeoutMs,
    });

    if (
      html.includes("sorry") ||
      html.includes("captcha") ||
      html.includes("unusual traffic")
    ) {
      return results;
    }

    const $ = cheerio.load(html);

    // Desktop: results in div#search, h3 a
    $("#search a[href^='http']").each((_, el) => {
      const $a = $(el);
      const title = $a.text().trim();
      const url = $a.attr("href") || "";
      const snippet = $a.closest("div").find(".VwiC3b, .IsZvec").first().text().trim().replace(/\s+/g, " ");

      if (title && url && url.startsWith("http")) {
        results.push({ title, url, snippet, source: "google" });
      }
    });

    // If no results from the above, try alternative selector
    if (results.length === 0) {
      $("div.g, div[data-sokoban-container]").each((_, el) => {
        const $el = $(el);
        const linkEl = $el.find("a[href^='http']").first();
        const titleEl = $el.find("h3").first();
        const snippetEl = $el.find(".VwiC3b, .IsZvec, span.aCOpRe").first();

        const title = titleEl.text().trim();
        const url = linkEl.attr("href") || "";
        const snippet = snippetEl.text().trim().replace(/\s+/g, " ");

        if (title && url && url.startsWith("http")) {
          results.push({ title, url, snippet, source: "google" });
        }
      });
    }

    return results.slice(0, count);
  } catch {
    return results;
  }
}
