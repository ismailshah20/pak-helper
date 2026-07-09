/**
 * Bing Search — Extracts result URLs from Bing's search results page.
 *
 * Parses the standard Bing results HTML with cheerio.
 * Falls back to the mobile version if desktop is blocked.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import type { SearchResultItem } from "./types";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

const USER_AGENT_MOBILE =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Mobile Safari/537.36";

/**
 * Search Bing and return result items with URLs, titles, and snippets.
 */
export async function searchBing(
  query: string,
  count: number = 5,
  timeoutMs: number = 10000,
): Promise<SearchResultItem[]> {
  const results: SearchResultItem[] = [];

  try {
    // Step 1: Try desktop Bing
    const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&count=${count + 5}&form=QBLH`;

    const { data: html } = await axios.get(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate",
        Referer: "https://www.bing.com/",
      },
      timeout: timeoutMs,
    });

    // Check if we got a CAPTCHA or redirect to bing.com without results
    if (html.includes("CAPTCHA") || html.length < 500) {
      return searchBingMobile(query, count, timeoutMs);
    }

    const $ = cheerio.load(html);

    // Bing desktop: results in .b_algo containers
    $(".b_algo").each((_, el) => {
      const $el = $(el);
      const titleEl = $el.find("h2 a");
      const title = titleEl.text().trim();
      const url = titleEl.attr("href") || "";
      const snippet = $el.find(".b_caption p, .b_lineclamp2, .b_secondaryText")
        .first()
        .text()
        .trim()
        .replace(/\s+/g, " ");

      if (title && url && url.startsWith("http")) {
        results.push({ title, url, snippet, source: "bing" });
      }
    });

    // If no results with .b_algo, try alternative selectors
    if (results.length === 0) {
      // Bing sometimes wraps results differently
      $("#b_results > li").each((_, el) => {
        const $el = $(el);
        const linkEl = $el.find("a[href^='http']").first();
        const title = linkEl.text().trim();
        const url = linkEl.attr("href") || "";
        const snippet = $el.find("p, .b_caption")
          .first()
          .text()
          .trim()
          .replace(/\s+/g, " ");

        // Filter out navigation/utility links
        if (
          title &&
          url &&
          url.startsWith("http") &&
          !url.includes("bing.com") &&
          title.length > 5
        ) {
          results.push({ title, url, snippet, source: "bing" });
        }
      });
    }

    // Bing sometimes includes its own URLs — filter those out
    const filtered = results.filter(
      (r) =>
        !r.url.includes("bing.com/search") &&
        !r.url.includes("bing.com/?"),
    );

    return filtered.slice(0, count);
  } catch (err) {
    // On timeout, try mobile
    if (
      axios.isAxiosError(err) &&
      (err.code === "ECONNABORTED" || err.code === "ECONNRESET")
    ) {
      return searchBingMobile(query, count, timeoutMs);
    }
    return results;
  }
}

/**
 * Mobile Bing search fallback — lighter HTML.
 */
async function searchBingMobile(
  query: string,
  count: number = 5,
  timeoutMs: number = 10000,
): Promise<SearchResultItem[]> {
  const results: SearchResultItem[] = [];

  try {
    const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&count=${count + 5}&form=QBLH&mkt=en-US`;

    const { data: html } = await axios.get(url, {
      headers: {
        "User-Agent": USER_AGENT_MOBILE,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: timeoutMs,
    });

    if (html.includes("CAPTCHA") || html.length < 500) {
      return results;
    }

    const $ = cheerio.load(html);

    // Mobile Bing: results in .b_algo or similar
    $(".b_algo, .b_ans, #b_results > .b_algo").each((_, el) => {
      const $el = $(el);
      const linkEl = $el.find("a[href^='http']").first();
      const title = linkEl.text().trim();
      const url = linkEl.attr("href") || "";
      const snippet = $el.find("p, .b_caption p")
        .first()
        .text()
        .trim()
        .replace(/\s+/g, " ");

      if (
        title &&
        url &&
        url.startsWith("http") &&
        !url.includes("bing.com/search")
      ) {
        results.push({ title, url, snippet, source: "bing" });
      }
    });

    return results.slice(0, count);
  } catch {
    return results;
  }
}
