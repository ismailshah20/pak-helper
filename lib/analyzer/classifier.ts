/**
 * PakHelper Website Analyzer — Page Type Classifier
 *
 * Uses keyword analysis and pattern matching on HTML text content to
 * classify a page into one of 7 types with confidence scores.
 *
 * Scoring methodology:
 *   - Each page type has a set of weighted keyword patterns
 *   - Strong keywords (highly specific) get higher weight per match
 *   - Weak keywords (generic but supporting) get lower weight
 *   - Scores are normalized to 0–100
 *   - If no type meets the minimum threshold, returns "unknown"
 */

import * as cheerio from "cheerio";
import type { ClassificationResult, PageType, TypeScore } from "./types";

// ─── Keyword Definitions ─────────────────────────────────────────────────────
// Each type has an array of patterns: [pattern, weight, isStrong]
// Strong patterns indicate a very likely match (e.g., exact phrases)
// Weak patterns are supporting signals

interface KeywordRule {
  pattern: RegExp;
  weight: number;
  /** Whether this rule is a strong indicator for the page type */
  isStrong: boolean;
}

const CLASSIFICATION_RULES: Record<PageType, KeywordRule[]> = {
  // ── Job ──────────────────────────────────────────────────────────────
  job: [
    // Strong indicators
    { pattern: /\b(job|jobs)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(vacancy|vacancies)\b/i, weight: 10, isStrong: true },
    { pattern: /\bhiring\b/i, weight: 8, isStrong: true },
    { pattern: /\b(apply now|apply for)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(career|careers)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(employment)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(position|positions)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(salary|stipend|compensation)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(qualification|qualifications)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(experience required|years of experience)\b/i, weight: 6, isStrong: true },
    { pattern: /\b(responsibilities|requirements)\b/i, weight: 3, isStrong: false },
    { pattern: /\b(full.time|part.time|remote|contract|permanent)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(apply online|submit application)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(recruitment|recruiting)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(job description|jd)\b/i, weight: 5, isStrong: false },
  ],

  // ── Admission ────────────────────────────────────────────────────────
  admission: [
    { pattern: /\b(admission|admissions)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(apply for admission|application form)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(program|programs|programme)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(eligibility|eligibility criteria)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(fee structure|tuition fee|fee schedule)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(deadline|last date|closing date)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(university|college|institute)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(merit list|merit)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(entry test|entrance exam|aptitude test)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(session|semester|fall|spring|summer)\b/i, weight: 3, isStrong: false },
    { pattern: /\b(bs|ms|phd|bachelor|master|doctoral)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(prospectus|academic)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(how to apply|apply online for)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(required documents|documents required)\b/i, weight: 6, isStrong: true },
  ],

  // ── Scholarship ──────────────────────────────────────────────────────
  scholarship: [
    { pattern: /\b(scholarship|scholarships)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(financial aid|financial assistance)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(grant|grants|award|awards)\b/i, weight: 7, isStrong: false },
    { pattern: /\b(fellowship|fellowships)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(merit.?based|need.?based)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(stipend|funding|funded)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(eligibility|criteria|requirements)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(apply for scholarship|scholarship program)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(hec|ehsaas|higher education commission)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(cgpa|gpa|academic year)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(application deadline|closing date)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(scholarship amount|award amount)\b/i, weight: 7, isStrong: true },
  ],

  // ── Visa / Passport ─────────────────────────────────────────────────
  visa: [
    { pattern: /\b(visa|visas)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(passport|passports)\b/i, weight: 9, isStrong: true },
    { pattern: /\b(immigration|immigrate)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(travel document|travel)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(consulate|embassy)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(visa application|apply for visa)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(visa requirements|entry requirements)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(passport application|passport renewal)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(dgip|nadra)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(sponsor|sponsorship)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(biometric|visa fee|processing time)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(tourist|business visa|student visa|work visa)\b/i, weight: 7, isStrong: true },
  ],

  // ── Government Form ─────────────────────────────────────────────────
  government_form: [
    { pattern: /\b(government|govt|official)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(application form|form no|form number)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(department|ministry|authority)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(cnic|nadra|b.?form)\b/i, weight: 7, isStrong: false },
    { pattern: /\b(tax return|fbr|ntn)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(license|driving license|domicile)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(registration|enrollment)\b/i, weight: 5, isStrong: false },
    { pattern: /\b(national identity|identity card)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(online apply|online form)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(certificate|certification)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(procedure|guidelines|instructions)\b/i, weight: 3, isStrong: false },
    { pattern: /\b(fee|fee payment|challan)\b/i, weight: 3, isStrong: false },
    { pattern: /\b(required documents|submit documents)\b/i, weight: 5, isStrong: false },
  ],

  // ── Tender / Procurement ────────────────────────────────────────────
  tender: [
    { pattern: /\b(tender|tenders)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(procurement|procure)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(bid|bidding|bidder|bidders)\b/i, weight: 10, isStrong: true },
    { pattern: /\b(quotation|quotations|rfq)\b/i, weight: 9, isStrong: true },
    { pattern: /\b(rfp|request for proposal)\b/i, weight: 9, isStrong: true },
    { pattern: /\b(contract award|tender notice)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(sealed bids|bidding document)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(ppra|kppra|punjab procurement)\b/i, weight: 7, isStrong: false },
    { pattern: /\b(earnest money|bid bond|security)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(expression of interest|eoi)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(opening date|closing date|submission date)\b/i, weight: 6, isStrong: false },
    { pattern: /\b(tender fee|bid fee|tender document)\b/i, weight: 5, isStrong: false },
  ],

  // ── Registration ────────────────────────────────────────────────────
  registration: [
    { pattern: /\b(register|registration)\b/i, weight: 8, isStrong: true },
    { pattern: /\b(sign.?up|create.?account|new account)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(enroll|enrolment|enrollment)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(membership|member registration)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(portal|online portal)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(username|password|login|sign.?in)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(profile|account)\b/i, weight: 3, isStrong: false },
    { pattern: /\b(subscribe|subscription)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(verify|verification|confirm email)\b/i, weight: 4, isStrong: false },
    { pattern: /\b(terms of service|privacy policy|agree to)\b/i, weight: 3, isStrong: false },
    { pattern: /\b(register now|register today|free registration)\b/i, weight: 7, isStrong: true },
    { pattern: /\b(event registration|course registration)\b/i, weight: 6, isStrong: false },
  ],

  // ── Unknown (fallback) ──────────────────────────────────────────────
  unknown: [],
};

/**
 * Extract clean text content from HTML for classification.
 * Strips script, style, nav, footer, and other non-content elements.
 */
function extractCleanText($: cheerio.CheerioAPI): string {
  // Remove non-content elements
  $("script, style, noscript, iframe, svg, [role='navigation'], nav, footer, header, .nav, .footer, .sidebar, .menu, .cookie-banner").remove();

  // Get main content areas first
  const mainContent =
    $("main, article, [role='main'], .content, .main-content, #content, .post, .entry").text() ||
    $("body").text();

  return mainContent
    .replace(/[\t\n\r]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Get the page title from meta tags
 */
function extractMetaTitle($: cheerio.CheerioAPI): string {
  return (
    $('meta[property="og:title"]').attr("content") ||
    $('meta[name="title"]').attr("content") ||
    $("title").text() ||
    $("h1").first().text() ||
    ""
  );
}

/**
 * Classify a page given its HTML content and URL.
 *
 * Analyzes keyword density and patterns in the page text to determine
 * the most likely page type. Returns all types with their scores.
 */
export function classifyPage(html: string, url: string): ClassificationResult {
  const $ = cheerio.load(html);
  const cleanText = extractCleanText($);
  const title = extractMetaTitle($);
  const combinedText = `${title} ${cleanText}`.toLowerCase();

  // Score each type
  const scores: TypeScore[] = [];

  for (const [typeStr, rules] of Object.entries(CLASSIFICATION_RULES)) {
    const type = typeStr as PageType;
    if (type === "unknown") continue;

    let totalWeight = 0;
    const matchedKeywords: string[] = [];

    for (const rule of rules) {
      const matches = combinedText.match(rule.pattern);
      if (matches) {
        const count = matches.length;
        const contribution = rule.weight * Math.min(count, 5); // Cap at 5x
        totalWeight += contribution;
        matchedKeywords.push(matches[0].toLowerCase());
      }
    }

    // Also check URL for relevant keywords
    const urlLower = url.toLowerCase();
    if (type === "job" && /job|career|vacancy|hiring/.test(urlLower)) totalWeight += 5;
    if (type === "admission" && /admission|apply|university|college/.test(urlLower)) totalWeight += 5;
    if (type === "scholarship" && /scholarship|fellowship|grant/.test(urlLower)) totalWeight += 5;
    if (type === "tender" && /tender|bid|procurement|rfp/.test(urlLower)) totalWeight += 5;
    if (type === "visa" && /visa|passport|immigration/.test(urlLower)) totalWeight += 5;
    if (type === "government_form" && /gov|government|official|form/.test(urlLower)) totalWeight += 3;
    if (type === "registration" && /register|signup|enroll/.test(urlLower)) totalWeight += 3;

    scores.push({
      type,
      score: Math.min(totalWeight, 100),
      matchedKeywords: Array.from(new Set(matchedKeywords)).slice(0, 10),
    });
  }

  // Sort by score descending
  scores.sort((a, b) => b.score - a.score);

  const primaryType = scores.length > 0 ? scores[0].type : "unknown";
  const confidence = scores.length > 0 ? scores[0].score : 0;

  // If confidence is too low, return unknown
  if (confidence < 10) {
    const unknownScore: TypeScore = {
      type: "unknown",
      score: 0,
      matchedKeywords: [],
    };
    return {
      primaryType: "unknown",
      confidence: 0,
      allScores: [unknownScore],
      label: "Unknown",
    };
  }

  return {
    primaryType,
    confidence,
    allScores: scores,
    label: getTypeLabel(primaryType),
  };
}

/**
 * Get the human-readable label for a page type.
 */
export function getTypeLabel(type: PageType): string {
  const labels: Record<PageType, string> = {
    job: "Job Listing",
    admission: "Admission / Application",
    scholarship: "Scholarship",
    visa: "Visa / Passport",
    government_form: "Government Form",
    tender: "Tender / Procurement",
    registration: "Registration",
    unknown: "Unknown",
  };
  return labels[type] ?? "Unknown";
}
