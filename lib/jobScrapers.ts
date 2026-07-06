/**
 * Real Job Scrapers — Rozee.pk, Indeed Pakistan, LinkedIn
 * 
 * Uses cheerio + axios for lightweight HTML parsing.
 * Works on Vercel (no Puppeteer needed).
 * Each scraper returns ScrapedJob[] or empty array on failure.
 */

import axios from "axios";
import * as cheerio from "cheerio";
import type { ScrapedJob } from "./jobScraper";

// ─── Shared Config ───────────────────────────────────────────────────────────

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

const COMMON_HEADERS = {
  "User-Agent": USER_AGENT,
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9,ur;q=0.8",
  "Accept-Encoding": "gzip, deflate, br",
  "Cache-Control": "no-cache",
};

const TIMEOUT_MS = 8000;

// ─── Rozee.pk Scraper ────────────────────────────────────────────────────────

export async function scrapeRozee(
  query: string,
  city?: string
): Promise<ScrapedJob[]> {
  try {
    const searchParams = new URLSearchParams({ q: query });
    if (city) searchParams.set("l", city);
    const url = `https://www.rozee.pk/job/search?${searchParams.toString()}`;

    const { data: html } = await axios.get(url, {
      headers: COMMON_HEADERS,
      timeout: TIMEOUT_MS,
    });

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    // Rozee.pk uses various card layouts — try multiple selectors
    const selectors = [
      ".job-titles",
      ".job-item",
      "[class*='job-card']",
      "[class*='JobCard']",
      "[class*='listing']",
      ".card",
    ];

    for (const selector of selectors) {
      $(selector).each((_, el) => {
        const $el = $(el);
        const titleEl = $el.find("a[href*='/job/'], h2, h3, .title, [class*='title']").first();
        const title = titleEl.text().trim();
        if (!title || title.length < 3) return;

        const companyEl = $el.find(".company, [class*='company'], [class*='employer'], .org").first();
        const company = companyEl.text().trim() || "Company";

        const locationEl = $el.find(".location, [class*='location'], [class*='city']").first();
        const location = locationEl.text().trim() || city || "Pakistan";

        const salaryEl = $el.find(".salary, [class*='salary'], [class*='pay']").first();
        const salary = salaryEl.text().trim() || undefined;

        const typeEl = $el.find(".type, [class*='type'], [class*='job-type']").first();
        const type = typeEl.text().trim() || "Full-time";

        const linkEl = $el.find("a[href*='/job/']").first();
        const href = linkEl.attr("href");
        const jobUrl = href
          ? href.startsWith("http")
            ? href
            : `https://www.rozee.pk${href}`
          : undefined;

        const postedEl = $el.find(".date, [class*='date'], [class*='posted'], time").first();
        const postedAt = postedEl.text().trim() || undefined;

        const descEl = $el.find(".description, [class*='description'], [class*='summary'], p").first();
        const description = descEl.text().trim().slice(0, 300) || "Details on company website.";

        jobs.push({
          id: `rozee-${Date.now()}-${jobs.length}`,
          title,
          company,
          location,
          description,
          salary,
          type,
          url: jobUrl,
          postedAt,
          source: "Rozee.pk",
          category: guessCategory(title),
          experience: guessExperience(title),
        });
      });

      if (jobs.length > 0) break;
    }

    return jobs.slice(0, 10);
  } catch (err) {
    console.error("[scraper:rozee] Failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

// ─── Indeed Pakistan Scraper ──────────────────────────────────────────────────

export async function scrapeIndeed(
  query: string,
  city?: string
): Promise<ScrapedJob[]> {
  try {
    const l = city ? `${city}, Pakistan` : "Pakistan";
    const url = `https://pk.indeed.com/jobs?q=${encodeURIComponent(query)}&l=${encodeURIComponent(l)}`;

    const { data: html } = await axios.get(url, {
      headers: COMMON_HEADERS,
      timeout: TIMEOUT_MS,
    });

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    // Indeed uses various card selectors
    const selectors = [
      ".jobsearch-ResultsList > li",
      ".result",
      "[class*='job_seen_beacon']",
      "[class*='jobCard']",
      ".cardOutline",
    ];

    for (const selector of selectors) {
      $(selector).each((_, el) => {
        const $el = $(el);

        const titleEl = $el.find("h2 a, .jobTitle a, [class*='jobTitle'], a[data-jk]").first();
        const title = titleEl.text().trim();
        if (!title || title.length < 3) return;

        const companyEl = $el.find(".companyName, [class*='companyName'], .company, [data-testid='company-name']").first();
        const company = companyEl.text().trim() || "Company";

        const locationEl = $el.find(".companyLocation, [class*='companyLocation'], [data-testid='text-location']").first();
        const location = locationEl.text().trim() || city || "Pakistan";

        const salaryEl = $el.find(".salary-snippet, [class*='salary'], [class*='metadata'] [class*='attribute_snippet']").first();
        const salary = salaryEl.text().trim() || undefined;

        const href = titleEl.attr("href");
        const jobUrl = href
          ? href.startsWith("http")
            ? href
            : `https://pk.indeed.com${href}`
          : undefined;

        const snippetEl = $el.find(".job-snippet, [class*='job-snippet'], .summary").first();
        const description = snippetEl.text().trim().replace(/\s+/g, " ").slice(0, 300) || "Details on company website.";

        const dateEl = $el.find(".date, [class*='date'], .new").first();
        const postedAt = dateEl.text().trim() || undefined;

        jobs.push({
          id: `indeed-${Date.now()}-${jobs.length}`,
          title,
          company,
          location,
          description,
          salary,
          type: "Full-time",
          url: jobUrl,
          postedAt,
          source: "Indeed",
          category: guessCategory(title),
          experience: guessExperience(title),
        });
      });

      if (jobs.length > 0) break;
    }

    return jobs.slice(0, 10);
  } catch (err) {
    console.error("[scraper:indeed] Failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

// ─── LinkedIn Public Jobs Scraper ─────────────────────────────────────────────

export async function scrapeLinkedIn(
  query: string,
  city?: string
): Promise<ScrapedJob[]> {
  try {
    const keywords = encodeURIComponent(query);
    const locationParam = city ? `&location=${encodeURIComponent(city + ", Pakistan")}` : "&location=Pakistan";
    const url = `https://www.linkedin.com/jobs/search/?keywords=${keywords}${locationParam}&f_TPR=r604800`;

    const { data: html } = await axios.get(url, {
      headers: {
        ...COMMON_HEADERS,
        // LinkedIn needs a more browser-like header
        Referer: "https://www.linkedin.com/",
        "sec-ch-ua":
          '"Not A(Brand";v="8", "Chromium";v="132", "Google Chrome";v="132"',
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": '"Windows"',
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "same-origin",
      },
      timeout: TIMEOUT_MS,
    });

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    // LinkedIn job search results
    const selectors = [
      ".base-card",
      ".base-search-card",
      "[class*='job-search-card']",
      ".jobs-search__results-list li",
      ".scaffold-layout__list li",
    ];

    for (const selector of selectors) {
      $(selector).each((_, el) => {
        const $el = $(el);

        const titleEl = $el.find(".base-search-card__title, [class*='job-search-card__title'], h3").first();
        const title = titleEl.text().trim();
        if (!title || title.length < 3) return;

        const companyEl = $el.find(".base-search-card__subtitle, [class*='job-search-card__subtitle'], h4").first();
        const company = companyEl.text().trim() || "Company";

        const locationEl = $el.find(".job-search-card__location, [class*='location'], .entity-result__secondary-subtitle").first();
        const location = locationEl.text().trim() || city || "Pakistan";

        const linkEl = $el.find("a[href*='/jobs/view/']").first();
        const href = linkEl.attr("href");
        const jobUrl = href
          ? href.startsWith("http")
            ? href.split("?")[0]
            : `https://www.linkedin.com${href.split("?")[0]}`
          : undefined;

        const dateEl = $el.find("time, [class*='date'], .job-search-card__listdate").first();
        const postedAt = dateEl.attr("datetime") || dateEl.text().trim() || undefined;

        const salaryEl = $el.find("[class*='salary'], [class*='compensation']").first();
        const salary = salaryEl.text().trim() || undefined;

        jobs.push({
          id: `linkedin-${Date.now()}-${jobs.length}`,
          title,
          company,
          location,
          description: "View full job description on LinkedIn.",
          salary,
          type: "Full-time",
          url: jobUrl,
          postedAt,
          source: "LinkedIn",
          category: guessCategory(title),
          experience: guessExperience(title),
        });
      });

      if (jobs.length > 0) break;
    }

    return jobs.slice(0, 10);
  } catch (err) {
    console.error("[scraper:linkedin] Failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

// ─── Unified Multi-Source Scraper ─────────────────────────────────────────────

export async function scrapeAllSources(
  query: string,
  city?: string
): Promise<ScrapedJob[]> {
  // Scrape all sources in parallel
  const results = await Promise.allSettled([
    scrapeRozee(query, city),
    scrapeIndeed(query, city),
    scrapeLinkedIn(query, city),
  ]);

  const allJobs: ScrapedJob[] = [];
  for (const result of results) {
    if (result.status === "fulfilled" && result.value.length > 0) {
      allJobs.push(...result.value);
    }
  }

  // Deduplicate by title+company combo
  const seen = new Set<string>();
  const unique: ScrapedJob[] = [];
  for (const job of allJobs) {
    const key = `${job.title.toLowerCase()}-${job.company.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(job);
    }
  }

  return unique;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function guessCategory(title: string): string {
  const t = title.toLowerCase();
  if (/engineer|developer|software|backend|frontend|full.?stack|devops|sre/.test(t)) return "Engineering";
  if (/design|ux|ui|graphic|creative/.test(t)) return "Design";
  if (/marketing|seo|content|social media|brand/.test(t)) return "Marketing";
  if (/sales|business development|account manager/.test(t)) return "Sales";
  if (/data|analyst|machine learning|ai |ml |analytics/.test(t)) return "Data Science";
  if (/finance|accountant|auditor|controller/.test(t)) return "Finance";
  if (/hr|human resource|recruit|talent/.test(t)) return "HR";
  if (/support|helpdesk|customer service/.test(t)) return "Support";
  if (/manager|director|lead|head /.test(t)) return "Management";
  return "General";
}

function guessExperience(title: string): string {
  const t = title.toLowerCase();
  if (/intern|trainee|junior|entry|fresher|graduate/.test(t)) return "0-1 years";
  if (/senior|lead|principal|staff|architect/.test(t)) return "3-5 years";
  if (/mid|experienced/.test(t)) return "2-4 years";
  return "1-3 years";
}
