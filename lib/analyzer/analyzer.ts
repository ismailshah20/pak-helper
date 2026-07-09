/**
 * PakHelper Website Analyzer — Orchestrator
 *
 * Given any URL:
 *   1. Fetches the page HTML (via HTTP or BrowserEngine)
 *   2. Classifies the page type with confidence scores
 *   3. Extracts structured data fields
 *   4. Returns a complete AnalysisResult JSON
 *
 * No AI involved — pure heuristic/pattern-based analysis.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import { classifyPage } from "./classifier";
import { extractData } from "./extractor";
import type {
  AnalysisResult,
  ClassificationResult,
  ExtractedData,
  AnalyzeOptions,
} from "./types";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

function emptyResult(url: string, errorMsg: string): AnalysisResult {
  return {
    url,
    success: false,
    error: errorMsg,
    classification: {
      primaryType: "unknown",
      confidence: 0,
      allScores: [{ type: "unknown", score: 0, matchedKeywords: [] }],
      label: "Unknown",
    },
    data: {
      title: "",
      organization: "",
      deadline: null,
      description: "",
      eligibility: "",
      salary: null,
      fees: null,
      requiredDocuments: [],
    },
    meta: {
      statusCode: null,
      contentLength: 0,
      fetchTimeMs: 0,
      language: "",
    },
  };
}

function detectLanguage($: cheerio.CheerioAPI, html: string): string {
  const lang =
    $("html").attr("lang") ||
    $('meta[http-equiv="content-language"]').attr("content") ||
    "";
  if (lang) return lang;

  const hasUrdu = /[\u0600-\u06FF]/.test(html);
  if (hasUrdu) return "ur";

  return "en";
}

async function fetchViaHttp(
  url: string,
  timeout: number,
): Promise<{ html: string; statusCode: number; contentLength: number }> {
  const response = await axios.get(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9,ur;q=0.8",
      "Accept-Encoding": "gzip, deflate",
    },
    timeout,
    validateStatus: () => true,
    maxRedirects: 5,
    maxContentLength: 5 * 1024 * 1024,
  });

  // Extract content-length safely (Axios headers has complex type)
  const rawContentLength = response.headers["content-length"];
  const contentLength = typeof rawContentLength === "string"
    ? parseInt(rawContentLength, 10)
    : typeof response.data === "string"
      ? response.data.length
      : String(response.data).length;

  return {
    html: typeof response.data === "string" ? response.data : String(response.data),
    statusCode: response.status,
    contentLength,
  };
}

async function fetchViaBrowser(
  url: string,
  timeout: number,
): Promise<{ html: string; statusCode: number | null; contentLength: number }> {
  const { BrowserEngine } = await import("../browser");

  const engine = new BrowserEngine({
    headless: true,
    defaultTimeout: timeout,
    navigationTimeout: timeout,
  });

  try {
    await engine.launch();
    await engine.navigate({ url, waitUntil: "networkidle" });

    const extractResult = await engine.extract({ asHtml: true });
    return {
      html: extractResult.content,
      statusCode: null,
      contentLength: extractResult.content.length,
    };
  } finally {
    await engine.close().catch(() => {});
  }
}

export async function analyzeUrl(
  options: AnalyzeOptions,
): Promise<AnalysisResult> {
  const {
    url,
    timeout = 10000,
    useBrowser = false,
  } = options;

  try {
    new URL(url);
  } catch {
    return emptyResult(url, `Invalid URL: "${url}"`);
  }

  const startTime = performance.now();

  let html: string;
  let statusCode: number | null;
  let contentLength: number;

  try {
    if (useBrowser) {
      const result = await fetchViaBrowser(url, timeout);
      html = result.html;
      statusCode = result.statusCode;
      contentLength = result.contentLength;
    } else {
      const result = await fetchViaHttp(url, timeout);
      html = result.html;
      statusCode = result.statusCode;
      contentLength = result.contentLength;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return emptyResult(url, `Failed to fetch page: ${msg}`);
  }

  const fetchTimeMs = Math.round(performance.now() - startTime);

  if (!html || html.trim().length < 100) {
    return emptyResult(url, "Page returned empty or too little content");
  }

  let $: cheerio.CheerioAPI;
  try {
    $ = cheerio.load(html);
  } catch {
    return emptyResult(url, "Failed to parse HTML");
  }

  const language = detectLanguage($, html);
  const classification: ClassificationResult = classifyPage(html, url);
  const data: ExtractedData = extractData(html, url);

  return {
    url,
    success: true,
    classification,
    data,
    meta: {
      statusCode,
      contentLength,
      fetchTimeMs,
      language,
    },
  };
}

export async function analyzeType(
  url: string,
  timeout?: number,
): Promise<ClassificationResult> {
  const result = await analyzeUrl({ url, timeout });
  return result.classification;
}

export async function analyzeExtract(
  url: string,
  timeout?: number,
): Promise<ExtractedData> {
  const result = await analyzeUrl({ url, timeout });
  return result.data;
}
