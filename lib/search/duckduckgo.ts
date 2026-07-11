/**
 * DuckDuckGo Search — Extracts result URLs from DuckDuckGo's HTML search page.
 *
 * Uses the lightweight HTML version (html.duckduckgo.com) which returns
 * clean, parseable results without JavaScript rendering.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import type { SearchResultItem } from "./types";
import { logger } from "@/lib/logger";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

/**
 * Search DuckDuckGo and return result items with URLs, titles, and snippets.
 * Uses the non-JS HTML version for reliable parsing.
 */
export async function searchDuckDuckGo(
  query: string,
  count: number = 5,
  timeoutMs: number = 10000,
): Promise<SearchResultItem[]> {
  const results: SearchResultItem[] = [];

  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

    const { data: html } = await axios.get(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate",
      },
      timeout: timeoutMs,
    });

    // Detect CAPTCHA / challenge page
    if (
      html.includes("anomaly-modal") ||
      html.includes("challenge-form") ||
      html.includes("ddg_loading")
    ) {
      logger.warn("[searchDuckDuckGo] CAPTCHA or challenge page detected");
      return results;
    }

    const $ = cheerio.load(html);

    // DuckDuckGo HTML: results in .result containers
    $(
      ".result, .results_links, .web-result, .result--more, article.result",
    ).each((_, el) => {
      const $el = $(el);

      // Extract title
      const titleEl = $el.find(
        ".result__title, .result__a, h2, .result__title a",
      ).first();
      const title = titleEl.text().trim();
      if (!title || title.length < 3) return;

      // Extract URL from redirect link
      const linkEl =
        $el.find(
          "a.result__url, a.result__a, .result__title a, a[href^='http']",
        ).first();
      const href = linkEl.attr("href") || "";

      let resultUrl = "";

      // DuckDuckGo wraps URLs in /uddg= redirects
      const urlMatch = href.match(/uddg=([^&]+)/);
      if (urlMatch) {
        resultUrl = decodeURIComponent(urlMatch[1]);
      } else if (href.startsWith("http")) {
        resultUrl = href;
      }

      // Also check for redirect link pattern: //duckduckgo.com/l/?uddg=...
      if (!resultUrl) {
        const redirectLink = $el.find("a[href*='uddg=']").attr("href") || "";
        const redirectMatch = redirectLink.match(/uddg=([^&]+)/);
        if (redirectMatch) {
          resultUrl = decodeURIComponent(redirectMatch[1]);
        }
      }

      // Extract snippet
      const snippetEl = $el.find(
        ".result__snippet, .result__body, .snippet, .result__snippet p",
      ).first();
      const snippet = snippetEl
        .text()
        .trim()
        .replace(/\s+/g, " ");

      if (title && resultUrl && resultUrl.startsWith("http")) {
        results.push({
          title,
          url: resultUrl,
          snippet,
          source: "duckduckgo",
        });
      }
    });

    // If no results with standard selectors, try the flat link approach
    if (results.length === 0) {
      $("a[href*='uddg=']").each((_, el) => {
        const $a = $(el);
        const title = $a.text().trim();
        const href = $a.attr("href") || "";
        const urlMatch = href.match(/uddg=([^&]+)/);

        if (urlMatch && title) {
          const resultUrl = decodeURIComponent(urlMatch[1]);
          if (resultUrl.startsWith("http")) {
            const snippet = $a
              .closest(".result, .results_links")
              .find(".result__snippet, p")
              .first()
              .text()
              .trim()
              .replace(/\s+/g, " ");

            results.push({
              title,
              url: resultUrl,
              snippet,
              source: "duckduckgo",
            });
          }
        }
      });
    }

    return results.slice(0, count);
  } catch (err) {
    logger.warn(
      "[searchDuckDuckGo] Error:",
      err instanceof Error ? err.message : String(err),
    );
    return results;
  }
}
