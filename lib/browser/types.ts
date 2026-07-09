/**
 * PakHelper Browser Engine — Type Definitions
 *
 * Reusable types for Playwright-based browser automation.
 * All methods on the BrowserEngine class use these types.
 */

import type { Browser, BrowserContext, Page } from "playwright";

// ─── Browser Engine Configuration ────────────────────────────────────────────

export interface BrowserEngineConfig {
  /** Whether to run in headless mode (default: true) */
  headless: boolean;

  /** Viewport width in pixels (default: 1280) */
  viewportWidth: number;

  /** Viewport height in pixels (default: 720) */
  viewportHeight: number;

  /** Locale for the browser (default: "en-PK") */
  locale: string;

  /** Time zone (default: "Asia/Karachi") */
  timezoneId: string;

  /** Geolocation coordinates (default: Karachi, Pakistan) */
  geolocation?: { latitude: number; longitude: number };

  /** Custom user agent string */
  userAgent?: string;

  /** Default timeout in ms for all operations (default: 30000) */
  defaultTimeout: number;

  /** Navigation timeout in ms (default: 30000) */
  navigationTimeout: number;

  /** Whether to ignore HTTPS errors (default: false) */
  ignoreHttpsErrors: boolean;

  /** Browser launch args */
  launchArgs: string[];

  /** Custom data directory for persistent context */
  userDataDir?: string;

  /** Proxy configuration */
  proxy?: { server: string; username?: string; password?: string };
}

// ─── Navigation Options ───────────────────────────────────────────────────────

export interface NavigateOptions {
  /** URL to navigate to */
  url: string;

  /** Wait until condition (default: "load") */
  waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";

  /** Timeout in ms (default: config.navigationTimeout) */
  timeout?: number;

  /** Referer header */
  referer?: string;
}

// ─── Scroll Options ───────────────────────────────────────────────────────────

export interface ScrollOptions {
  /** Pixels to scroll horizontally (negative = left, default: 0) */
  x?: number;

  /** Pixels to scroll vertically (negative = up, default: 500) */
  y?: number;

  /** CSS selector of element to scroll into view (overrides x/y) */
  selector?: string;

  /** Scroll behavior (default: "smooth") */
  behavior?: "smooth" | "instant" | "auto";

  /** If true, scrolls to bottom of page (overrides x/y) */
  toBottom?: boolean;

  /** If true, scrolls to top of page (overrides toBottom) */
  toTop?: boolean;
}

// ─── Click Options ────────────────────────────────────────────────────────────

export interface ClickOptions {
  /** CSS selector to click */
  selector: string;

  /** Click count (default: 1) */
  clickCount?: number;

  /** Delay between mousedown and mouseup in ms (default: 0) */
  delay?: number;

  /** Button to use (default: "left") */
  button?: "left" | "right" | "middle";

  /** Force click even if element is not visible */
  force?: boolean;

  /** Timeout in ms to wait for element (default: config.defaultTimeout) */
  timeout?: number;

  /** Wait for navigation after click (if true, waits for "networkidle") */
  waitForNavigation?: boolean | "load" | "domcontentloaded" | "networkidle";
}

// ─── Type Options ─────────────────────────────────────────────────────────────

export interface TypeOptions {
  /** CSS selector of the input to type into */
  selector: string;

  /** Text to type */
  text: string;

  /** Delay between keystrokes in ms (default: 12 — human-like) */
  delay?: number;

  /** Clear the field before typing (default: true) */
  clearFirst?: boolean;

  /** Timeout in ms to wait for element (default: config.defaultTimeout) */
  timeout?: number;
}

// ─── Upload Options ───────────────────────────────────────────────────────────

export interface UploadOptions {
  /** CSS selector of the file input element */
  selector: string;

  /** Path(s) to the file(s) to upload. Can be relative or absolute. */
  files: string | string[];

  /** Timeout in ms to wait for element (default: config.defaultTimeout) */
  timeout?: number;
}

// ─── Screenshot Options ───────────────────────────────────────────────────────

export interface ScreenshotOptions {
  /** File path to save the screenshot (default: auto-generated) */
  path?: string;

  /** Capture full page or just viewport (default: "viewport") */
  fullPage?: boolean;

  /** Image type (default: "png") */
  type?: "png" | "jpeg";

  /** JPEG quality (1-100, only for jpeg) */
  quality?: number;

  /** CSS selector of element to screenshot (instead of full page) */
  selector?: string;
}

// ─── Extract Options ──────────────────────────────────────────────────────────

export interface ExtractOptions {
  /** CSS selector to extract text from (if omitted, returns full body text) */
  selector?: string;

  /** If true, returns outerHTML instead of innerText */
  asHtml?: boolean;

  /** If true, extracts all matching elements instead of just the first */
  all?: boolean;

  /** Attribute to extract (e.g. "href", "src") instead of text */
  attribute?: string;

  /** Timeout in ms to wait for element (default: config.defaultTimeout) */
  timeout?: number;
}

// ─── Engine State & Results ───────────────────────────────────────────────────

export interface BrowserState {
  /** Whether the browser is currently launched */
  isRunning: boolean;

  /** Number of active pages/tabs */
  pageCount: number;

  /** Current URL of the active page */
  currentUrl: string | null;

  /** Page title of the active page */
  pageTitle: string | null;

  /** Timestamp when the session started */
  startedAt: Date | null;

  /** Session ID (auto-generated) */
  sessionId: string | null;
}

export interface ScreenshotResult {
  /** Path where the screenshot was saved */
  filePath: string;

  /** Buffer of the screenshot image */
  buffer: Buffer;

  /** Dimensions of the screenshot */
  dimensions: { width: number; height: number };
}

export interface ExtractResult {
  /** The extracted text or HTML */
  content: string;

  /** Number of elements matched (useful when `all: true`) */
  matchCount: number;

  /** The final URL after any redirects */
  url: string;

  /** Page title */
  title: string;
}

export interface NavigationResult {
  /** The final URL after navigation */
  finalUrl: string;

  /** Page title */
  title: string;

  /** HTTP status code */
  statusCode: number | null;

  /** Duration of the navigation in ms */
  durationMs: number;
}

// ─── Internal engine references ───────────────────────────────────────────────

export interface EngineResources {
  browser: Browser | null;
  context: BrowserContext | null;
  page: Page | null;
}

// ─── Event hooks ──────────────────────────────────────────────────────────────

export type EngineEvent =
  | "browser:launched"
  | "browser:closed"
  | "page:opened"
  | "page:navigated"
  | "page:error"
  | "action:click"
  | "action:type"
  | "action:scroll"
  | "action:screenshot"
  | "action:extract"
  | "action:upload"
  | "error";

export type EngineEventHandler = (event: EngineEvent, data?: unknown) => void;
