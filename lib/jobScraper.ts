/**
 * Job Scraper — uses You.com Search API as primary source for live job listings.
 *
 * Flow:
 *   1. You.com API (requires YOUCOM_API_KEY in env)
 *   2. DuckDuckGo / Google fallback via webSearchWithFallback()
 *
 * No AI hallucination, no static mock data — only real web results.
 */

import { youSearch } from "./youSearch";
import { webSearchWithFallback } from "./webSearchApi";

export interface ScrapedJob {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: string;
  type?: string;
  description: string;
  url?: string;
  postedAt?: string;
  source?: string;
  category?: string;
  experience?: string;
}

export interface JobSearchResult {
  jobs: ScrapedJob[];
  total: number;
  page: number;
  pageSize: number;
}

// ─── Job site names — used to prevent them being used as company names ─────
const JOB_SITE_NAMES = new Set([
  "LinkedIn", "Indeed", "Glassdoor", "Rozee.pk", "Rozee",
  "Mustakbil.com", "Mustakbil", "BrightSpyre", "Naukri",
  "Google Jobs", "ZipRecruiter", "Upwork", "Monster",
  "CareerBuilder", "Dice", "SimplyHired", "JobStreet",
]);

// ─── Helper: Extract domain from URL for source name ─────────────────────────

function extractSource(url: string, defaultSource = "Job Site"): string {
  try {
    const hostname = new URL(url).hostname.replace("www.", "");
    if (hostname.includes("rozee")) return "Rozee.pk";
    if (hostname.includes("linkedin")) return "LinkedIn";
    if (hostname.includes("indeed")) return "Indeed";
    if (hostname.includes("mustakbil")) return "Mustakbil.com";
    if (hostname.includes("brightspyre")) return "BrightSpyre";
    if (hostname.includes("pakistanjobs")) return "PakistanJobs";
    if (hostname.includes("naukri")) return "Naukri";
    if (hostname.includes("glassdoor")) return "Glassdoor";
    if (hostname.includes("google")) return "Google Jobs";
    const parts = hostname.split(".");
    return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  } catch {
    return defaultSource;
  }
}

// ─── Helper: Guess category from job title ───────────────────────────────────

function guessCategory(title: string): string | undefined {
  const t = title.toLowerCase();
  if (/engineer|developer|software|backend|frontend|full.?stack|devops|sre|programmer/.test(t)) return "Engineering";
  if (/design|ux|ui|graphic|creative|visual|art/.test(t)) return "Design";
  if (/marketing|seo|content|social.?media|brand|digital.?marketing/.test(t)) return "Marketing";
  if (/sales|business.?development|account.?manager|b2b/.test(t)) return "Sales";
  if (/data|analyst|machine.?learning|ai|ml|analytics|data.?science/.test(t)) return "Data Science";
  if (/finance|accountant|auditor|controller|tax/.test(t)) return "Finance";
  if (/hr|human.?resource|recruit|talent|people/.test(t)) return "HR";
  if (/support|helpdesk|customer.?service|customer.?support/.test(t)) return "Support";
  if (/manager|director|lead|head/.test(t)) return "Management";
  return undefined;
}

// ─── Helper: Extract a date string from snippet ──────────────────────────────

function extractDate(text: string): string | undefined {
  // Relative date patterns (e.g. "2 days ago") — use the full match string
  const relativePatterns = [
    /(?:Posted|Added|new)\s+(\d+\s+(?:day|days|hour|hours|week|weeks|month|months)\s+ago)/i,
    /(\d+\s+(?:day|days|hour|hours|week|weeks|month|months)\s+ago)/i,
  ];

  for (const pattern of relativePatterns) {
    const match = text.match(pattern);
    if (match) {
      const dateStr = match[1] || match[0];
      return dateStr.length < 50 ? dateStr.trim() : undefined;
    }
  }

  // Absolute date patterns — use the captured group (match[1])
  const absolutePatterns = [
    /(?:Posted|Published|Added|Uploaded)\s*(?:on|:)?\s*(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4})/i,
    /(?:Posted|Published|Added|Uploaded)\s*(?:on|:)?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i,
    /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4})/i,
    /(?:Updated|Modified):?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i,
  ];

  for (const pattern of absolutePatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const dateStr = match[1];
      return dateStr.length < 50 ? dateStr.trim() : undefined;
    }
  }

  return undefined;
}

// ─── Helper: Extract company from URL domain (fallback) ─────────────────────

function extractCompanyFromUrl(url: string): string | undefined {
  try {
    const hostname = new URL(url).hostname.replace("www.", "");
    // Job site domains — these are sources, NOT companies hiring
    const jobSiteDomains = [
      "linkedin.com", "rozee.pk", "indeed.com", "pk.indeed.com",
      "mustakbil.com", "brightspyre.com", "naukri.com",
      "glassdoor.com", "google.com", "ziprecruiter.com",
      "upwork.com", "monster.com", "careerbuilder.com",
    ];

    for (const domain of jobSiteDomains) {
      if (hostname.includes(domain)) return undefined;
    }

    const parts = hostname.split(".");
    const name = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    return name.length < 30 ? name : undefined;
  } catch {
    return undefined;
  }
}

// ─── Helper: Guess job type from snippet text ────────────────────────────────

function guessType(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (/\bremote\b/.test(lower)) return "Remote";
  if (/\bpart.?time\b/.test(lower)) return "Part-time";
  if (/\bintern\b/.test(lower)) return "Internship";
  if (/\bfreelance\b|contract\b/.test(lower)) return "Contract";
  return "Full-time";
}

// ─── Helper: Guess experience level from snippet text ────────────────────────

function guessExperience(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (/\bintern\b|fresh|entry.level|0[\s-]1|junior/.test(lower)) return "0-1 years";
  if (/\bsenior\b|lead\b|principal|architect|staff|5\+|5[\s-]/.test(lower)) return "3-5 years";
  if (/\bmid.level|2[\s-]4|3[\s-]5/.test(lower)) return "2-4 years";
  return undefined;
}

// ─── Helper: Extract salary from snippet text ────────────────────────────────

function extractSalary(text: string): string | undefined {
  // PKR patterns: Rs. 80,000 – 150,000, PKR 50k-100k, 80,000 – 120,000
  const pkrMatch = text.match(/(?:Rs\.?\s*)?(?:PKR\s*)?[₹$]?\s*[\d,]+(?:\s*[–\-–to]\s*[₹$]?\s*[\d,]+)?\s*(?:k|,?000)?(?:\s*per\s*(?:month|year|annum))?/i);
  if (pkrMatch) {
    let s = pkrMatch[0].trim();
    // Normalize
    if (!s.startsWith("Rs.") && !s.startsWith("PKR") && !s.startsWith("$") && !s.startsWith("₹")) {
      const nums = s.match(/[\d,]+/g);
      if (nums && nums.length > 0) s = `Rs. ${s}`;
    }
    return s.length < 60 ? s : undefined;
  }
  return undefined;
}

// ─── Helper: Extract location from snippet ───────────────────────────────────

function extractLocation(text: string, preferredCity?: string): string {
  if (preferredCity) return preferredCity;
  const cities = [
    "Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad",
    "Multan", "Hyderabad", "Peshawar", "Quetta", "Gujranwala",
    "Sialkot", "Bahawalpur", "Sargodha", "Sukkur", "Larkana",
  ];
  for (const city of cities) {
    if (text.toLowerCase().includes(city.toLowerCase())) return city;
  }
  return "Pakistan";
}

// ─── Helper: Clean a search-result-page title into a job title ───────────────

function cleanTitle(rawTitle: string, query: string): string {
  // Remove trailing "..."
  let t = rawTitle.replace(/\s*\.\.\.\s*$/, "");

  // Remove leading count prefixes: "42 ", "100+ ", "25+ "
  t = t.replace(/^\d+\+?\s*/, "");

  // Remove trailing site names: " | Glassdoor", " | Indeed", " - LinkedIn", " - Upwork"
  t = t.replace(/\s*[-–—|›]\s*(Glassdoor|Indeed|LinkedIn|Naukri|Rozee|Mustakbil|ZipRecruiter|Upwork|Google\s*Jobs|Monster)\s*$/i, "");

  // Remove "Jobs" or "Job" as whole words (fixes "Jobs"→"s" bug)
  t = t.replace(/\bJobs?\b/gi, "");

  // Remove other job-generic words as whole words
  t = t.replace(/\b(Employment|Vacanc(?:y|ies)|Opening|Career|Opportunit(?:y|ies)|Hiring|Listing|Position)\b/gi, "");

  // Remove date patterns: "21 April, 2026", "July 2025", "24 June, 2025"
  t = t.replace(/\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*,?\s*\d{4}/gi, "");

  // Remove month+year without day: "July 2025", "December 2025"
  t = t.replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4}/gi, "");

  // Remove standalone "s" that remains after "Jobs" → "" stripping (e.g., "Developer s in" → "Developer in")
  t = t.replace(/\bs\s+(?=in|at|for|of|-|–)/gi, " ");

  // Remove stray commas before "in" / "at": "Developer, in Karachi" → "Developer in Karachi"
  t = t.replace(/,\s*(?=in|at|for|of)/g, "");

  // Collapse multiple spaces
  t = t.replace(/\s+/g, " ").trim();

  // Remove trailing "in Pakistan" or "in Karachi" — we'll add location separately
  t = t.replace(/\s+in\s+(Pakistan|Karachi|Lahore|Islamabad|Rawalpindi|Faisalabad|Multan|Hyderabad|Peshawar|Quetta|Gujranwala|Sialkot|Bahawalpur|Sargodha|Sukkur|Larkana)\s*$/i, "").trim();

  // Remove leading/trailing punctuation
  t = t.replace(/^[,\s-]+/, "").replace(/[,\s-]+$/, "").trim();

  // If title is too short or too generic, use the job title from the query
  if (t.length < 5 || /^(React|Vue|Angular|Node|Python|Java|JavaScript|Developer|Engineer|Manager|Frontend|Backend|Full.Stack|Software|Web|Mobile)$/i.test(t)) {
    // Extract the meaningful part from the query (e.g., "React Developer jobs in Karachi" → "React Developer")
    const queryMatch = query.match(/^([^\d]+?)(?:jobs?|hiring|in\s+[a-z]+|Pakistan)/i);
    if (queryMatch && queryMatch[1].trim().length > 3) {
      t = queryMatch[1].trim();
    }
  }

  // Final cleanup — title case for first letter
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t || "Job Opportunity";
}

// ─── Helper: Extract company from snippet text (when title patterns fail) ────

function extractCompanyFromSnippet(snippet: string): string | undefined {
  // Try "at CompanyName" pattern at end of snippet
  const atMatch = snippet.match(/\bat\s+([A-Z][A-Za-z0-9&.'-]{2,40})\s*(?:\.|,|\s|$)/);
  if (atMatch && atMatch[1] && !JOB_SITE_NAMES.has(atMatch[1])) return atMatch[1];

  // Try "CompanyName (is )hiring/looking/seeking"
  const hiringMatch = snippet.match(/([A-Z][A-Za-z0-9&.'-]{2,40})\s+(?:is\s+)?(?:hiring|hires|looking for|seeks|needs)/i);
  if (hiringMatch && hiringMatch[1] && !JOB_SITE_NAMES.has(hiringMatch[1])) return hiringMatch[1];

  return undefined;
}

// ─── Helper: Check if a name is a known job site (used as company filter) ────

function isJobSiteName(name: string): boolean {
  return JOB_SITE_NAMES.has(name);
}

// ─── Parse a search result into a ScrapedJob ─────────────────────────────────

function resultToJob(
  item: { title: string; url: string; snippet: string },
  query: string,
  index: number,
): ScrapedJob {
  const snippet = item.snippet;
  const rawTitle = item.title;
  const fullText = `${rawTitle} ${snippet}`;

  // ── Clean the title ──
  const jobTitle = cleanTitle(rawTitle, query);

  // ── Extract company name ──
  // 1. Try patterns from the cleaned title and snippet
  let company = findCompanyInText(rawTitle, snippet, item.url);

  // 2. Try snippet-specific patterns
  if (!company || isJobSiteName(company)) {
    const fromSnippet = extractCompanyFromSnippet(snippet);
    if (fromSnippet) company = fromSnippet;
  }

  // 3. Final fallback — generic "Company" instead of a job site name
  if (!company || isJobSiteName(company)) {
    company = "Company";
  }

  const location = extractLocation(fullText, undefined);
  const salary = extractSalary(fullText);
  const type = guessType(fullText);
  const experience = guessExperience(fullText);
  const source = extractSource(item.url);
  const postedAt = extractDate(fullText);
  const category = guessCategory(jobTitle);

  const description = snippet.slice(0, 300) || "Job listing — view on company website for details.";

  return {
    id: `youjob-${Date.now()}-${index}`,
    title: jobTitle,
    company: company || "Company",
    location,
    description,
    salary,
    type,
    url: item.url,
    postedAt,
    source,
    category,
    experience,
  };
}

// ─── Helper: Find company name in title text ─────────────────────────────────

function findCompanyInText(rawTitle: string, snippet: string, url: string): string | undefined {
  const fullText = `${rawTitle} ${snippet}`;

  // Patterns in order of specificity
  const patterns: RegExp[] = [
    // "Title - CompanyName" (company after dash, at the end)
    /[-–—|]\s*([A-Z][A-Za-z0-9\s&.'-]{1,40})\s*$/,
    // "Title at CompanyName"
    /\b(?:at|@)\s+([A-Z][A-Za-z0-9\s&.'-]{1,40})\s*$/i,
    // "CompanyName hiring/looking for/seeks Title"
    /([A-Z][A-Za-z0-9\s&.'-]{1,40})\s+(?:is\s+)?(?:hiring|hires|looking for|seeks|needs)/i,
    // "CompanyName - Title" (company before dash)
    /^([A-Z][A-Za-z0-9\s&.'-]{1,40})\s*[-–—|]/,
    // Snippet: "at CompanyName." or "at CompanyName,"
    new RegExp(`\\bat\\s+([A-Z][A-Za-z0-9&.'-]{${2},${40}})\\s*[\\.!,]`, 'i'),
  ];

  for (const pattern of patterns) {
    const match = fullText.match(pattern);
    if (match && match[1]) {
      const c = match[1].trim();
      // Filter out generic/garbage names
      if (
        c.length >= 2 &&
        c.length < 50 &&
        !/job|vacancy|opening|career|apply|now|hiring|position|listing|employment|opportunity/i.test(c) &&
        !isJobSiteName(c)
      ) {
        return c;
      }
    }
  }

  // Fallback: try URL domain (but only if it's NOT a job site)
  const fromUrl = extractCompanyFromUrl(url);
  if (fromUrl && !isJobSiteName(fromUrl)) return fromUrl;

  return undefined;
}

// ─── Main fetchJobs — You.com first, then fallback ───────────────────────────

export async function fetchJobs(
  query: string,
  city: string,
  category?: string,
  page: number = 1,
  pageSize: number = 9,
): Promise<JobSearchResult> {
  // Build a targeted search query for real job listings
  const parts = [query];
  if (city) parts.push(city);
  if (category && category !== "All") parts.push(category);
  parts.push("Pakistan", "2025");
  // Use keywords that strongly signal actual job postings (not tutorials/news)
  parts.push("job", "vacancy", "apply");
  // Target specific Pakistani job platforms for more relevant results
  parts.push("site:linkedin.com/jobs OR site:rozee.pk OR site:mustakbil.com OR site:brightspyre.com OR site:pk.indeed.com");
  const searchQuery = parts.join(" ");

  let searchResults: { title: string; url: string; snippet: string }[] = [];

  // ── Tier 1: You.com Search API ──
  try {
    const youResult = await youSearch(searchQuery, 15);
    if (youResult.results.length > 0) {
      console.log(`[jobScraper] You.com: ${youResult.results.length} results`);
      searchResults = youResult.results;
    }
  } catch (err) {
    console.error("[jobScraper] You.com failed:", err);
  }

  // ── Tier 2: DuckDuckGo/Google fallback ──
  if (searchResults.length === 0) {
    try {
      const fbResult = await webSearchWithFallback(searchQuery);
      if (fbResult.results.length > 0) {
        console.log(`[jobScraper] Fallback: ${fbResult.results.length} results`);
        searchResults = fbResult.results;
      }
    } catch (err) {
      console.error("[jobScraper] Fallback search failed:", err);
    }
  }

  // ── Parse results into ScrapedJob objects ──
  const allJobs: ScrapedJob[] = searchResults.map((r, i) =>
    resultToJob(r, searchQuery, i)
  );

  // Deduplicate: avoid duplicates from same URL or same title+company combo
  const seenUrls = new Set<string>();
  const seenKeys = new Set<string>();
  const uniqueJobs = allJobs.filter((job) => {
    if (!job.url) return true;
    const urlKey = job.url.split("?")[0].split("#")[0];
    if (seenUrls.has(urlKey)) return false;
    seenUrls.add(urlKey);

    const key = `${job.title.toLowerCase()}-${job.company.toLowerCase()}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  console.log(`[jobScraper] ${uniqueJobs.length} unique jobs returned`);

  // Paginate
  const total = uniqueJobs.length;
  const start = (page - 1) * pageSize;
  const paged = uniqueJobs.slice(start, start + pageSize);

  return { jobs: paged, total, page, pageSize };
}
