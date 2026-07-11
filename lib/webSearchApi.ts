/**
 * Web Search API — 3-tier fallback: Playwright DDG → You.com → Cheerio/Google
 *
 * Priority:
 *   1. Playwright DuckDuckGo search (real browser bypasses CAPTCHA)
 *   2. You.com API (requires YOUCOM_API_KEY)
 *   3. Cheerio DuckDuckGo / Google scraping (free, no API key)
 *
 * Playwright is preferred because it spawns a real Chromium browser, which
 * avoids CAPTCHA blocks that plague HTTP-based scraping.
 *
 * NOTE: Puppeteer was previously used but has been fully migrated to Playwright.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import { youSearch } from "./youSearch";
import { logger } from "@/lib/logger";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface SearchResponse {
  answer: string;
  results: SearchResult[];
}

// ── Tier 1: Playwright DuckDuckGo Search (real browser, bypasses CAPTCHA) ──
async function playwrightDuckDuckGoSearch(query: string): Promise<SearchResponse> {
  const TIMEOUT_MS = 12000;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const result = await Promise.race([
      actualPlaywrightSearch(query),
      new Promise<SearchResponse>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("Playwright timeout")), TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timeoutId);
    return result;
  } catch {
    clearTimeout(timeoutId);
    return { answer: "", results: [] };
  }
}

async function actualPlaywrightSearch(query: string): Promise<SearchResponse> {
  try {
    // Dynamic import — Playwright is heavy, only load when needed
    const { chromium } = await import("playwright");

    const browser = await chromium.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    try {
      const context = await browser.newContext({ userAgent: USER_AGENT });
      const page = await context.newPage();

      // Navigate to DuckDuckGo HTML search
      // Use domcontentloaded instead of networkidle — DDG keeps long-polling connections open
      await page.goto(
        `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
        { waitUntil: "domcontentloaded", timeout: 15000 }
      );

      // Small extra wait to let results render after DOM is ready
      await page.waitForTimeout(1500);

      // Extract search results from the page
      const results = await page.evaluate(() => {
        const items: { title: string; url: string; snippet: string }[] = [];
        const resultElements = document.querySelectorAll(
          ".result, .results_links, .web-result, .result--more, article"
        );

        resultElements.forEach((el) => {
          const titleEl =
            el.querySelector(".result__title") ||
            el.querySelector(".result__a") ||
            el.querySelector("h2") ||
            el.querySelector("a");
          const title = titleEl?.textContent?.trim() || "";
          if (!title || title.length < 3) return;

          const linkEl = el.querySelector("a.result__url, a.result__a, a");
          const href = linkEl?.getAttribute("href") || "";
          let resultUrl = "";
          const urlMatch = href.match(/uddg=([^&]+)/);
          if (urlMatch) {
            resultUrl = decodeURIComponent(urlMatch[1]);
          } else if (href.startsWith("http")) {
            resultUrl = href;
          }

          const snippetEl = el.querySelector(".result__snippet, .result__body, p");
          const snippet = snippetEl?.textContent?.trim().replace(/\s+/g, " ") || "";

          if (title && resultUrl) {
            items.push({ title, url: resultUrl, snippet });
          }
        });
        return items;
      });

      if (results.length === 0) {
        return { answer: "", results: [] };
      }

      const answer = results
        .slice(0, 6)
        .map((r, i) => `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}`)
        .join("\n\n");

      return { answer, results: results.slice(0, 6) };
    } finally {
      await browser.close().catch(() => {});
    }
  } catch (err) {
    logger.error("[webSearchApi] Playwright search failed:", err instanceof Error ? err.message : err);
    return { answer: "", results: [] };
  }
}

// ── Tier 2: Cheerio DuckDuckGo scraping (lighter, but often blocked) ──
async function cheerioDuckDuckGoSearch(query: string): Promise<SearchResponse> {
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

    const { data: html } = await axios.get(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: 8000,
    });

    if (html.includes("anomaly-modal") || html.includes("challenge-form")) {
      logger.log("[webSearchApi] Cheerio DDG: CAPTCHA challenge");
      return { answer: "", results: [] };
    }

    const $ = cheerio.load(html);
    const results: SearchResult[] = [];

    $(".result, .results_links, .web-result").each((_, el) => {
      const $el = $(el);
      const titleEl = $el.find(".result__title, .result__a, a.result__url").first();
      const title = titleEl.text().trim();
      if (!title || title.length < 3) return;

      const linkEl = $el.find(".result__title a, .result__a").first();
      const href = linkEl.attr("href") || "";
      const urlMatch = href.match(/uddg=([^&]+)/);
      const resultUrl = urlMatch
        ? decodeURIComponent(urlMatch[1])
        : href.startsWith("http")
          ? href
          : "";

      const snippetEl = $el.find(".result__snippet, .result__body").first();
      const snippet = snippetEl.text().trim().replace(/\s+/g, " ");

      if (title && resultUrl) {
        results.push({ title, url: resultUrl, snippet });
      }
    });

    if (results.length === 0) return { answer: "", results: [] };

    const answer = results
      .slice(0, 5)
      .map((r, i) => `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}`)
      .join("\n\n");

    return { answer, results: results.slice(0, 5) };
  } catch (err) {
    logger.error("[webSearchApi] Cheerio DDG failed:", err instanceof Error ? err.message : err);
    return { answer: "", results: [] };
  }
}

// ── Tier 3: Google mobile search (fallback) ──
async function googleSearch(query: string): Promise<SearchResponse> {
  try {
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=5&hl=en`;
    const { data: html } = await axios.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Mobile Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: 8000,
    });

    if (html.includes("sorry") || html.includes("captcha") || html.includes("unusual traffic")) {
      logger.log("[webSearchApi] Google CAPTCHA block");
      return { answer: "", results: [] };
    }

    const $ = cheerio.load(html);
    const results: SearchResult[] = [];

    $("div.g, div[data-sokoban-container]").each((_, el) => {
      const $el = $(el);
      const linkEl = $el.find("a[href^='http']").first();
      const titleEl = $el.find("h3").first();
      const snippetEl = $el.find(".VwiC3b, .IsZvec, span.aCOpRe").first();

      const title = titleEl.text().trim();
      const resultUrl = linkEl.attr("href") || "";
      const snippet = snippetEl.text().trim().replace(/\s+/g, " ");

      if (title && resultUrl && resultUrl.startsWith("http")) {
        results.push({ title, url: resultUrl, snippet });
      }
    });

    if (results.length > 0) {
      const answer = results
        .slice(0, 5)
        .map((r, i) => `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}`)
        .join("\n\n");
      return { answer, results: results.slice(0, 5) };
    }

    return { answer: "", results: [] };
  } catch (err) {
    logger.error("[webSearchApi] Google search failed:", err instanceof Error ? err.message : err);
    return { answer: "", results: [] };
  }
}

/**
 * Main search entry point — 3-tier fallback:
 *   1. Playwright DuckDuckGo (real browser, bypasses CAPTCHA)
 *   2. You.com API (requires YOUCOM_API_KEY)
 *   3. Cheerio DuckDuckGo / Google scraping (last resort)
 */
export async function webSearchWithFallback(query: string): Promise<SearchResponse> {
  // ── Tier 1: Playwright DuckDuckGo (real browser, bypasses CAPTCHA) ──
  logger.log(`[webSearchApi] Trying Playwright DDG for: ${query.slice(0, 60)}...`);
  const playwrightResult = await playwrightDuckDuckGoSearch(query);
  if (playwrightResult.results.length > 0) {
    logger.log(`[webSearchApi] Playwright DDG: ${playwrightResult.results.length} results ✅`);
    return playwrightResult;
  }

  // ── Tier 2: You.com API ──
  if (process.env.YOUCOM_API_KEY) {
    logger.log("[webSearchApi] Trying You.com...");
    const youResult = await youSearch(query);
    if (youResult.results.length > 0) {
      logger.log(`[webSearchApi] You.com: ${youResult.results.length} results ✅`);
      return youResult;
    }
  }

  // ── Tier 3: Cheerio DuckDuckGo (scraping fallback) ──
  logger.log("[webSearchApi] Trying Cheerio DDG...");
  const cheerioResult = await cheerioDuckDuckGoSearch(query);
  if (cheerioResult.results.length > 0) {
    return cheerioResult;
  }

  // ── Tier 4: Google scraping (last resort) ──
  logger.log("[webSearchApi] Trying Google...");
  const googleResult = await googleSearch(query);
  if (googleResult.results.length > 0) {
    return googleResult;
  }

  logger.log("[webSearchApi] All search tiers failed");
  return { answer: "No search results found.", results: [] };
}
