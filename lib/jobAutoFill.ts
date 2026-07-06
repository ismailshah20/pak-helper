/**
 * Job Auto-Fill — uses Puppeteer to fill job application forms on original sites.
 *
 * IMPORTANT LIMITATIONS:
 * - Many job sites (LinkedIn, Rozee.pk) require login to apply
 * - CAPTCHAs may block automation
 * - Works best for simple form submissions
 * - Falls back gracefully when automation fails
 *
 * For Vercel deployment: Puppeteer does NOT work on serverless functions.
 * This is designed for local development. Deploy with caution.
 */

import puppeteer, { Browser } from "puppeteer";

// ─── Types ───────────────────────────────────────────────────────────────────
export interface AutoFillField {
  key: string;
  value: string;
  /** Original field name/selector from scraped form (use as direct CSS selector) */
  selector?: string;
}

export interface AutoFillResult {
  success: boolean;
  filledUrl?: string;
  message: string;
  loginRequired?: boolean;
  captchaDetected?: boolean;
}

// ─── Known job site apply URL patterns ───────────────────────────────────────
function getApplyUrl(jobUrl: string): string {
  try {
    const url = new URL(jobUrl);
    const host = url.hostname.replace("www.", "");

    // Try to navigate to the apply page
    if (host.includes("linkedin")) {
      // LinkedIn apply: /jobs/view/{id}/apply/
      const match = jobUrl.match(/\/jobs\/view\/(\d+)/);
      if (match) return `https://www.linkedin.com/jobs/view/${match[1]}/apply/`;
    }
    if (host.includes("rozee")) {
      // Rozee apply: /job/{slug}/apply
      const match = jobUrl.match(/\/job\/([^/]+)/);
      if (match) return `https://www.rozee.pk/job/${match[1]}/apply`;
    }
    if (host.includes("indeed")) {
      // Indeed apply: /viewjob?jk={id}
      const match = jobUrl.match(/[?&]jk=([^&]+)/);
      if (match) return `https://pk.indeed.com/apply?jk=${match[1]}`;
    }
  } catch {}
  return jobUrl;
}

// ─── Detect login requirement ────────────────────────────────────────────────
function detectLoginRequired(pageText: string): boolean {
  const loginKeywords = [
    "sign in", "signin", "log in", "login", "log in to apply",
    "sign in to apply", "create account", "register",
    "sign in with", "continue with",
  ];
  const lower = pageText.toLowerCase();
  return loginKeywords.some((kw) => lower.includes(kw));
}

// ─── Detect CAPTCHA ──────────────────────────────────────────────────────────
function detectCaptcha(pageText: string): boolean {
  const captchaKeywords = [
    "captcha", "recaptcha", "hcaptcha", "verify you are human",
    "are you a robot", "security check",
  ];
  const lower = pageText.toLowerCase();
  return captchaKeywords.some((kw) => lower.includes(kw));
}

// ─── Try multiple strategies to find a field element ─────────────────────
async function findFieldElement(page: any, key: string, directSelector?: string): Promise<any | null> {
  // Strategy 1: Use the direct name/ID selector from scraped form
  if (directSelector) {
    // Try as name attribute first, then as ID
    const selectors = [
      `[name="${directSelector}"]`,
      `[id="${directSelector}"]`,
      `[name*="${directSelector}" i]`,
    ];
    for (const sel of selectors) {
      try {
        const el = await page.$(sel);
        if (el) return el;
      } catch {}
    }
  }

  // Strategy 2: Try matching the key as a CSS name/id selector
  // (skip if directSelector already matched — both would use `[name="key"]`)
  if (key !== directSelector) {
    try {
      const el = await page.$(`[name="${key}"]`);
      if (el) return el;
    } catch {}
    try {
      const el = await page.$(`[id="${key}"]`);
      if (el) return el;
    } catch {}
  }

  // Strategy 3: Pattern-based guessing for common fields
  const patterns: Record<string, string[]> = {
    fullName: ['input[name*="name"]', 'input[type="text"][id*="name"]', 'input[placeholder*="name" i]', 'input[id*="full" i]'],
    email: ['input[type="email"]', 'input[name*="email"]', 'input[placeholder*="email" i]'],
    phone: ['input[type="tel"]', 'input[name*="phone"]', 'input[name*="mobile"]', 'input[placeholder*="phone" i]'],
    coverLetter: ['textarea', 'div[contenteditable="true"]', 'textarea[name*="cover"]', 'textarea[id*="message"]'],
    resume: ['input[type="file"]', 'input[name*="resume"]', 'input[name*="cv"]', 'input[name*="file"]'],
  };

  const guessSelectors = patterns[key] || [];
  for (const sel of guessSelectors) {
    try {
      const el = await page.$(sel);
      if (el) return el;
    } catch {}
  }

  // Strategy 4: Try matching by label text
  try {
    const labelEl = await page.$(`label:has(+ input[name], + textarea, + select)`);
    if (labelEl) {
      const labelText = await page.evaluate((el: any) => el.textContent?.trim().toLowerCase(), labelEl);
      if (labelText && (labelText.includes(key.toLowerCase()) || key.toLowerCase().includes(labelText))) {
        const name = await page.evaluate((el: any) => el.getAttribute("for"), labelEl);
        if (name) {
          const el = await page.$(`[name="${name}"]`);
          if (el) return el;
        }
      }
    }
  } catch {}

  return null;
}

// ─── Main auto-fill function ────────────────────────────────────────────────
export async function autoFillJobForm(
  jobUrl: string,
  fields: AutoFillField[],
): Promise<AutoFillResult> {
  let browser: Browser | null = null;

  try {
    const targetUrl = getApplyUrl(jobUrl);

    browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    const page = await browser.newPage();
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36"
    );

    // Navigate to the job page
    await page.goto(targetUrl, { waitUntil: "networkidle2", timeout: 30000 });

    const pageText = await page.evaluate(() => document.body.innerText);

    // Check for login requirement
    if (detectLoginRequired(pageText)) {
      await browser.close();
      return {
        success: false,
        filledUrl: targetUrl,
        message: "Original website par login required hai. Aap wahan ja kar manually apply karein.",
        loginRequired: true,
      };
    }

    // Check for CAPTCHA
    if (detectCaptcha(pageText)) {
      await browser.close();
      return {
        success: false,
        filledUrl: targetUrl,
        message: "Site ne CAPTCHA detect kiya. Manual apply karein.",
        captchaDetected: true,
      };
    }

    // Try to fill form fields
    let filledCount = 0;
    for (const field of fields) {
      if (!field.value.trim()) continue;

      try {
        const el = await findFieldElement(page, field.key, field.selector);
        if (el) {
          await el.click();
          await el.type(field.value, { delay: 30 });
          filledCount++;
        }
      } catch {
        // Field not found or not fillable — skip
      }
    }

    await browser.close();

    if (filledCount === 0) {
      return {
        success: false,
        filledUrl: targetUrl,
        message: "Form fields identify nahi ho sake. Aap original site par ja kar manually apply karein.",
      };
    }

    return {
      success: true,
      filledUrl: targetUrl,
      message: `${filledCount} fields fill kar diye gaye hain. Original site par ja kar confirm karein aur submit karein. ✅`,
    };
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    const errMsg = err instanceof Error ? err.message : String(err);

    return {
      success: false,
      message: `Auto-fill masla: ${errMsg}. Manual apply karein.`,
      filledUrl: getApplyUrl(jobUrl),
    };
  }
}
