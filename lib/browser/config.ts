/**
 * PakHelper Browser Engine — Default Configuration
 */

import type { BrowserEngineConfig } from "./types";

// ─── Default Configuration ────────────────────────────────────────────────────

export const DEFAULT_BROWSER_CONFIG: BrowserEngineConfig = {
  headless: true,
  viewportWidth: 1280,
  viewportHeight: 720,
  locale: "en-PK",
  timezoneId: "Asia/Karachi",
  geolocation: { latitude: 24.8607, longitude: 67.0011 }, // Karachi, Pakistan
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36",
  defaultTimeout: 30_000,
  navigationTimeout: 30_000,
  ignoreHttpsErrors: false,
  launchArgs: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--disable-web-security",
    "--disable-features=IsolateOrigins,site-per-process",
  ],
};

// ─── Stealth Configuration (optional, for anti-detection) ──────────────────────

export const STEALTH_CONFIG = {
  /** Additional launch args for stealth */
  extraLaunchArgs: [
    "--disable-blink-features=AutomationControlled",
    "--disable-automation",
    "--disable-infobars",
    "--window-size=1280,720",
  ],

  /** Extra navigator.webdriver evasion */
  webdriverEvasion: true,

  /** Random viewport offset (±20px) to avoid consistent fingerprinting */
  viewportJitter: 20,
};

// ─── Selector Priorities (order in which selectors are tried) ─────────────────

export const SELECTOR_PRIORITIES = [
  // 1. Explicit data-testid / data-test attributes (most stable)
  '[data-testid="$KEY"]',
  '[data-test="$KEY"]',
  '[data-cy="$KEY"]',

  // 2. By role + accessible name
  'role=link[name*="$KEY"]',
  'role=button[name*="$KEY"]',
  'role=textbox[name*="$KEY"]',

  // 3. By placeholder text
  '[placeholder*="$KEY" i]',

  // 4. By aria-label
  '[aria-label*="$KEY" i]',

  // 5. By name attribute
  '[name="$KEY"]',
  '[name*="$KEY" i]',

  // 6. By id
  '#$KEY',

  // 7. By class name
  '[class*="$KEY" i]',

  // 8. By label text
  'text="$KEY"',
] as const;

// ─── Common Field Selectors (for auto-fill) ───────────────────────────────────

export const COMMON_FIELD_PATTERNS: Record<string, string[]> = {
  fullName: [
    'input[name*="name" i]',
    'input[id*="name" i]',
    'input[placeholder*="name" i]',
    'input[autocomplete="name"]',
  ],
  email: [
    'input[type="email"]',
    'input[name*="email" i]',
    'input[autocomplete="email"]',
  ],
  phone: [
    'input[type="tel"]',
    'input[name*="phone" i]',
    'input[name*="mobile" i]',
    'input[autocomplete="tel"]',
  ],
  password: [
    'input[type="password"]',
    'input[name*="password" i]',
    'input[autocomplete="current-password"]',
  ],
  address: [
    'textarea[name*="address" i]',
    'input[name*="address" i]',
    'input[autocomplete="street-address"]',
  ],
  city: [
    'input[name*="city" i]',
    'select[name*="city" i]',
    'input[autocomplete="address-level2"]',
  ],
  coverLetter: [
    "textarea",
    'textarea[name*="cover" i]',
    'textarea[name*="message" i]',
    'div[contenteditable="true"]',
  ],
  resume: [
    'input[type="file"]',
    'input[name*="resume" i]',
    'input[name*="cv" i]',
  ],
  submit: [
    'button[type="submit"]',
    'input[type="submit"]',
    'button:has-text("Submit")',
    'button:has-text("Apply")',
    'button:has-text("Send")',
  ],
};
