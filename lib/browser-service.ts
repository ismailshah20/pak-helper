/**
 * PakHelper Browser Service
 *
 * High-level, production-ready wrapper around BrowserEngine with clean,
 * simple method signatures for browser automation.
 *
 * Usage:
 *   const service = new BrowserService();
 *   await service.launchBrowser();
 *   await service.openPage("https://example.com");
 *   const text = await service.extractPageText();
 *   await service.closeBrowser();
 *
 * Each method returns structured JSON (never throws raw errors) so the
 * API route can forward results directly to the client.
 */

import { BrowserEngine } from "@/lib/browser";
import type {
  NavigationResult,
  ScreenshotResult,
} from "@/lib/browser";
import path from "path";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface BrowserServiceResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export interface BrowserActionResponse {
  success: boolean;
  action: string;
  data: Record<string, unknown>;
  error?: string;
  durationMs: number;
}

export interface LinkInfo {
  href: string;
  text: string;
}

// ─── Service ─────────────────────────────────────────────────────────────────

export class BrowserService {
  private engine: BrowserEngine;

  constructor(headless = true) {
    this.engine = new BrowserEngine({ headless });
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  /**
   * Launch a headless Chromium browser instance.
   */
  async launchBrowser(): Promise<BrowserServiceResult<{ sessionId: string | null }>> {
    try {
      await this.engine.launch();
      return {
        success: true,
        data: { sessionId: this.engine.getSessionId() },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "BROWSER_LAUNCH_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  /**
   * Close the browser and release all resources.
   */
  async closeBrowser(): Promise<BrowserServiceResult<null>> {
    try {
      await this.engine.close();
      return { success: true, data: null };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "BROWSER_CLOSE_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  // ── Navigation ───────────────────────────────────────────────────────────

  /**
   * Open a page by navigating to the given URL.
   */
  async openPage(url: string): Promise<BrowserServiceResult<NavigationResult>> {
    try {
      const result = await this.engine.navigate({ url });
      return { success: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "NAVIGATION_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  /**
   * Search Google for the given query and return the result page info.
   */
  async searchGoogle(query: string): Promise<BrowserServiceResult<NavigationResult & { resultsCount: number }>> {
    try {
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      const navResult = await this.engine.navigate({ url: searchUrl });

      // Count the search result divs to give a rough idea of results
      let resultsCount = 0;
      try {
        const text = await this.engine.extract({
          selector: "#result-stats",
        });
        resultsCount = text.content ? 1 : 0;
      } catch {
        // stats element may not be present
      }

      return {
        success: true,
        data: {
          ...navResult,
          resultsCount,
        },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "GOOGLE_SEARCH_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  // ── Interactions ─────────────────────────────────────────────────────────

  /**
   * Click an element identified by CSS selector.
   */
  async click(selector: string): Promise<BrowserServiceResult<null>> {
    try {
      await this.engine.click({ selector });
      return { success: true, data: null };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "CLICK_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  /**
   * Type text into an input field.
   */
  async type(selector: string, value: string): Promise<BrowserServiceResult<null>> {
    try {
      await this.engine.type({ selector, text: value });
      return { success: true, data: null };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "TYPE_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  /**
   * Upload a file via a file input element.
   */
  async uploadFile(selector: string, filePath: string): Promise<BrowserServiceResult<null>> {
    try {
      await this.engine.upload({ selector, files: filePath });
      return { success: true, data: null };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "UPLOAD_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  // ── Extraction ───────────────────────────────────────────────────────────

  /**
   * Take a screenshot of the current page.
   * Returns the file path relative to the project root.
   */
  async takeScreenshot(fullPage = false): Promise<BrowserServiceResult<{ filePath: string; dimensions: { width: number; height: number } }>> {
    try {
      const result: ScreenshotResult = await this.engine.screenshot({ fullPage });

      // Return a project-relative path for the API to serve
      const relativePath = path.relative(process.cwd(), result.filePath);

      return {
        success: true,
        data: {
          filePath: relativePath.replace(/\\/g, "/"),
          dimensions: result.dimensions,
        },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "SCREENSHOT_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  /**
   * Extract all visible text from the current page.
   */
  async extractPageText(): Promise<BrowserServiceResult<{ text: string; url: string; title: string }>> {
    try {
      const result = await this.engine.extract();
      return {
        success: true,
        data: {
          text: result.content,
          url: result.url,
          title: result.title,
        },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "EXTRACT_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  /**
   * Extract all links (href + visible text) from the current page.
   */
  async extractLinks(): Promise<BrowserServiceResult<{ links: LinkInfo[]; count: number }>> {
    try {
      const result = await this.engine.evaluate(() => {
        const anchors = document.querySelectorAll("a[href]");
        return Array.from(anchors).map((a) => ({
          href: (a as HTMLAnchorElement).href,
          text: (a.textContent ?? "").trim().slice(0, 200),
        }));
      });

      const links = (result as LinkInfo[]).filter((l) => l.href && l.text);

      return {
        success: true,
        data: { links, count: links.length },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const code = err instanceof Error && "code" in err ? (err as any).code : "EXTRACT_LINKS_FAILED";
      return {
        success: false,
        error: message,
        code,
      };
    }
  }

  // ── Utility ──────────────────────────────────────────────────────────────

  /**
   * Check whether the browser is currently running.
   */
  isRunning(): boolean {
    return this.engine.getState().isRunning;
  }

  /**
   * Get the underlying BrowserEngine instance (for advanced use cases).
   */
  getEngine(): BrowserEngine {
    return this.engine;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// DISPATCHER — Maps action strings to service methods
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Supported actions and their required parameters.
 */
export const SUPPORTED_ACTIONS: Record<string, { params: string[]; description: string }> = {
  launch: { params: [], description: "Launch the browser" },
  close: { params: [], description: "Close the browser" },
  navigate: { params: ["url"], description: "Open a page by URL" },
  search: { params: ["query"], description: "Search Google" },
  click: { params: ["selector"], description: "Click an element" },
  type: { params: ["selector", "value"], description: "Type text into a field" },
  upload: { params: ["selector", "filePath"], description: "Upload a file" },
  screenshot: { params: [], description: "Take a screenshot" },
  extractText: { params: [], description: "Extract visible page text" },
  extractLinks: { params: [], description: "Extract all links from the page" },
};

export type BrowserAction = keyof typeof SUPPORTED_ACTIONS;

/**
 * Dispatch an action to the BrowserService and return a structured response.
 */
export async function dispatchAction(
  service: BrowserService,
  action: BrowserAction,
  params: Record<string, unknown>,
): Promise<BrowserActionResponse> {
  const startTime = performance.now();

  let result: BrowserServiceResult;

  switch (action) {
    case "launch":
      result = await service.launchBrowser();
      break;

    case "close":
      result = await service.closeBrowser();
      break;

    case "navigate":
      result = await service.openPage(params.url as string);
      break;

    case "search":
      result = await service.searchGoogle(params.query as string);
      break;

    case "click":
      result = await service.click(params.selector as string);
      break;

    case "type":
      result = await service.type(params.selector as string, params.value as string);
      break;

    case "upload":
      result = await service.uploadFile(params.selector as string, params.filePath as string);
      break;

    case "screenshot":
      result = await service.takeScreenshot(params.fullPage as boolean | undefined);
      break;

    case "extractText":
      result = await service.extractPageText();
      break;

    case "extractLinks":
      result = await service.extractLinks();
      break;

    default:
      return {
        success: false,
        action,
        data: {},
        error: `Unknown action "${action}". Supported: ${Object.keys(SUPPORTED_ACTIONS).join(", ")}`,
        durationMs: Math.round(performance.now() - startTime),
      };
  }

  const durationMs = Math.round(performance.now() - startTime);

  return {
    success: result.success,
    action,
    data: (result.data as Record<string, unknown>) ?? {},
    error: result.error,
    durationMs,
  };
}
