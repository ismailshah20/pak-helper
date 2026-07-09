/**
 * PakHelper Website Analyzer — Barrel Export
 *
 * Usage:
 *   import { analyzeUrl, analyzeType, analyzeExtract } from "@/lib/analyzer";
 *   import type { AnalysisResult, PageType, ExtractedData } from "@/lib/analyzer";
 *
 * Features:
 *   - Given any URL, determine page type with confidence scores
 *   - Extract: Title, Organization, Deadline, Description,
 *     Eligibility, Salary, Fees, Required Documents
 *   - Returns structured JSON
 *   - No AI, pure heuristic analysis
 */

export { analyzeUrl, analyzeType, analyzeExtract } from "./analyzer";
export { classifyPage, getTypeLabel } from "./classifier";
export { extractData } from "./extractor";

export type {
  AnalysisResult,
  AnalyzeOptions,
  ClassificationResult,
  ExtractedData,
  PageType,
  TypeScore,
} from "./types";

export { PAGE_TYPE_LABELS } from "./types";
