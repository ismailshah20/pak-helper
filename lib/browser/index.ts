/**
 * PakHelper Browser Engine — Barrel Export
 *
 * Usage:
 *   import { BrowserEngine } from "@/lib/browser";
 *   import type { NavigationResult, ScreenshotResult } from "@/lib/browser";
 */

export { BrowserEngine } from "./engine";

export { DEFAULT_BROWSER_CONFIG, STEALTH_CONFIG, SELECTOR_PRIORITIES, COMMON_FIELD_PATTERNS } from "./config";

export {
  BrowserEngineError,
  BrowserLaunchError,
  BrowserNotRunningError,
  BrowserAlreadyRunningError,
  NavigationError,
  NavigationTimeoutError,
  ElementNotFoundError,
  ElementNotInteractiveError,
  ActionTimeoutError,
  MultipleElementsFoundError,
  FileNotFoundError,
  ScreenshotError,
  ExtractError,
  ResourceCleanupError,
  InvalidConfigurationError,
} from "./errors";

export type {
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
  EngineEvent,
  EngineEventHandler,
} from "./types";
