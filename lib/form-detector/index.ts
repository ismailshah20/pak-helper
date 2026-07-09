/**
 * PakHelper Universal Form Detection — Barrel Export
 *
 * Usage:
 *   import { detectForms, detectFormsFromUrl } from "@/lib/form-detector";
 *   import type { DetectionResult, DetectedField, DetectedForm } from "@/lib/form-detector";
 *
 * Features:
 *   - Detects all field types: text, textarea, select, radio, checkbox,
 *     file, date, email, password, tel, number, url
 *   - Groups fields by <form> element
 *   - Detects standalone fields outside forms
 *   - Extracts labels, validation attributes, options, and more
 *   - Returns structured JSON
 *   - No filling — detection only
 */

export { detectForms, detectFormsFromUrl } from "./detector";

export type {
  DetectionResult,
  DetectionOptions,
  DetectedField,
  DetectedFieldType,
  DetectedForm,
} from "./types";
