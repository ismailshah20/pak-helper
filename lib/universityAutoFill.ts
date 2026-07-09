/**
 * University Auto-Fill — uses Playwright (via BrowserEngine) to fill admission
 * forms on FAST (admissions.nu.edu.pk) and NUST (ugadmissions.nust.edu.pk).
 *
 * IMPORTANT LIMITATIONS:
 * - Both portals require account registration/login
 * - Forms are JavaScript-rendered (SPA) — Playwright handles this
 * - File uploads cannot be automated without actual files
 * - Returns filled URL so user can review and submit
 *
 * NOTE: Migrated from Puppeteer to Playwright (BrowserEngine).
 */

import { BrowserEngine } from "./browser";

// ─── Types ───────────────────────────────────────────────────────────────────
export interface UniFillField {
  key: string;       // Field identifier (e.g. "fullName", "cnic")
  value: string;     // Value to fill
  selector?: string; // Optional CSS selector override
}

export interface UniFillResult {
  success: boolean;
  filledUrl?: string;
  message: string;
  loginRequired?: boolean;
  fieldsFound: number;
  fieldsFilled: number;
  pagesCompleted?: string[];
}

// ─── University config ────────────────────────────────────────────────────────
interface UniConfig {
  name: string;
  admissionUrl: string;
  registrationUrl: string;
  applyUrl: string;
  requiredFields: { key: string; label: string; type: string }[];
  fieldSelectors: Record<string, string[]>;
  loginIndicator: string[];
}

const UNIVERSITIES: Record<string, UniConfig> = {
  fast: {
    name: "FAST NUCES",
    admissionUrl: "https://admissions.nu.edu.pk/",
    registrationUrl: "https://admissions.nu.edu.pk/Account/Register",
    applyUrl: "https://admissions.nu.edu.pk/Application/Apply",
    requiredFields: [
      { key: "fullName", label: "Full Name (as per SSC)", type: "text" },
      { key: "fatherName", label: "Father's Name", type: "text" },
      { key: "cnic", label: "CNIC / B-Form Number", type: "text" },
      { key: "dob", label: "Date of Birth", type: "date" },
      { key: "email", label: "Email Address", type: "email" },
      { key: "phone", label: "Mobile Number", type: "tel" },
      { key: "address", label: "Postal Address", type: "text" },
      { key: "city", label: "City / District", type: "text" },
      { key: "matricMarks", label: "Matric / SSC Marks", type: "text" },
      { key: "matricBoard", label: "Matric Board", type: "text" },
      { key: "matricYear", label: "Matric Passing Year", type: "text" },
      { key: "interMarks", label: "Inter / HSSC Marks", type: "text" },
      { key: "interBoard", label: "Inter Board", type: "text" },
      { key: "interYear", label: "Inter Passing Year", type: "text" },
      { key: "program", label: "Preferred Program", type: "text" },
      { key: "campus", label: "Preferred Campus", type: "text" },
    ],
    fieldSelectors: {
      fullName: ['input[name*="name"]', 'input[id*="name"]', 'input[placeholder*="name" i]'],
      fatherName: ['input[name*="father"]', 'input[id*="father"]'],
      cnic: ['input[name*="cnic"]', 'input[name*="nic"]', 'input[id*="cnic"]', 'input[placeholder*="cnic" i]'],
      dob: ['input[type="date"]', 'input[name*="dob"]', 'input[name*="birth"]', 'input[id*="dob"]'],
      email: ['input[type="email"]', 'input[name*="email"]', 'input[id*="email"]'],
      phone: ['input[type="tel"]', 'input[name*="phone"]', 'input[name*="mobile"]', 'input[id*="phone"]'],
      address: ['textarea[name*="address"]', 'input[name*="address"]', 'textarea[id*="address"]'],
      city: ['input[name*="city"]', 'input[id*="city"]', 'select[name*="city"]'],
      matricMarks: ['input[name*="matric"]', 'input[name*="ssc"]', 'input[name*="marks"][id*="matric"]'],
      matricBoard: ['input[name*="matric"][id*="board"]', 'select[name*="matric"]', 'select[name*="board"]'],
      matricYear: ['input[name*="matric"][id*="year"]', 'input[name*="ssc"][id*="year"]', 'select[name*="year"]'],
      interMarks: ['input[name*="inter"]', 'input[name*="hssc"]', 'input[name*="marks"][id*="inter"]'],
      interBoard: ['input[name*="inter"][id*="board"]', 'select[name*="inter"]', 'select[name*="board"]'],
      interYear: ['input[name*="inter"][id*="year"]', 'input[name*="hssc"][id*="year"]', 'select[name*="year"]'],
      program: ['select[name*="program"]', 'select[id*="program"]', 'select[name*="degree"]', 'input[name*="program"]'],
      campus: ['select[name*="campus"]', 'select[id*="campus"]', 'select[name*="preference"]'],
    },
    loginIndicator: ["sign in", "login", "register", "create account", "sign in to apply"],
  },

  nust: {
    name: "NUST",
    admissionUrl: "https://ugadmissions.nust.edu.pk/",
    registrationUrl: "https://ugadmissions.nust.edu.pk/Register",
    applyUrl: "https://ugadmissions.nust.edu.pk/Application",
    requiredFields: [
      { key: "fullName", label: "Full Name", type: "text" },
      { key: "fatherName", label: "Father's Name", type: "text" },
      { key: "cnic", label: "CNIC Number", type: "text" },
      { key: "dob", label: "Date of Birth", type: "date" },
      { key: "gender", label: "Gender", type: "text" },
      { key: "email", label: "Email Address", type: "email" },
      { key: "phone", label: "Mobile Number", type: "tel" },
      { key: "address", label: "Permanent Address", type: "text" },
      { key: "city", label: "City / District", type: "text" },
      { key: "province", label: "Province", type: "text" },
      { key: "matricMarks", label: "SSC / O-Level Marks / Grade", type: "text" },
      { key: "matricBoard", label: "SSC Board / Institution", type: "text" },
      { key: "matricYear", label: "SSC Passing Year", type: "text" },
      { key: "interMarks", label: "HSSC / A-Level Marks / Grade", type: "text" },
      { key: "interBoard", label: "HSSC Board / Institution", type: "text" },
      { key: "interYear", label: "HSSC Passing Year", type: "text" },
      { key: "program1", label: "1st Preference Program", type: "text" },
      { key: "program2", label: "2nd Preference Program", type: "text" },
      { key: "program3", label: "3rd Preference Program", type: "text" },
    ],
    fieldSelectors: {
      fullName: ['input[name*="name"]', 'input[id*="name"]', 'input[placeholder*="name" i]'],
      fatherName: ['input[name*="father"]', 'input[id*="father"]'],
      cnic: ['input[name*="cnic"]', 'input[name*="nic"]', 'input[id*="cnic"]'],
      dob: ['input[type="date"]', 'input[name*="dob"]', 'input[name*="birth"]'],
      gender: ['select[name*="gender"]', 'select[id*="gender"]', 'input[name*="gender"]'],
      email: ['input[type="email"]', 'input[name*="email"]', 'input[id*="email"]'],
      phone: ['input[type="tel"]', 'input[name*="phone"]', 'input[name*="mobile"]', 'input[id*="phone"]'],
      address: ['textarea[name*="address"]', 'input[name*="address"]', 'textarea[id*="permanent"]'],
      city: ['input[name*="city"]', 'input[id*="city"]', 'select[name*="city"]'],
      province: ['select[name*="province"]', 'select[id*="province"]'],
      matricMarks: ['input[name*="ssc"]', 'input[name*="matric"]', 'input[name*="marks"][id*="ssc"]'],
      matricBoard: ['select[name*="ssc"][id*="board"]', 'input[name*="ssc"][id*="board"]', 'select[name*="matric"]'],
      matricYear: ['input[name*="ssc"][id*="year"]', 'select[name*="ssc"][id*="year"]'],
      interMarks: ['input[name*="hssc"]', 'input[name*="inter"]', 'input[name*="marks"][id*="hssc"]'],
      interBoard: ['select[name*="hssc"][id*="board"]', 'select[name*="inter"]', 'input[name*="hssc"][id*="board"]'],
      interYear: ['input[name*="hssc"][id*="year"]', 'select[name*="hssc"][id*="year"]'],
      program1: ['select[name*="pref"][id*="1"]', 'select[id*="ProgramPreference1"]', 'select[name*="program"][id*="1"]'],
      program2: ['select[name*="pref"][id*="2"]', 'select[id*="ProgramPreference2"]', 'select[name*="program"][id*="2"]'],
      program3: ['select[name*="pref"][id*="3"]', 'select[id*="ProgramPreference3"]', 'select[name*="program"][id*="3"]'],
    },
    loginIndicator: ["sign in", "login", "register", "create account", "new user"],
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function detectLoginRequired(pageText: string, keywords: string[]): boolean {
  const lower = pageText.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

function detectCaptcha(pageText: string): boolean {
  const lower = pageText.toLowerCase();
  return ["captcha", "recaptcha", "hcaptcha", "verify you are human", "security check"].some((kw) => lower.includes(kw));
}

// ─── Fill a single form field using multiple selector strategies ─────────────
async function fillField(engine: BrowserEngine, key: string, value: string, selectors: string[]): Promise<boolean> {
  for (const sel of selectors) {
    try {
      await engine.waitForSelector(sel, { state: "visible", timeout: 5000 });

      const tagName = await engine.evaluateWithArgs(
        (s: string) => {
          const el = document.querySelector(s);
          return el?.tagName.toLowerCase() ?? "";
        },
        sel,
      );

      if (tagName === "select") {
        await engine.evaluateWithArgs(
          (args: { s: string; val: string }) => {
            const el = document.querySelector(args.s) as HTMLSelectElement;
            if (!el) return;
            const opt = [...el.options].find(
              (o) => o.value === args.val || o.text.toLowerCase().includes(args.val.toLowerCase()),
            );
            if (opt) {
              el.value = opt.value;
              el.dispatchEvent(new Event("change", { bubbles: true }));
            }
          },
          { s: sel, val: value },
        );
        return true;
      }

      // Check for file input
      const inputType = await engine.evaluateWithArgs(
        (s: string) => {
          const el = document.querySelector(s) as HTMLInputElement;
          return el?.type || "";
        },
        sel,
      );

      if (inputType === "file") {
        return false; // Skip file uploads (can't automate without actual files)
      }

      // Clear and type
      await engine.type({ selector: sel, text: value, clearFirst: true, delay: 15 });
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

// ─── Main auto-fill function ──────────────────────────────────────────────────
export async function autoFillUniversityForm(
  universityName: string,
  fields: UniFillField[],
): Promise<UniFillResult> {
  const uni = universityName.toLowerCase() === "nust" ? UNIVERSITIES.nust : UNIVERSITIES.fast;
  let engine: BrowserEngine | null = null;

  try {
    engine = new BrowserEngine({
      headless: true,
      viewportWidth: 1280,
      viewportHeight: 720,
      defaultTimeout: 15_000,
      navigationTimeout: 30_000,
    });

    await engine.launch();

    // Step 1: Navigate to admission page
    await engine.navigate({
      url: uni.admissionUrl,
      waitUntil: "networkidle",
      timeout: 30000,
    });

    let pageText = await engine.evaluate(() => document.body.innerText);

    // Check for login requirement
    if (detectLoginRequired(pageText, uni.loginIndicator)) {
      await engine.close();
      return {
        success: false,
        filledUrl: uni.registrationUrl,
        message: `${uni.name} admission portal par pehle register/login karna zaroori hai. Yeh link khol kar account banayein.`,
        loginRequired: true,
        fieldsFound: fields.length,
        fieldsFilled: 0,
        pagesCompleted: [],
      };
    }

    // Check for CAPTCHA
    if (detectCaptcha(pageText)) {
      await engine.close();
      return {
        success: false,
        filledUrl: uni.admissionUrl,
        message: `${uni.name} portal ne CAPTCHA detect kiya. Manual apply karein.`,
        fieldsFound: fields.length,
        fieldsFilled: 0,
        pagesCompleted: [],
      };
    }

    // Step 2: Try to navigate to the application/apply page
    const pagesCompleted: string[] = [];
    let currentUrl = engine.getCurrentUrl();

    // Try clicking "Apply Now" or "New Application" links/buttons
    const applyLinks = [
      'a[href*="apply"]',
      'a[href*="Apply"]',
      'a[href*="Application"]',
      'button:has-text("Apply")',
      'a:has-text("Apply Now")',
      'a:has-text("New Application")',
      'a:has-text("Apply Online")',
    ];

    for (const linkSel of applyLinks) {
      try {
        await engine.waitForSelector(linkSel, { state: "visible", timeout: 3000 });
        await engine.click({ selector: linkSel, waitForNavigation: "networkidle" });
        pagesCompleted.push(`Navigated via ${linkSel}`);
        break;
      } catch {
        continue;
      }
    }

    // If we're still on the same page, try direct navigation
    if (engine.getCurrentUrl() === currentUrl) {
      try {
        await engine.navigate({
          url: uni.applyUrl,
          waitUntil: "networkidle",
          timeout: 15000,
        });
        pagesCompleted.push("Direct navigation to apply page");
      } catch {
        // Stay on current page
      }
    }

    currentUrl = engine.getCurrentUrl();

    // Step 3: Fill form fields
    const selectors = uni.fieldSelectors;
    let fieldsFilled = 0;

    for (const field of fields) {
      if (!field.value.trim()) continue;

      const fieldSelectors = field.selector
        ? [`[name="${field.selector}"]`, `[id="${field.selector}"]`]
        : selectors[field.key] || [`[name*="${field.key}"]`, `[id*="${field.key}"]`];

      const filled = await fillField(engine, field.key, field.value, fieldSelectors);
      if (filled) fieldsFilled++;
    }

    pagesCompleted.push(`Filled ${fieldsFilled}/${fields.length} fields`);

    await engine.close();
    engine = null;

    return {
      success: fieldsFilled > 0,
      filledUrl: currentUrl || uni.applyUrl,
      message: fieldsFilled > 0
        ? `${fieldsFilled} fields ${uni.name} admission form mein fill kar diye! Portal par ja kar review karein aur submit karein. ✅`
        : `${uni.name} admission par form fields identify nahi ho saken. Portal par ja kar manually apply karein.`,
      fieldsFound: fields.length,
      fieldsFilled,
      pagesCompleted,
    };
  } catch (err) {
    if (engine) await engine.close().catch(() => {});
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      filledUrl: uni?.admissionUrl || universityName,
      message: `Auto-fill masla: ${errMsg}. ${uni?.name || "University"} portal par ja kar manually apply karein.`,
      fieldsFound: fields.length,
      fieldsFilled: 0,
      pagesCompleted: [],
    };
  }
}
