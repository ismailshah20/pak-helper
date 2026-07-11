/**
 * PakHelper Browser Engine — Main Class
 *
 * A reusable Playwright-based browser automation engine with typed methods
 * for: launch, close, navigate, scroll, click, type, upload, screenshot,
 * extract HTML, and page management.
 *
 * Usage:
 *   const engine = new BrowserEngine();
 *   await engine.launch();
 *   const result = await engine.navigate({ url: "https://example.com" });
 *   const data = await engine.extract({ selector: "h1" });
 *   await engine.close();
 */

import { chromium } from "playwright";
import type {
  Browser,
  BrowserContext,
  Page,
  ElementHandle,
} from "playwright";
import path from "path";
import fs from "fs";

import { DEFAULT_BROWSER_CONFIG } from "./config";
import {
  BrowserLaunchError,
  BrowserNotRunningError,
  BrowserAlreadyRunningError,
  NavigationError,
  NavigationTimeoutError,
  ElementNotFoundError,
  ElementNotInteractiveError,
  ActionTimeoutError,
  FileNotFoundError,
  ScreenshotError,
  ExtractError,
  ResourceCleanupError,
  InvalidConfigurationError,
} from "./errors";
import type {
  BrowserEngineConfig,
  NavigateOptions,
  ScrollOptions,
  ClickOptions,
  TypeOptions,
  UploadOptions,
  ScreenshotOptions,
  ExtractOptions,
  BrowserState,
  ScreenshotResult,
  ExtractResult,
  NavigationResult,
  EngineResources,
  EngineEvent,
  EngineEventHandler,
} from "./types";
import { logger } from "@/lib/logger";

// ─── Constants ────────────────────────────────────────────────────────────────

const SCREENSHOTS_DIR = "screenshots";
const SESSION_ID_LENGTH = 12;

// ─── Helper: generate random session ID ───────────────────────────────────────

function generateSessionId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < SESSION_ID_LENGTH; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// ─── Helper: resolve file path for screenshots ────────────────────────────────

function resolveScreenshotPath(customPath?: string): string {
  if (customPath) return path.resolve(customPath);

  const dir = path.resolve(process.cwd(), SCREENSHOTS_DIR);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const timestamp = Date.now();
  const rand = Math.random().toString(36).slice(2, 6);
  return path.join(dir, `screenshot-${timestamp}-${rand}.png`);
}

// ─── Helper: file path validation ─────────────────────────────────────────────

function resolveFilePath(filePath: string): string {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new FileNotFoundError(filePath);
  }
  return resolved;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BROWSER ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

export class BrowserEngine {
  // ── Properties ────────────────────────────────────────────────────────────

  private config: BrowserEngineConfig;
  private resources: EngineResources = {
    browser: null,
    context: null,
    page: null,
  };
  private sessionId: string | null = null;
  private startedAt: Date | null = null;
  private eventHandlers: Map<EngineEvent, Set<EngineEventHandler>> = new Map();
  private navigationTimers: Map<string, number> = new Map();

  // ── Constructor ───────────────────────────────────────────────────────────

  constructor(config?: Partial<BrowserEngineConfig>) {
    this.config = { ...DEFAULT_BROWSER_CONFIG, ...config };
    this.validateConfig();
  }

  // ── Private: validate configuration ──────────────────────────────────────

  private validateConfig(): void {
    const { viewportWidth, viewportHeight, defaultTimeout, navigationTimeout } =
      this.config;

    if (viewportWidth < 320 || viewportWidth > 7680) {
      throw new InvalidConfigurationError(
        "viewportWidth",
        "Must be between 320 and 7680",
      );
    }
    if (viewportHeight < 240 || viewportHeight > 4320) {
      throw new InvalidConfigurationError(
        "viewportHeight",
        "Must be between 240 and 4320",
      );
    }
    if (defaultTimeout < 1000 || defaultTimeout > 300_000) {
      throw new InvalidConfigurationError(
        "defaultTimeout",
        "Must be between 1000 and 300000",
      );
    }
    if (navigationTimeout < 1000 || navigationTimeout > 300_000) {
      throw new InvalidConfigurationError(
        "navigationTimeout",
        "Must be between 1000 and 300000",
      );
    }
  }

  // ── Public: Event System ─────────────────────────────────────────────────

  on(event: EngineEvent, handler: EngineEventHandler): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
  }

  off(event: EngineEvent, handler: EngineEventHandler): void {
    this.eventHandlers.get(event)?.delete(handler);
  }

  private emit(event: EngineEvent, data?: unknown): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      Array.from(handlers).forEach((handler) => {
        try {
          handler(event, data);
        } catch {
          // Silently skip handler errors to avoid breaking the main flow
        }
      });
    }
  }

  // ── Public: Lifecycle ────────────────────────────────────────────────────

  /**
   * Launch a new browser instance.
   * If already running, throws BrowserAlreadyRunningError.
   */
  async launch(): Promise<void> {
    if (this.resources.browser) {
      throw new BrowserAlreadyRunningError();
    }

    try {
      const args = [...this.config.launchArgs];

      this.resources.browser = await chromium.launch({
        headless: this.config.headless,
        args,
        timeout: this.config.defaultTimeout,
      } as import("playwright").LaunchOptions);

      // Create a new browser context with viewport and locale
      this.resources.context = await this.resources.browser.newContext({
        viewport: {
          width: this.config.viewportWidth,
          height: this.config.viewportHeight,
        },
        locale: this.config.locale,
        timezoneId: this.config.timezoneId,
        userAgent: this.config.userAgent,
        geolocation: this.config.geolocation,
        ignoreHTTPSErrors: this.config.ignoreHttpsErrors,
      });

      // Open a default blank page
      this.resources.page = await this.resources.context.newPage();

      // Set default timeout
      this.resources.page.setDefaultTimeout(this.config.defaultTimeout);

      // Handle page crashes
      this.resources.page.on("crash", () => {
        this.emit("page:error", { type: "crash" });
      });

      // Setup session metadata
      this.sessionId = generateSessionId();
      this.startedAt = new Date();

      this.emit("browser:launched", { sessionId: this.sessionId });
    } catch (err) {
      // Clean up any partially created resources
      await this.cleanupResources();
      throw new BrowserLaunchError(
        err instanceof Error ? err.message : "Unknown launch error",
        err,
      );
    }
  }

  /**
   * Close the browser and clean up all resources.
   * Safe to call even if browser is not running (no-op).
   */
  async close(): Promise<void> {
    if (!this.resources.browser) {
      return;
    }

    const errors: unknown[] = [];

    try {
      // Close the page
      if (this.resources.page && !this.resources.page.isClosed()) {
        try {
          await this.resources.page.close();
        } catch (e) {
          errors.push(e);
        }
      }

      // Close the context
      if (this.resources.context) {
        try {
          await this.resources.context.close();
        } catch (e) {
          errors.push(e);
        }
      }

      // Close the browser
      if (this.resources.browser) {
        try {
          await this.resources.browser.close();
        } catch (e) {
          errors.push(e);
        }
      }
    } finally {
      // Always reset state, even if close fails
      this.resources = { browser: null, context: null, page: null };
      this.navigationTimers.clear();
      this.emit("browser:closed", { sessionId: this.sessionId });
    }

    if (errors.length > 0) {
      throw new ResourceCleanupError(errors);
    }
  }

  // ── Private: ensure browser is running ───────────────────────────────────

  private ensureRunning(): { page: Page; context: BrowserContext } {
    if (!this.resources.browser || !this.resources.context) {
      throw new BrowserNotRunningError();
    }
    if (!this.resources.page || this.resources.page.isClosed()) {
      throw new BrowserNotRunningError();
    }
    return {
      page: this.resources.page,
      context: this.resources.context,
    };
  }

  // ── Private: find element with retry ─────────────────────────────────────

  private async findElement(
    selector: string,
    timeout?: number,
  ): Promise<ElementHandle> {
    const { page } = this.ensureRunning();
    const waitTimeout = timeout ?? this.config.defaultTimeout;

    try {
      const element = await page.waitForSelector(selector, {
        state: "visible",
        timeout: waitTimeout,
      });

      if (!element) {
        throw new ElementNotFoundError(selector, waitTimeout);
      }

      return element;
    } catch (err) {
      if (err instanceof ElementNotFoundError) throw err;
      if (err instanceof BrowserNotRunningError) throw err;
      throw new ElementNotFoundError(selector, waitTimeout);
    }
  }

  // ── Private: cleanup on error ────────────────────────────────────────────

  private async cleanupResources(): Promise<void> {
    const errors: unknown[] = [];

    if (this.resources.page && !this.resources.page.isClosed()) {
      try {
        await this.resources.page.close();
      } catch (e) {
        errors.push(e);
      }
    }
    if (this.resources.context) {
      try {
        await this.resources.context.close();
      } catch (e) {
        errors.push(e);
      }
    }
    if (this.resources.browser) {
      try {
        await this.resources.browser.close();
      } catch (e) {
        errors.push(e);
      }
    }

    this.resources = { browser: null, context: null, page: null };

    if (errors.length > 0) {
      logger.warn("[BrowserEngine] Resource cleanup errors:", errors);
    }
  }

  // ── Public: Page Management ──────────────────────────────────────────────

  /**
   * Open a new tab/page and switch to it.
   * Returns the new page instance.
   */
  async openPage(): Promise<void> {
    if (!this.resources.browser || !this.resources.context) {
      throw new BrowserNotRunningError();
    }

    const newPage = await this.resources.context.newPage();
    newPage.setDefaultTimeout(this.config.defaultTimeout);

    // Handle crash on new page
    newPage.on("crash", () => {
      this.emit("page:error", { type: "crash" });
    });

    this.resources.page = newPage;
    this.emit("page:opened", { url: newPage.url() });
  }

  // ── Public: Navigate ─────────────────────────────────────────────────────

  /**
   * Navigate to a URL. Returns the final URL, title, and status code.
   */
  async navigate(options: NavigateOptions): Promise<NavigationResult> {
    const { page } = this.ensureRunning();
    const {
      url,
      waitUntil = "load",
      timeout = this.config.navigationTimeout,
      referer,
    } = options;

    if (!url || typeof url !== "string") {
      throw new NavigationError("URL is required", url ?? "");
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      throw new NavigationError(`Invalid URL: "${url}"`, url);
    }

    const startTime = performance.now();
    const timerKey = `nav_${url}_${Date.now()}`;
    this.navigationTimers.set(timerKey, startTime);

    try {
      const response = await page.goto(url, {
        waitUntil,
        timeout,
        referer,
      });

      const durationMs = Math.round(performance.now() - startTime);
      this.navigationTimers.delete(timerKey);

      const result: NavigationResult = {
        finalUrl: page.url(),
        title: await page.title(),
        statusCode: response?.status() ?? null,
        durationMs,
      };

      this.emit("page:navigated", result);
      return result;
    } catch (err) {
      this.navigationTimers.delete(timerKey);

      const message = err instanceof Error ? err.message : "Navigation failed";
      if (message.includes("timeout") || message.includes("Timeout")) {
        throw new NavigationTimeoutError(url, timeout);
      }

      // Try to extract the status code from the error
      let statusCode: number | undefined;
      if (err instanceof Error && "statusCode" in err) {
        statusCode = (err as Record<string, unknown>).statusCode as number;
      }

      throw new NavigationError(message, url, statusCode, err);
    }
  }

  // ── Public: Refresh ──────────────────────────────────────────────────────

  /**
   * Reload the current page.
   */
  async refresh(
    waitUntil: "load" | "domcontentloaded" | "networkidle" = "load",
  ): Promise<NavigationResult> {
    const { page } = this.ensureRunning();
    const startTime = performance.now();

    try {
      const response = await page.reload({ waitUntil });

      return {
        finalUrl: page.url(),
        title: await page.title(),
        statusCode: response?.status() ?? null,
        durationMs: Math.round(performance.now() - startTime),
      };
    } catch (err) {
      throw new NavigationError(
        err instanceof Error ? err.message : "Refresh failed",
        page.url(),
      );
    }
  }

  // ── Public: Go Back / Forward ────────────────────────────────────────────

  /**
   * Navigate back in history.
   */
  async goBack(
    waitUntil: "load" | "domcontentloaded" | "networkidle" = "load",
  ): Promise<NavigationResult> {
    const { page } = this.ensureRunning();
    const startTime = performance.now();

    try {
      const response = await page.goBack({ waitUntil });

      return {
        finalUrl: page.url(),
        title: await page.title(),
        statusCode: response?.status() ?? null,
        durationMs: Math.round(performance.now() - startTime),
      };
    } catch (err) {
      throw new NavigationError(
        err instanceof Error ? err.message : "Go back failed",
        page.url(),
      );
    }
  }

  /**
   * Navigate forward in history.
   */
  async goForward(
    waitUntil: "load" | "domcontentloaded" | "networkidle" = "load",
  ): Promise<NavigationResult> {
    const { page } = this.ensureRunning();
    const startTime = performance.now();

    try {
      const response = await page.goForward({ waitUntil });

      return {
        finalUrl: page.url(),
        title: await page.title(),
        statusCode: response?.status() ?? null,
        durationMs: Math.round(performance.now() - startTime),
      };
    } catch (err) {
      throw new NavigationError(
        err instanceof Error ? err.message : "Go forward failed",
        page.url(),
      );
    }
  }

  // ── Public: Scroll ───────────────────────────────────────────────────────

  /**
   * Scroll the page. Supports: pixel offset, scroll to element,
   * scroll to bottom, scroll to top.
   */
  async scroll(options: ScrollOptions = {}): Promise<void> {
    const { page } = this.ensureRunning();
    const {
      x = 0,
      y = 500,
      selector,
      behavior = "smooth",
      toBottom,
      toTop,
    } = options;

    try {
      // Scroll element into view
      if (selector) {
        const element = await this.findElement(selector);
        await element.scrollIntoViewIfNeeded();
        this.emit("action:scroll", { selector });
        return;
      }

      // Scroll to absolute positions
      if (toBottom) {
        await page.evaluate((scrollBehavior: string) => {
          window.scrollTo({
            top: document.body.scrollHeight,
            behavior: scrollBehavior as ScrollBehavior,
          });
        }, String(behavior));
      } else if (toTop) {
        await page.evaluate((scrollBehavior: string) => {
          window.scrollTo({
            top: 0,
            behavior: scrollBehavior as ScrollBehavior,
          });
        }, String(behavior));
      } else {
        await page.evaluate(
          ({ xPos, yPos, b }: { xPos: number; yPos: number; b: string }) => {
            window.scrollBy({
              left: xPos,
              top: yPos,
              behavior: b as ScrollBehavior,
            });
          },
          { xPos: x, yPos: y, b: String(behavior) } as const,
        );
      }

      // Small wait for scroll animation to complete
      if (behavior === "smooth") {
        await page.waitForTimeout(300);
      }

      this.emit("action:scroll", { x, y, selector, toBottom, toTop });
    } catch (err) {
      if (err instanceof ElementNotFoundError) throw err;
      if (err instanceof BrowserNotRunningError) throw err;
      throw new ActionTimeoutError(
        "scroll",
        this.config.defaultTimeout,
        selector,
      );
    }
  }

  // ── Public: Click ────────────────────────────────────────────────────────

  /**
   * Click an element identified by CSS selector.
   * Supports optional wait for navigation after click.
   */
  async click(options: ClickOptions): Promise<void> {
    const { page } = this.ensureRunning();
    const {
      selector,
      clickCount = 1,
      delay = 0,
      button = "left",
      force = false,
      timeout,
      waitForNavigation,
    } = options;

    if (!selector || typeof selector !== "string") {
      throw new ElementNotFoundError(selector ?? "");
    }

    // Wait for the element to be visible and stable
    const element = await this.findElement(selector, timeout);

    // Check if the element is interactive
    const isDisabled = await page.$eval(
      selector,
      (el) =>
        el.hasAttribute("disabled") ||
        el.classList.contains("disabled") ||
        el.getAttribute("aria-disabled") === "true",
    ).catch(() => false);

    if (isDisabled) {
      throw new ElementNotInteractiveError(selector, "Element is disabled");
    }

    try {
      if (waitForNavigation) {
        const waitState =
          typeof waitForNavigation === "string"
            ? waitForNavigation
            : "networkidle";
        await Promise.all([
          page.waitForLoadState(waitState, { timeout: this.config.navigationTimeout }),
          element.click({ clickCount, delay, button, force }),
        ]);
      } else {
        await element.click({ clickCount, delay, button, force });
      }

      this.emit("action:click", { selector, clickCount, button });
    } catch (err) {
      if (err instanceof ElementNotFoundError) throw err;
      if (err instanceof ElementNotInteractiveError) throw err;
      throw new ActionTimeoutError("click", this.config.defaultTimeout, selector);
    }
  }

  // ── Public: Type ─────────────────────────────────────────────────────────

  /**
   * Type text into an input field.
   * Optionally clears the field first (default: true).
   */
  async type(options: TypeOptions): Promise<void> {
    const { page } = this.ensureRunning();
    const {
      selector,
      text,
      delay = 12,
      clearFirst = true,
      timeout,
    } = options;

    if (!selector || typeof selector !== "string") {
      throw new ElementNotFoundError(selector ?? "");
    }

    if (text === undefined || text === null) {
      throw new ActionTimeoutError("type", this.config.defaultTimeout, selector);
    }

    const element = await this.findElement(selector, timeout);

    try {
      // Click the element first to focus it
      await element.click();

      // Clear existing text
      if (clearFirst) {
        await element.fill("");
      }

      // Type the text with human-like delay
      await element.type(text, { delay });

      this.emit("action:type", { selector, textLength: text.length });
    } catch (err) {
      if (err instanceof ElementNotFoundError) throw err;
      throw new ActionTimeoutError("type", this.config.defaultTimeout, selector);
    }
  }

  // ── Public: Upload File ──────────────────────────────────────────────────

  /**
   * Upload a file via a file input element.
   * Supports single or multiple files.
   */
  async upload(options: UploadOptions): Promise<void> {
    const { page } = this.ensureRunning();
    const { selector, files, timeout } = options;

    if (!selector || typeof selector !== "string") {
      throw new ElementNotFoundError(selector ?? "");
    }

    // Resolve file paths and validate
    const filePaths: string[] = [];
    const fileList = Array.isArray(files) ? files : [files];
    for (const file of fileList) {
      filePaths.push(resolveFilePath(file));
    }

    const element = await this.findElement(selector, timeout);

    // Verify it's a file input
    const inputType = await page.$eval(selector, (el) => {
      const input = el as HTMLInputElement;
      return input.type || "";
    }).catch(() => "");

    if (inputType && inputType !== "file") {
      throw new ElementNotInteractiveError(
        selector,
        `Expected file input but got type="${inputType}"`,
      );
    }

    try {
      // Use the input element handle to set files
      await page.locator(selector).setInputFiles(filePaths);

      this.emit("action:upload", { selector, fileCount: filePaths.length });
    } catch (err) {
      if (err instanceof FileNotFoundError) throw err;
      if (err instanceof ElementNotFoundError) throw err;
      throw new ActionTimeoutError("upload", this.config.defaultTimeout, selector);
    }
  }

  // ── Public: Screenshot ───────────────────────────────────────────────────

  /**
   * Take a screenshot of the current page or a specific element.
   * Returns the file path and the image buffer.
   */
  async screenshot(options: ScreenshotOptions = {}): Promise<ScreenshotResult> {
    const { page } = this.ensureRunning();
    const { path: customPath, fullPage = false, type = "png", quality, selector } =
      options;

    try {
      let buffer: Buffer;

      if (selector) {
        // Screenshot a specific element
        const element = await this.findElement(selector);
        buffer = await element.screenshot({ type, quality });
      } else {
        // Screenshot the whole page or viewport
        buffer = await page.screenshot({
          fullPage,
          type,
          quality,
        });
      }

      const filePath = resolveScreenshotPath(customPath);

      // Write the buffer to disk
      fs.writeFileSync(filePath, buffer);

      const dimensions = {
        width: this.config.viewportWidth,
        height: fullPage
          ? await page.evaluate(() => document.body.scrollHeight)
          : this.config.viewportHeight,
      };

      const result: ScreenshotResult = { filePath, buffer, dimensions };
      this.emit("action:screenshot", result);
      return result;
    } catch (err) {
      if (err instanceof ElementNotFoundError) throw err;
      throw new ScreenshotError(
        err instanceof Error ? err.message : "Screenshot failed",
        err,
      );
    }
  }

  // ── Public: Extract HTML / Text ──────────────────────────────────────────

  /**
   * Extract text or HTML from the page.
   * Can target a specific element or get the full page content.
   */
  async extract(options: ExtractOptions = {}): Promise<ExtractResult> {
    const { page } = this.ensureRunning();
    const {
      selector,
      asHtml = false,
      all = false,
      attribute,
      timeout,
    } = options;

    try {
      // Extract from a specific element
      if (selector) {
        if (attribute) {
          // Extract a specific attribute from the first matching element
          const element = await this.findElement(selector, timeout);
          const value = await element.getAttribute(attribute);
          const content = value ?? "";
          return {
            content,
            matchCount: content ? 1 : 0,
            url: page.url(),
            title: await page.title(),
          };
        }

        if (all) {
          // Extract from all matching elements
          const elements = await page.$$(selector);
          if (elements.length === 0) {
            return {
              content: "",
              matchCount: 0,
              url: page.url(),
              title: await page.title(),
            };
          }

          const contents: string[] = [];
          for (const el of elements) {
            const text = asHtml
              ? await el.evaluate((node) => (node as HTMLElement).outerHTML)
              : await el.evaluate((node) => (node as HTMLElement).innerText);
            contents.push(text);
          }

          return {
            content: contents.join("\n\n---\n\n"),
            matchCount: contents.length,
            url: page.url(),
            title: await page.title(),
          };
        }

        // First matching element
        const element = await this.findElement(selector, timeout);
        const content = asHtml
          ? await element.evaluate((node) => (node as HTMLElement).outerHTML)
          : await element.evaluate((node) => (node as HTMLElement).innerText);

        return {
          content: content ?? "",
          matchCount: content ? 1 : 0,
          url: page.url(),
          title: await page.title(),
        };
      }

      // No selector — return full page content
      const content = asHtml
        ? await page.evaluate(() => document.documentElement.outerHTML)
        : await page.evaluate(() => document.body.innerText);

      return {
        content: content?.trim() ?? "",
        matchCount: 1,
        url: page.url(),
        title: await page.title(),
      };
    } catch (err) {
      if (err instanceof ElementNotFoundError) throw err;
      throw new ExtractError(
        err instanceof Error ? err.message : "Extraction failed",
        err,
      );
    }
  }

  // ── Public: State ────────────────────────────────────────────────────────

  /**
   * Get the current state of the browser engine.
   */
  getState(): BrowserState {
    const page = this.resources.page;
    const isRunning =
      this.resources.browser !== null &&
      this.resources.context !== null &&
      page !== null &&
      !page.isClosed();

    return {
      isRunning,
      pageCount: isRunning && this.resources.context
        ? this.resources.context.pages().length
        : 0,
      currentUrl: isRunning ? page!.url() : null,
      pageTitle: null,
      startedAt: this.startedAt,
      sessionId: this.sessionId,
    };
  }

  /**
   * Get the session ID for this engine instance.
   */
  getSessionId(): string | null {
    return this.sessionId;
  }

  // ── Public: Wait ─────────────────────────────────────────────────────────

  /**
   * Wait for a specified amount of time (ms).
   * Useful between actions to mimic human behavior or wait for page updates.
   */
  async wait(ms: number): Promise<void> {
    const { page } = this.ensureRunning();
    await page.waitForTimeout(ms);
  }

  /**
   * Wait for a specific selector to appear on the page.
   */
  async waitForSelector(
    selector: string,
    options?: {
      state?: "attached" | "detached" | "visible" | "hidden";
      timeout?: number;
    },
  ): Promise<void> {
    const { page } = this.ensureRunning();
    const waitTimeout = options?.timeout ?? this.config.defaultTimeout;
    const state = options?.state ?? "visible";

    try {
      await page.waitForSelector(selector, { state, timeout: waitTimeout });
    } catch {
      throw new ElementNotFoundError(selector, waitTimeout);
    }
  }

  /**
   * Wait for the page to reach a specific load state.
   */
  async waitForLoadState(
    state: "load" | "domcontentloaded" | "networkidle" = "networkidle",
    timeout?: number,
  ): Promise<void> {
    const { page } = this.ensureRunning();
    await page.waitForLoadState(state, {
      timeout: timeout ?? this.config.navigationTimeout,
    });
  }

  /**
   * Wait for a function to return true (evaluated in the page context).
   */
  async waitForFunction(
    fn: () => boolean,
    timeout?: number,
  ): Promise<void> {
    const { page } = this.ensureRunning();
    await page.waitForFunction(fn, {
      timeout: timeout ?? this.config.defaultTimeout,
    });
  }

  // ── Public: Evaluate JavaScript ──────────────────────────────────────────

  /**
   * Execute JavaScript in the page context and return the result.
   */
  async evaluate<R = unknown>(fn: (() => R) | string): Promise<R> {
    const { page } = this.ensureRunning();
    if (typeof fn === "string") {
      return page.evaluate(fn) as Promise<R>;
    }
    return page.evaluate(fn as () => R);
  }

  /**
   * Execute JavaScript with arguments in the page context.
   *
   * Note: The inner type assertion is needed because Playwright's PageFunction
   * has a strict Unboxed<> constraint on the argument type that doesn't compose
   * well with generic A. Runtime behavior is identical.
   */
  async evaluateWithArgs<R = unknown, A = unknown>(
    fn: (args: A) => R,
    args: A,
  ): Promise<R> {
    const { page } = this.ensureRunning();
    return (page.evaluate as <T, U>(fn: (arg: U) => T | Promise<T>, arg: U) => Promise<T>)(fn, args);
  }

  // ── Public: Cookies ──────────────────────────────────────────────────────

  /**
   * Get all cookies for the current page.
   */
  async getCookies(): Promise<
    { name: string; value: string; domain: string; path: string }[]
  > {
    const { context } = this.ensureRunning();
    const cookies = await context.cookies();
    return cookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
    }));
  }

  /**
   * Set cookies for the current context.
   */
  async setCookies(
    cookies: { name: string; value: string; domain?: string; path?: string }[],
  ): Promise<void> {
    const { context } = this.ensureRunning();
    await context.addCookies(
      cookies.map((c) => ({
        name: c.name,
        value: c.value,
        domain: c.domain ?? ".pakhelper.ai",
        path: c.path ?? "/",
      })),
    );
  }

  /**
   * Clear all cookies.
   */
  async clearCookies(): Promise<void> {
    const { context } = this.ensureRunning();
    await context.clearCookies();
  }

  // ── Public: Get page content convenience ─────────────────────────────────

  /**
   * Get the full page title.
   */
  async getPageTitle(): Promise<string> {
    const { page } = this.ensureRunning();
    return page.title();
  }

  /**
   * Get the current page URL.
   */
  getCurrentUrl(): string {
    const { page } = this.ensureRunning();
    return page.url();
  }
}
