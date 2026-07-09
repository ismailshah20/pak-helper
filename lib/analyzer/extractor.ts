/**
 * PakHelper Website Analyzer — Data Extractor
 *
 * Extracts structured fields from HTML page content:
 *   - Title, Organization, Deadline, Description
 *   - Eligibility, Salary, Fees, Required Documents
 *
 * Uses meta tags, semantic HTML, and regex pattern matching.
 */

import * as cheerio from "cheerio";
import type { ExtractedData } from "./types";

function extractTitle($: cheerio.CheerioAPI): string {
  return (
    $('meta[property="og:title"]').attr("content") ||
    $('meta[name="twitter:title"]').attr("content") ||
    $('meta[name="title"]').attr("content") ||
    $("title").first().text() ||
    $("h1").first().text() ||
    ""
  ).trim();
}

function extractOrganization($: cheerio.CheerioAPI, url: string): string {
  const metaOrg =
    $('meta[property="og:site_name"]').attr("content") ||
    $('meta[name="application-name"]').attr("content") ||
    $('meta[name="author"]').attr("content") ||
    $('[itemprop="name"]').first().attr("content") ||
    "";

  if (metaOrg) return metaOrg.trim();

  const bodyText = $("body").text().slice(0, 5000);
  const orgPatterns = [
    /(?:at|by|for)\s+([A-Z][A-Za-z0-9\s&.'-]{3,40}?)(?:\s+(?:is|are|was|has|announce|invite|seeks|hiring))/i,
    /(?:organization|organisation|company|institute|university|department|ministry)\s*[:;]?\s*([A-Z][A-Za-z0-9\s&.'-]{3,50}?)(?:\n|,|\.)/i,
    /(?:welcome to|about|visit)\s+([A-Z][A-Za-z0-9\s&.'-]{3,60}?)(?:\s+(?:website|official|portal))/i,
  ];

  for (const pattern of orgPatterns) {
    const match = bodyText.match(pattern);
    if (match && match[1]) {
      const name = match[1].trim();
      if (name.length >= 3 && name.length <= 60) return name;
    }
  }

  try {
    const hostname = new URL(url).hostname.replace("www.", "");
    const parts = hostname.split(".");
    const skip = new Set(["com", "org", "net", "pk", "gov", "edu"]);
    const name = parts[0];
    if (name && !skip.has(name.toLowerCase())) {
      return name.charAt(0).toUpperCase() + name.slice(1);
    }
    if (parts.length >= 2) {
      const sld = parts[parts.length - 2];
      if (sld) return sld.charAt(0).toUpperCase() + sld.slice(1);
    }
  } catch {
    // ignore
  }

  return "";
}

function extractDeadline($: cheerio.CheerioAPI): string | null {
  const bodyText = $("body").text();

  const patterns: RegExp[] = [
    /(?:deadline|last date|closing date|apply by|submit by|due date)\s*[:;]?\s*([A-Za-z0-9\s,.\/-]{6,45}?)(?:\s*(?:is|,)|$)/i,
    /(?:deadline|last date|closing date)\s*(?:is|:)\s*(\d{1,2}[\s\/-]\d{1,2}[\s\/-]\d{2,4})/i,
    /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*,?\s*\d{4})/i,
    /(\d{4}-\d{2}-\d{2})/,
  ];

  for (const pattern of patterns) {
    const match = bodyText.match(pattern);
    if (match && match[1]) {
      const date = match[1].trim();
      if (date.length >= 6 && date.length <= 60) return date;
    }
  }

  return null;
}

function extractDescription($: cheerio.CheerioAPI): string {
  const desc =
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content") ||
    $('meta[name="twitter:description"]').attr("content") ||
    "";

  if (desc) return desc.trim();

  const paragraphs = $("p")
    .map((_, el) => $(el).text().trim())
    .get()
    .filter((t: string) => t.length > 40);

  if (paragraphs.length > 0) {
    return paragraphs[0].slice(0, 500);
  }

  return "";
}

function extractEligibility($: cheerio.CheerioAPI): string {
  const bodyText = $("body").text();

  const patterns: RegExp[] = [
    /(?:eligibility|eligibility criteria|who can apply|requirements|qualifications|who is eligible)\s*[:;]?\s*([\s\S]{50,800}?)(?:\n{2,}|(?:how to apply|required documents|benefits|contact|deadline|fee)[:\s])/i,
    /(?:eligibility|requirements)\s*[:;]?\s*((?:(?:-|\*|\d+\.)\s*[^.\n]+[.\n]){1,15})/i,
  ];

  for (const pattern of patterns) {
    const match = bodyText.match(pattern);
    if (match && match[1]) {
      const text = match[1].trim().slice(0, 1000);
      if (text.length >= 20) return text;
    }
  }

  const listItems = $("ul li, ol li")
    .map((_, el) => $(el).text().trim())
    .get()
    .filter((t: string) => {
      const lower = t.toLowerCase();
      return (
        t.length > 15 &&
        (lower.includes("should have") ||
          lower.includes("must have") ||
          lower.includes("minimum") ||
          lower.includes("degree") ||
          lower.includes("experience") ||
          lower.includes("years") ||
          lower.includes("qualification") ||
          lower.includes("candidate") ||
          lower.includes("age") ||
          lower.includes("cgpa") ||
          lower.includes("percentage"))
      );
    });

  if (listItems.length >= 2) {
    return listItems.slice(0, 8).join("\n");
  }

  return "";
}

function extractSalary($: cheerio.CheerioAPI): string | null {
  const bodyText = $("body").text();

  const patterns: RegExp[] = [
    /(?:salary|stipend|compensation|pay)\s*[:;]?\s*(Rs\.?\s*[\d,]+(?:\s*[-]\s*Rs\.?\s*[\d,]+)?(?:\s*(?:per\s*(?:month|year|annum)))?)/i,
    /(?:salary|stipend)\s*(?:range|package|offer)\s*[:;]?\s*(Rs\.?\s*[\d,]+(?:\s*[-]\s*Rs\.?\s*[\d,]+)?)/i,
    /(?:salary|stipend)\s*(?:range|package|offer)\s*[:;]?\s*([\d,]+(?:\s*[-]\s*[\d,]+)?\s*(?:USD|PKR|Rs))/i,
  ];

  for (const pattern of patterns) {
    const match = bodyText.match(pattern);
    if (match) {
      const salary = (match[1] || match[0]).trim();
      if (salary.length >= 3 && salary.length <= 80) return salary;
    }
  }

  return null;
}

function extractFees($: cheerio.CheerioAPI): string | null {
  const bodyText = $("body").text();

  const patterns: RegExp[] = [
    /(?:fee|fees|tuition fee|application fee|registration fee)\s*[:;]?\s*(Rs\.?\s*[\d,]+(?:\s*[-]\s*Rs\.?\s*[\d,]+)?)/i,
    /(?:tuition|fee)\s*(?:per\s+(?:semester|year|month|credit|course|program))\s*[:;]?\s*(Rs\.?\s*[\d,]+)/i,
    /(?:application fee|processing fee)\s*[:;]?\s*(Rs\.?\s*[\d,]+)/i,
  ];

  for (const pattern of patterns) {
    const match = bodyText.match(pattern);
    if (match && match[1]) {
      const fee = match[1].trim();
      if (fee.length >= 3 && fee.length <= 300) return fee;
    }
  }

  return null;
}

function extractRequiredDocuments($: cheerio.CheerioAPI): string[] {
  const bodyText = $("body").text();
  const allDocs = new Set<string>();

  const patterns: RegExp[] = [
    /(?:required documents|documents required|documents needed|supporting documents)\s*[:;]?\s*([\s\S]{30,1500}?)(?:\n{2,}|(?:eligibility|how to apply|deadline|contact|fee|benefits|terms)[:\s])/i,
    /(?:documents?|required)\s*(?:needed|required|list|checklist)?\s*[:;]?\s*((?:(?:-|\*|\d+\.)\s*[^.\n]+[.\n]){1,20})/i,
  ];

  for (const pattern of patterns) {
    const match = bodyText.match(pattern);
    if (match && match[1]) {
      const itemRegex = /(?:[-*\u2022]\s*|\d+\.\s*)([A-Za-z\u0600-\u06FF][^.\n]{5,}?)(?:\.|\n|$)/g;
      let itemMatch: RegExpExecArray | null;
      while ((itemMatch = itemRegex.exec(match[1])) !== null) {
        const clean = itemMatch[1].replace(/^[-*\d.]+\s*/, "").trim();
        if (clean.length >= 5 && clean.length <= 200) {
          allDocs.add(clean);
        }
      }
    }
  }

  const liItems = $("ul li, ol li")
    .map((_, el) => $(el).text().trim())
    .get()
    .filter((t: string) => {
      const lower = t.toLowerCase();
      return (
        t.length > 8 &&
        (lower.includes("document") ||
          lower.includes("certificate") ||
          lower.includes("copy") ||
          lower.includes("photo") ||
          lower.includes("id card") ||
          lower.includes("cnic") ||
          lower.includes("passport") ||
          lower.includes("degree") ||
          lower.includes("transcript") ||
          lower.includes("diploma") ||
          lower.includes("resume") ||
          lower.includes("cv") ||
          lower.includes("letter") ||
          lower.includes("mark sheet") ||
          lower.includes("domicile") ||
          lower.includes("bank statement") ||
          lower.includes("affidavit") ||
          lower.includes("testimonial"))
      );
    });

  for (const item of liItems) {
    allDocs.add(item);
  }

  return Array.from(allDocs).slice(0, 15);
}

export function extractData(html: string, url: string): ExtractedData {
  const $ = cheerio.load(html);

  return {
    title: extractTitle($),
    organization: extractOrganization($, url),
    deadline: extractDeadline($),
    description: extractDescription($),
    eligibility: extractEligibility($),
    salary: extractSalary($),
    fees: extractFees($),
    requiredDocuments: extractRequiredDocuments($),
  };
}
