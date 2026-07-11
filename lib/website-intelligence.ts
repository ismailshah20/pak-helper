/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PakHelper Website Intelligence Service
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * When a user provides any URL, this service:
 *   1. Fetches the page HTML
 *   2. Extracts: title, meta description, headings, visible text, links, buttons, forms
 *   3. Sends extracted content to Gemini AI
 *   4. Gemini classifies the page (Job, Internship, Admission, etc.) with confidence
 *   5. Gemini extracts structured fields (title, org, salary, deadline, etc.)
 *   6. Returns production-ready JSON
 *
 * Includes:
 *   - In-memory LRU cache with TTL
 *   - Exponential-backoff retries with jitter
 *   - Request timeout handling
 *   - Structured server-side logging
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import * as cheerio from "cheerio";
import { logger } from "@/lib/logger";

// ─── Types ───────────────────────────────────────────────────────────────────

export type WebsiteType =
  | "Job"
  | "Internship"
  | "Admission"
  | "Scholarship"
  | "Visa"
  | "Government Form"
  | "Event"
  | "Registration"
  | "Tender"
  | "Loan"
  | "Course"
  | "Unknown";

export interface WebsiteIntelligence {
  /** Classified page type */
  type: WebsiteType;
  /** Confidence score 0–100 */
  confidence: number;
  /** Page / listing title */
  title: string;
  /** Organization / company / university name */
  organization: string;
  /** Application / deadline date (human-readable) */
  deadline: string;
  /** Salary / stipend / package info */
  salary: string;
  /** List of required documents */
  documents: string[];
  /** Eligibility criteria */
  eligibility: string;
  /** Page / listing description or summary */
  description: string;
  /** URL to apply */
  applyUrl: string;
  /** Fee information */
  fees: string;
  /** Benefits / perks */
  benefits: string;
  /** Location */
  location: string;
  /** Contact information */
  contact: string;
  /** Any important notes */
  importantNotes: string;
}

/** Raw content extracted from a page before AI analysis */
interface PageExtract {
  url: string;
  title: string;
  metaDescription: string;
  headings: string[];
  visibleText: string;
  links: { text: string; href: string }[];
  buttons: string[];
  forms: { action: string; method: string; fields: number }[];
  htmlSnippet: string;
}

/** Cache entry with TTL */
interface CacheEntry {
  data: WebsiteIntelligence;
  expiresAt: number;
}

// ─── Error types ─────────────────────────────────────────────────────────────

export class WebsiteIntelligenceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "FETCH_FAILED"
      | "PARSE_FAILED"
      | "AI_FAILED"
      | "TIMEOUT"
      | "INVALID_URL",
  ) {
    super(message);
    this.name = "WebsiteIntelligenceError";
  }
}

// ─── Configuration ───────────────────────────────────────────────────────────

const CONFIG = {
  /** Max time (ms) to wait for page fetch */
  FETCH_TIMEOUT: 15_000,
  /** Max time (ms) to wait for Gemini response */
  AI_TIMEOUT: 30_000,
  /** Cache TTL in milliseconds (15 minutes) */
  CACHE_TTL: 15 * 60 * 1000,
  /** Max number of cached entries */
  MAX_CACHE_SIZE: 200,
  /** Max retries for Gemini calls */
  MAX_RETRIES: 3,
  /** Base retry delay (ms) */
  BASE_RETRY_MS: 1_000,
  /** Max visible-text characters sent to Gemini */
  MAX_TEXT_CHARS: 8_000,
  /** User agent for HTTP requests */
  USER_AGENT:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 PakHelper/1.0",
};

// ─── Logger ──────────────────────────────────────────────────────────────────

const PREFIX = "[WebsiteIntel]";

function log(level: "info" | "warn" | "error", message: string, meta?: Record<string, unknown>): void {
  const ts = new Date().toISOString();
  const base = `${ts} ${PREFIX} ${message}`;
  if (level === "error") {
    logger.error(base, meta ? JSON.stringify(meta, null, 0) : "");
  } else if (level === "warn") {
    logger.warn(base, meta ? JSON.stringify(meta, null, 0) : "");
  } else {
    logger.log(base, meta ? JSON.stringify(meta, null, 0) : "");
  }
}

// ─── In-Memory Cache ─────────────────────────────────────────────────────────

const cache = new Map<string, CacheEntry>();

function getCached(url: string): WebsiteIntelligence | null {
  const entry = cache.get(url);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(url);
    return null;
  }
  return entry.data;
}

function setCache(url: string, data: WebsiteIntelligence): void {
  // Evict oldest entries if at capacity
  if (cache.size >= CONFIG.MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(url, { data, expiresAt: Date.now() + CONFIG.CACHE_TTL });
}

function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    // Strip trailing slash, hash, and www. for better cache hits
    u.hash = "";
    let normalized = u.origin + u.pathname.replace(/\/$/, "") + u.search;
    if (normalized.startsWith("https://www.")) {
      normalized = normalized.replace("https://www.", "https://");
    }
    if (normalized.startsWith("http://www.")) {
      normalized = normalized.replace("http://www.", "http://");
    }
    return normalized.toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

// ─── Retry Helper ────────────────────────────────────────────────────────────

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = CONFIG.MAX_RETRIES,
  baseDelay: number = CONFIG.BASE_RETRY_MS,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        // Exponential backoff with jitter: delay = base * 2^attempt + random(0, base)
        const delay = baseDelay * Math.pow(2, attempt) + Math.random() * baseDelay;
        log("warn", `Retry ${attempt + 1}/${maxRetries} after ${Math.round(delay)}ms`, {
          error: err instanceof Error ? err.message : String(err),
        });
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

// ─── Page Fetcher ────────────────────────────────────────────────────────────

async function fetchPageContent(url: string): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CONFIG.FETCH_TIMEOUT);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": CONFIG.USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,ur;q=0.8",
      },
      redirect: "follow",
    });

    if (!response.ok) {
      throw new WebsiteIntelligenceError(
        `HTTP ${response.status}: ${response.statusText}`,
        "FETCH_FAILED",
      );
    }

    const html = await response.text();
    if (!html || html.length < 50) {
      throw new WebsiteIntelligenceError(
        "Response body is empty or too short",
        "FETCH_FAILED",
      );
    }

    return html;
  } catch (err) {
    if (err instanceof WebsiteIntelligenceError) throw err;
    if ((err as Error).name === "AbortError") {
      throw new WebsiteIntelligenceError(
        `Page fetch timed out after ${CONFIG.FETCH_TIMEOUT}ms`,
        "TIMEOUT",
      );
    }
    throw new WebsiteIntelligenceError(
      `Failed to fetch page: ${err instanceof Error ? err.message : String(err)}`,
      "FETCH_FAILED",
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

// ─── HTML Extractor ──────────────────────────────────────────────────────────

function extractPageContent(url: string, html: string): PageExtract {
  const $ = cheerio.load(html);

  // Remove script, style, noscript, nav, footer, header clutter
  $("script, style, noscript, nav, footer, header, iframe, svg, .navbar, .footer, .sidebar").remove();

  // Title
  const title =
    $("title").first().text().trim() ||
    $('meta[property="og:title"]').attr("content")?.trim() ||
    $('meta[name="twitter:title"]').attr("content")?.trim() ||
    "";

  // Meta description
  const metaDescription =
    $('meta[name="description"]').attr("content")?.trim() ||
    $('meta[property="og:description"]').attr("content")?.trim() ||
    $('meta[name="twitter:description"]').attr("content")?.trim() ||
    "";

  // Headings (h1–h6)
  const headings: string[] = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const text = $(el).text().trim();
    if (text) headings.push(text);
  });

  // Visible text — collect from body, limit total
  const bodyText = $("body")
    .text()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CONFIG.MAX_TEXT_CHARS);

  // Links (text + href)
  const links: { text: string; href: string }[] = [];
  $("a[href]").each((_, el) => {
    const text = $(el).text().trim().slice(0, 120);
    const href = $(el).attr("href") || "";
    if (text && href && !href.startsWith("#") && !href.startsWith("javascript:")) {
      // Resolve relative URLs
      try {
        const absolute = new URL(href, url).href;
        links.push({ text, href: absolute });
      } catch {
        links.push({ text, href });
      }
    }
  });

  // Buttons
  const buttons: string[] = [];
  $("button, input[type='submit'], input[type='button'], a[role='button']").each((_, el) => {
    const text =
      $(el).text().trim() || $(el).attr("value")?.trim() || $(el).attr("aria-label")?.trim();
    if (text) buttons.push(text);
  });

  // Forms
  const forms: { action: string; method: string; fields: number }[] = [];
  $("form").each((_, el) => {
    const action = $(el).attr("action") || "";
    const method = ($(el).attr("method") || "get").toUpperCase();
    const fields = $(el).find("input, select, textarea").length;
    forms.push({ action, method, fields });
  });

  // HTML snippet for additional context (limit to first 3000 chars of structured content)
  const mainContent =
    $("main, article, .content, #content, .main, #main").first().html() ||
    $("body").html() || "";
  const htmlSnippet = mainContent.replace(/\s+/g, " ").trim().slice(0, 3000);

  log("info", `Extracted page: title="${title.slice(0, 60)}"`, {
    url,
    headings: headings.length,
    links: links.length,
    buttons: buttons.length,
    forms: forms.length,
    textLength: bodyText.length,
  });

  return {
    url,
    title,
    metaDescription,
    headings,
    visibleText: bodyText,
    links: links.slice(0, 50), // cap links
    buttons,
    forms,
    htmlSnippet,
  };
}

// ─── Gemini Analysis ─────────────────────────────────────────────────────────

function buildGeminiPrompt(extract: PageExtract): string {
  return `You are an expert website intelligence analyst. Analyze the following page content and return a **valid JSON object only** — no markdown, no code fences, no extra text.

Classify the page type. Then extract all the fields listed below. If a field is not found, use an empty string "" or empty array [].

## Page URL
${extract.url}

## Title
${extract.title}

## Meta Description
${extract.metaDescription}

## Headings
${extract.headings.join("\n")}

## Visible Text (first ${CONFIG.MAX_TEXT_CHARS} chars)
${extract.visibleText.slice(0, CONFIG.MAX_TEXT_CHARS)}

## Links (text → href)
${extract.links.slice(0, 30).map((l) => `"${l.text}" → ${l.href}`).join("\n")}

## Buttons
${extract.buttons.join(", ")}

## Forms
${extract.forms.map((f) => `action="${f.action}" method=${f.method} (${f.fields} fields)`).join("; ")}

## HTML Snippet
${extract.htmlSnippet.slice(0, 2000)}

## Classification Options
Choose exactly one from: Job, Internship, Admission, Scholarship, Visa, Government Form, Event, Registration, Tender, Loan, Course, Unknown

## Required JSON Output Schema
{
  "type": "<classification>",
  "confidence": <number 0-100>,
  "title": "<page or listing title>",
  "organization": "<company, university, or department name>",
  "deadline": "<application deadline date or empty string>",
  "salary": "<salary, stipend, or package info or empty string>",
  "documents": ["<list of required documents>"],
  "eligibility": "<eligibility criteria or empty string>",
  "description": "<brief description or summary of the page>",
  "applyUrl": "<URL to apply or link to the main page>",
  "fees": "<application or program fees or empty string>",
  "benefits": "<benefits, perks, or advantages or empty string>",
  "location": "<location information or empty string>",
  "contact": "<contact email, phone, or address or empty string>",
  "importantNotes": "<any important disclaimers or notes or empty string>"
}

Return ONLY the JSON. No explanation. No markdown.`;
}

async function callGeminiForAnalysis(extract: PageExtract): Promise<WebsiteIntelligence> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new WebsiteIntelligenceError("GEMINI_API_KEY is not configured", "AI_FAILED");
  }

  const prompt = buildGeminiPrompt(extract);
  const model = "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CONFIG.AI_TIMEOUT);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1, // low temperature for structured extraction
          maxOutputTokens: 2048,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new WebsiteIntelligenceError(
        `Gemini API error ${response.status}: ${errText.slice(0, 300)}`,
        "AI_FAILED",
      );
    }

    const data = await response.json();
    const text: string =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    if (!text) {
      throw new WebsiteIntelligenceError("Gemini returned empty response", "AI_FAILED");
    }

    // Parse JSON from response — handle code fences if present
    const jsonStr = extractJson(text);
    const parsed: Record<string, unknown> = JSON.parse(jsonStr);

    // Validate and construct the result
    const validTypes: WebsiteType[] = [
      "Job", "Internship", "Admission", "Scholarship", "Visa",
      "Government Form", "Event", "Registration", "Tender", "Loan", "Course", "Unknown",
    ];

    const result: WebsiteIntelligence = {
      type: validTypes.includes(parsed.type as WebsiteType)
        ? (parsed.type as WebsiteType)
        : "Unknown",
      confidence: Math.max(0, Math.min(100, Number(parsed.confidence) || 0)),
      title: String(parsed.title || ""),
      organization: String(parsed.organization || ""),
      deadline: String(parsed.deadline || ""),
      salary: String(parsed.salary || ""),
      documents: Array.isArray(parsed.documents)
        ? parsed.documents.map(String)
        : [],
      eligibility: String(parsed.eligibility || ""),
      description: String(parsed.description || ""),
      applyUrl: String(parsed.applyUrl || extract.url),
      fees: String(parsed.fees || ""),
      benefits: String(parsed.benefits || ""),
      location: String(parsed.location || ""),
      contact: String(parsed.contact || ""),
      importantNotes: String(parsed.importantNotes || ""),
    };

    log("info", `Analysis complete: type=${result.type} confidence=${result.confidence}`, {
      url: extract.url,
    });

    return result;
  } catch (err) {
    if (err instanceof WebsiteIntelligenceError) throw err;
    if ((err as Error).name === "AbortError") {
      throw new WebsiteIntelligenceError(
        `Gemini analysis timed out after ${CONFIG.AI_TIMEOUT}ms`,
        "TIMEOUT",
      );
    }
    throw new WebsiteIntelligenceError(
      `AI analysis failed: ${err instanceof Error ? err.message : String(err)}`,
      "AI_FAILED",
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Extract JSON string from Gemini response — handles code fences
 * and potential leading/trailing text.
 */
function extractJson(text: string): string {
  // Try to find JSON inside ```json ... ``` or ``` ... ``` code blocks
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    const candidate = codeBlockMatch[1].trim();
    // Verify it looks like JSON
    if (candidate.startsWith("{") || candidate.startsWith("[")) {
      return candidate;
    }
  }

  // Try to find an object directly in the text
  const objectMatch = text.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    return objectMatch[0];
  }

  // Fallback: return the raw text trimmed
  return text.trim();
}

// ─── Main Public API ─────────────────────────────────────────────────────────

/**
 * Analyzes a website URL to classify the page type and extract structured fields.
 *
 * @param url - The full URL to analyze (e.g., "https://example.com/job/123")
 * @param bypassCache - If true, skip the cache and force a fresh analysis
 * @returns A structured WebsiteIntelligence object
 *
 * @throws WebsiteIntelligenceError on fetch, parse, or AI failures
 */
export async function analyzeWebsite(
  url: string,
  bypassCache: boolean = false,
): Promise<WebsiteIntelligence> {
  // ── Validate URL ──────────────────────────────────────────────────────────
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("Only HTTP and HTTPS URLs are supported");
    }
  } catch (err) {
    throw new WebsiteIntelligenceError(
      `Invalid URL: ${err instanceof Error ? err.message : String(err)}`,
      "INVALID_URL",
    );
  }

  const cacheKey = normalizeUrl(url);
  log("info", `Analyzing website`, { url: cacheKey, bypassCache });

  // ── Check cache ───────────────────────────────────────────────────────────
  if (!bypassCache) {
    const cached = getCached(cacheKey);
    if (cached) {
      log("info", "Cache hit", { url: cacheKey });
      return cached;
    }
    log("info", "Cache miss", { url: cacheKey });
  }

  // ── Fetch page ────────────────────────────────────────────────────────────
  log("info", "Fetching page", { url: cacheKey });
  const html = await fetchPageContent(parsedUrl.href);

  // ── Extract content ───────────────────────────────────────────────────────
  log("info", "Extracting page content", { url: cacheKey });
  const extract = extractPageContent(parsedUrl.href, html);

  // ── AI analysis with retries ──────────────────────────────────────────────
  log("info", "Calling Gemini for analysis", { url: cacheKey });
  const result = await withRetry(
    () => callGeminiForAnalysis(extract),
    CONFIG.MAX_RETRIES,
    CONFIG.BASE_RETRY_MS,
  );

  // ── Cache result ──────────────────────────────────────────────────────────
  setCache(cacheKey, result);

  return result;
}

/**
 * Clears the entire analysis cache.
 */
export function clearCache(): void {
  cache.clear();
  log("info", "Cache cleared");
}

/**
 * Returns the current cache size.
 */
export function cacheSize(): number {
  return cache.size;
}
