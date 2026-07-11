/**
 * Job Form Scraper — scrapes form fields from job application pages.
 *
 * Uses cheerio + axios to parse HTML and extract form inputs.
 * Supports Rozee.pk, LinkedIn, Indeed, and generic pages.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import { logger } from "@/lib/logger";

// ─── Types ───────────────────────────────────────────────────────────────────
export interface ScrapedFormField {
  key: string;
  label: string;
  type: "text" | "textarea" | "email" | "tel" | "select" | "file" | "hidden";
  required: boolean;
  options?: string[]; // for select fields
  placeholder?: string;
}

export interface ScrapeResult {
  success: boolean;
  fields: ScrapedFormField[];
  formAction?: string;
  formMethod?: string;
  source: string;
}

// ─── Config ──────────────────────────────────────────────────────────────────
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

const TIMEOUT_MS = 10000;

// ─── Detect job site from URL ────────────────────────────────────────────────
function detectSite(url: string): string {
  try {
    const host = new URL(url).hostname.replace("www.", "");
    if (host.includes("rozee")) return "rozee";
    if (host.includes("linkedin")) return "linkedin";
    if (host.includes("indeed")) return "indeed";
    if (host.includes("mustakbil")) return "mustakbil";
    if (host.includes("brightspyre")) return "brightspyre";
  } catch {}
  return "generic";
}

// ─── Generic form field parser ───────────────────────────────────────────────
function parseFormFields($: cheerio.CheerioAPI, formEl: cheerio.Cheerio<any>): ScrapedFormField[] {
  const fields: ScrapedFormField[] = [];
  const seen = new Set<string>();

  formEl.find("input, textarea, select").each((_, el) => {
    const $el = $(el);
    const tagName = el.tagName.toLowerCase();
    const type = $el.attr("type") || "text";
    const name = $el.attr("name") || $el.attr("id") || "";
    const required = $el.attr("required") !== undefined || $el.attr("aria-required") === "true";

    // Skip hidden, submit, button, checkbox, radio
    if (["hidden", "submit", "button", "checkbox", "radio", "image", "reset"].includes(type)) return;
    if (!name || seen.has(name)) return;
    seen.add(name);

    // Try to find label
    let label = "";
    const labelEl = $(`label[for="${name}"], label[for="${$el.attr("id")}"]`).first();
    if (labelEl.length) {
      label = labelEl.text().trim();
    } else {
      // Try parent label or previous sibling text
      const parentLabel = $el.closest("label").text().trim();
      if (parentLabel) {
        label = parentLabel;
      } else {
        // Try preceding text node / span
        const prevText = $el.prevAll("span, div, p").first().text().trim();
        if (prevText) label = prevText;
        else label = name.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      }
    }

    const placeholder = $el.attr("placeholder") || undefined;

    if (tagName === "select") {
      const options: string[] = [];
      $el.find("option").each((_, opt) => {
        const val = $(opt).attr("value");
        if (val && val !== "") options.push(val);
      });
      fields.push({ key: name, label, type: "select", required, options, placeholder });
    } else if (tagName === "textarea") {
      fields.push({ key: name, label, type: "textarea", required, placeholder });
    } else if (type === "email") {
      fields.push({ key: name, label, type: "email", required, placeholder });
    } else if (type === "tel") {
      fields.push({ key: name, label, type: "tel", required, placeholder });
    } else {
      fields.push({ key: name, label, type: "text", required, placeholder });
    }
  });

  return fields;
}

// ─── Site-specific: Rozee.pk apply form ──────────────────────────────────────
function parseRozeeForm($: cheerio.CheerioAPI): ScrapeResult {
  // Rozee.pk apply form — look for #apply-form or generic form
  const formEl = $("#apply-form").length ? $("#apply-form") : $("form").first();
  const fields = parseFormFields($, formEl);

  // Rozee typically has standard fields — add common ones if missing
  const commonRozeeFields: ScrapedFormField[] = [
    { key: "fullName", label: "Full Name", type: "text", required: true },
    { key: "email", label: "Email Address", type: "email", required: true },
    { key: "phone", label: "Phone Number", type: "tel", required: true },
    { key: "coverLetter", label: "Cover Letter", type: "textarea", required: false },
  ];

  // Merge — prefer scraped fields, add common ones if not found
  const existingKeys = new Set(fields.map((f) => f.key));
  for (const cf of commonRozeeFields) {
    if (!existingKeys.has(cf.key)) fields.push(cf);
  }

  return {
    success: fields.length > 0,
    fields,
    formAction: formEl.attr("action") || undefined,
    formMethod: formEl.attr("method") || "POST",
    source: "rozee",
  };
}

// ─── Site-specific: LinkedIn apply ───────────────────────────────────────────
function parseLinkedInForm($: cheerio.CheerioAPI): ScrapeResult {
  // LinkedIn uses dynamic JS-rendered forms — fallback to common fields
  const fields: ScrapedFormField[] = [
    { key: "fullName", label: "Full Name", type: "text", required: true },
    { key: "email", label: "Email Address", type: "email", required: true },
    { key: "phone", label: "Phone Number", type: "tel", required: true },
    { key: "resume", label: "Resume/CV", type: "file", required: true },
    { key: "coverLetter", label: "Cover Letter / Message", type: "textarea", required: false },
  ];

  // Try to parse any visible form on the page
  const formEl = $("form").first();
  if (formEl.length) {
    const scraped = parseFormFields($, formEl);
    if (scraped.length > 0) {
      // Merge: use scraped fields first, then add LinkedIn defaults for missing keys
      const scrapedKeys = new Set(scraped.map((f) => f.key));
      const inkedinDefaults = [
        { key: "fullName", label: "Full Name", type: "text" as const, required: true },
        { key: "email", label: "Email Address", type: "email" as const, required: true },
        { key: "phone", label: "Phone Number", type: "tel" as const, required: true },
        { key: "resume", label: "Resume/CV", type: "file" as const, required: true },
        { key: "coverLetter", label: "Cover Letter / Message", type: "textarea" as const, required: false },
      ];
      for (const def of inkedinDefaults) {
        if (!scrapedKeys.has(def.key)) scraped.push(def);
      }
      return {
        success: true,
        fields: scraped,
        source: "linkedin",
      };
    }
  }

  return {
    success: true,
    fields,
    source: "linkedin",
  };
}

// ─── Main scrape function ────────────────────────────────────────────────────
export async function scrapeJobFormFields(jobUrl: string): Promise<ScrapeResult> {
  const site = detectSite(jobUrl);

  try {
    const { data: html } = await axios.get(jobUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: TIMEOUT_MS,
    });

    const $ = cheerio.load(html);

    // Site-specific parsing
    if (site === "rozee") return parseRozeeForm($);
    if (site === "linkedin") return parseLinkedInForm($);

    // Generic: find the main form
    const formEl = $("form[action*='apply'], form[id*='apply'], form[class*='apply'], form").first();
    if (formEl.length) {
      const fields = parseFormFields($, formEl);
      return {
        success: fields.length > 0,
        fields: fields.length > 0 ? fields : getDefaultScrapedFields(),
        formAction: formEl.attr("action") || undefined,
        formMethod: formEl.attr("method") || "POST",
        source: site,
      };
    }

    // No form found — return default job application fields
    return {
      success: true,
      fields: getDefaultScrapedFields(),
      source: site,
    };
  } catch (err) {
    logger.error("[jobFormScraper] Error scraping:", err);
    // Fall back to default fields
    return {
      success: true,
      fields: getDefaultScrapedFields(),
      source: site,
    };
  }
}

// ─── Sanitize scraped fields — reject CSS/garbled text, short keys ─────
function looksLikeCss(text: string): boolean {
  return /[{}\\n;:]/.test(text) && text.length > 3;
}

function looksLikeValidLabel(text: string): boolean {
  // Must have at least one letter
  if (!/[a-zA-Z؀-ۿ]/.test(text)) return false;
  // Must not be CSS-like
  if (looksLikeCss(text)) return false;
  // Must be at least 2 chars (single letter like "L" is not a label)
  if (text.trim().length < 2) return false;
  return true;
}

/**
 * Validate and sanitize scraped fields.
 * - Removes fields with CSS/garbled labels
 * - Removes single-char/single-letter keys
 * - Cleans up label text
 */
export function sanitizeScrapedFields(fields: ScrapedFormField[]): ScrapedFormField[] {
  return fields.filter((f) => {
    // Key must be at least 2 chars and not contain CSS syntax
    if (!f.key || f.key.trim().length < 2) return false;
    if (looksLikeCss(f.key)) return false;

    // Label must look valid
    if (!looksLikeValidLabel(f.label)) return false;

    // Key must not start with a dot (CSS class) or hash (CSS ID selector)
    if (f.key.startsWith(".") || f.key.startsWith("#") || f.key.startsWith(":")) return false;

    return true;
  }).map((f) => ({
    ...f,
    // Clean up label: remove trailing colons, trim whitespace
    label: f.label.replace(/[:;]\s*$/, "").trim(),
  }));
}

// ─── Default fields (fallback when scraping fails) ──────────────────────────
export function getDefaultScrapedFields(): ScrapedFormField[] {
  return [
    { key: "fullName", label: "Full Name", type: "text", required: true },
    { key: "email", label: "Email Address", type: "email", required: true },
    { key: "phone", label: "Phone Number", type: "tel", required: true },
    { key: "coverLetter", label: "Cover Letter", type: "textarea", required: false },
    { key: "resume", label: "Resume/CV Link", type: "text", required: false },
  ];
}
