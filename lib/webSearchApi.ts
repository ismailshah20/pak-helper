/**
 * Web Search API — 4-tier fallback: Puppeteer DDG → You.com → Cheerio DDG → Google
 *
 * Priority:
 *   1. Puppeteer DuckDuckGo search (real browser bypasses CAPTCHA)
 *   2. You.com API (requires YOUCOM_API_KEY)
 *   3. Cheerio DuckDuckGo scraping (free, no API key)
 *   4. Google mobile search (free, no API key)
 *
 * Puppeteer is preferred because it spawns a real Chrome browser, which
 * avoids CAPTCHA blocks that plague HTTP-based scraping.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import { youSearch } from "./youSearch";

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

// ── Environment detection — Puppeteer skipped in WSL/headless environments ──
// In WSL, Chrome is usually not accessible without DISPLAY, causing puppeteer.launch()
// to hang for 10+ seconds. Detect and skip Puppeteer to fall through to Cheerio/Google.
const CAN_USE_PUPPETEER = (() => {
  try {
    if (typeof process === "undefined") return false;
    // WSL detection
    if (process.env.WSL_DISTRO_NAME) {
      // In WSL, only use Puppeteer if DISPLAY is set (GUI available)
      if (!process.env.DISPLAY) return false;
    }
    return true;
  } catch {
    return false;
  }
})();

// ── Tier 1: Puppeteer DuckDuckGo Search (real browser, bypasses CAPTCHA) ──
async function puppeteerDuckDuckGoSearch(query: string): Promise<SearchResponse> {
  // Wrap the whole Puppeteer operation in a 12-second timeout
  // In WSL / headless environments, puppeteer.launch() can hang if no Chrome is found
  const TIMEOUT_MS = 12000;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      actualPuppeteerSearch(query),
      new Promise<SearchResponse>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("Puppeteer timeout")), TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timeoutId);
    return result;
  } catch {
    clearTimeout(timeoutId);
    return { answer: "", results: [] };
  }
}

async function actualPuppeteerSearch(query: string): Promise<SearchResponse> {
  try {
    // Dynamic import — Puppeteer is heavy, only load when needed
    const puppeteer = await import("puppeteer");

    const browser = await puppeteer.default.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    try {
      const page = await browser.newPage();
      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36"
      );

      // Navigate to DuckDuckGo HTML search
      await page.goto(
        `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
        { waitUntil: "networkidle0", timeout: 15000 }
      );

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
      // Close browser only once here (on success or failure)
      await browser.close().catch(() => {});
    }
  } catch (err) {
    console.error("[webSearchApi] Puppeteer search failed:", err instanceof Error ? err.message : err);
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
      console.log("[webSearchApi] Cheerio DDG: CAPTCHA challenge");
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
    console.error("[webSearchApi] Cheerio DDG failed:", err instanceof Error ? err.message : err);
    return { answer: "", results: [] };
  }
}

// ── Tier 3: You.com API ──
// (youSearch is imported above and used internally by webSearchWithFallback)

// ── Tier 4: Google mobile search (fallback) ──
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
      console.log("[webSearchApi] Google CAPTCHA block");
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
    console.error("[webSearchApi] Google search failed:", err instanceof Error ? err.message : err);
    return { answer: "", results: [] };
  }
}

/**
 * Main search entry point — 4-tier fallback:
 *   1. Puppeteer DuckDuckGo (real browser, bypasses CAPTCHA — BEST, but skipped in WSL/headless)
 *   2. You.com API (requires YOUCOM_API_KEY)
 *   3. Cheerio DuckDuckGo scraping (lighter but often blocked)
 *   4. Google mobile scraping (last resort)
 */
export async function webSearchWithFallback(query: string): Promise<SearchResponse> {
  // ── Tier 1: Puppeteer DuckDuckGo (real browser, bypasses CAPTCHA) ──
  if (CAN_USE_PUPPETEER) {
    console.log(`[webSearchApi] Trying Puppeteer DDG for: ${query.slice(0, 60)}...`);
    const puppeteerResult = await puppeteerDuckDuckGoSearch(query);
    if (puppeteerResult.results.length > 0) {
      console.log(`[webSearchApi] Puppeteer DDG: ${puppeteerResult.results.length} results ✅`);
      return puppeteerResult;
    }
  } else {
    console.log("[webSearchApi] Skipping Puppeteer (WSL/headless) — fall through to Cheerio/Google...");
  }

  // ── Tier 2: You.com API ──
  if (process.env.YOUCOM_API_KEY) {
    console.log("[webSearchApi] Trying You.com...");
    const youResult = await youSearch(query);
    if (youResult.results.length > 0) {
      console.log(`[webSearchApi] You.com: ${youResult.results.length} results ✅`);
      return youResult;
    }
  }

  // ── Tier 3: Cheerio DuckDuckGo (scraping fallback) ──
  console.log("[webSearchApi] Trying Cheerio DDG...");
  const cheerioResult = await cheerioDuckDuckGoSearch(query);
  if (cheerioResult.results.length > 0) {
    return cheerioResult;
  }

  // ── Tier 4: Google scraping (last resort) ──
  console.log("[webSearchApi] Trying Google...");
  const googleResult = await googleSearch(query);
  if (googleResult.results.length > 0) {
    return googleResult;
  }

  console.log("[webSearchApi] All search tiers failed");
  return { answer: "No search results found.", results: [] };
}
