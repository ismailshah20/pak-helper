/**
 * PakHelper Browser Engine — Custom Error Classes
 *
 * Each error type maps to a specific failure mode so that
 * callers (including AI agents) can handle errors intelligently.
 */

// ─── Base Error ───────────────────────────────────────────────────────────────

export class BrowserEngineError extends Error {
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, code: string, details?: unknown) {
    super(message);
    this.name = "BrowserEngineError";
    this.code = code;
    this.details = details;

    // Maintain proper stack trace in V8
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, BrowserEngineError);
    }
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      details: this.details,
    };
  }
}

// ─── Launch / Lifecycle Errors ────────────────────────────────────────────────

export class BrowserLaunchError extends BrowserEngineError {
  constructor(message: string, details?: unknown) {
    super(message, "BROWSER_LAUNCH_FAILED", details);
    this.name = "BrowserLaunchError";
  }
}

export class BrowserNotRunningError extends BrowserEngineError {
  constructor() {
    super(
      "Browser is not running. Call launch() first.",
      "BROWSER_NOT_RUNNING",
    );
    this.name = "BrowserNotRunningError";
  }
}

export class BrowserAlreadyRunningError extends BrowserEngineError {
  constructor() {
    super("Browser is already running. Close it first.", "BROWSER_ALREADY_RUNNING");
    this.name = "BrowserAlreadyRunningError";
  }
}

export class EngineShutdownError extends BrowserEngineError {
  constructor(message = "Engine shut down unexpectedly", details?: unknown) {
    super(message, "ENGINE_SHUTDOWN", details);
    this.name = "EngineShutdownError";
  }
}

// ─── Page / Navigation Errors ─────────────────────────────────────────────────

export class PageError extends BrowserEngineError {
  constructor(message: string, details?: unknown) {
    super(message, "PAGE_ERROR", details);
    this.name = "PageError";
  }
}

export class NavigationError extends BrowserEngineError {
  public readonly url: string;
  public readonly statusCode?: number;

  constructor(message: string, url: string, statusCode?: number, details?: unknown) {
    super(message, "NAVIGATION_FAILED", { url, statusCode, ...(details as object) });
    this.name = "NavigationError";
    this.url = url;
    this.statusCode = statusCode;
  }
}

export class NavigationTimeoutError extends BrowserEngineError {
  public readonly url: string;

  constructor(url: string, timeoutMs: number) {
    super(
      `Navigation timed out after ${timeoutMs}ms: ${url}`,
      "NAVIGATION_TIMEOUT",
      { url, timeoutMs },
    );
    this.name = "NavigationTimeoutError";
    this.url = url;
  }
}

export class PageCrashedError extends BrowserEngineError {
  constructor(url: string) {
    super(`Page crashed: ${url}`, "PAGE_CRASHED", { url });
    this.name = "PageCrashedError";
  }
}

// ─── Action Errors ────────────────────────────────────────────────────────────

export class ElementNotFoundError extends BrowserEngineError {
  public readonly selector: string;

  constructor(selector: string, timeout?: number) {
    super(
      `Element not found within ${timeout ?? "default"}ms: "${selector}"`,
      "ELEMENT_NOT_FOUND",
      { selector, timeout },
    );
    this.name = "ElementNotFoundError";
    this.selector = selector;
  }
}

export class ElementNotInteractiveError extends BrowserEngineError {
  public readonly selector: string;

  constructor(selector: string, reason: string, details?: unknown) {
    super(
      `Element not interactive: "${selector}" (${reason})`,
      "ELEMENT_NOT_INTERACTIVE",
      { selector, reason, ...(details as object) },
    );
    this.name = "ElementNotInteractiveError";
    this.selector = selector;
  }
}

export class ActionTimeoutError extends BrowserEngineError {
  public readonly action: string;
  public readonly selector?: string;

  constructor(action: string, timeoutMs: number, selector?: string) {
    super(
      `Action "${action}" timed out after ${timeoutMs}ms${selector ? ` on "${selector}"` : ""}`,
      "ACTION_TIMEOUT",
      { action, timeoutMs, selector },
    );
    this.name = "ActionTimeoutError";
    this.action = action;
    this.selector = selector;
  }
}

export class MultipleElementsFoundError extends BrowserEngineError {
  public readonly selector: string;
  public readonly count: number;

  constructor(selector: string, count: number) {
    super(
      `Found ${count} elements for "${selector}" — use a more specific selector`,
      "MULTIPLE_ELEMENTS",
      { selector, count },
    );
    this.name = "MultipleElementsFoundError";
    this.selector = selector;
    this.count = count;
  }
}

export class FileNotFoundError extends BrowserEngineError {
  public readonly filePath: string;

  constructor(filePath: string) {
    super(`File not found for upload: "${filePath}"`, "FILE_NOT_FOUND", { filePath });
    this.name = "FileNotFoundError";
    this.filePath = filePath;
  }
}

// ─── Screenshot Errors ────────────────────────────────────────────────────────

export class ScreenshotError extends BrowserEngineError {
  constructor(message: string, details?: unknown) {
    super(message, "SCREENSHOT_FAILED", details);
    this.name = "ScreenshotError";
  }
}

// ─── Extract Errors ───────────────────────────────────────────────────────────

export class ExtractError extends BrowserEngineError {
  constructor(message: string, details?: unknown) {
    super(message, "EXTRACT_FAILED", details);
    this.name = "ExtractError";
  }
}

// ─── Resource Errors ──────────────────────────────────────────────────────────

export class ResourceCleanupError extends BrowserEngineError {
  constructor(errors: unknown[]) {
    super(
      `Failed to clean up ${errors.length} resource(s)`,
      "RESOURCE_CLEANUP_FAILED",
      { errors },
    );
    this.name = "ResourceCleanupError";
  }
}

// ─── Configuration Errors ─────────────────────────────────────────────────────

export class InvalidConfigurationError extends BrowserEngineError {
  constructor(field: string, message: string) {
    super(`Invalid config "${field}": ${message}`, "INVALID_CONFIG", { field });
    this.name = "InvalidConfigurationError";
  }
}
