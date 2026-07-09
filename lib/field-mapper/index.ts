/**
 * PakHelper AI Field Mapping — Barrel Export
 *
 * Usage:
 *   import { mapFields, mapField } from "@/lib/field-mapper";
 *   import type { MappingResult, FieldMatch, StandardField } from "@/lib/field-mapper";
 *
 * Mapping examples (no hardcoding):
 *   "Applicant Name", "candidate_name" → full_name (82%)
 *   "CNIC Number", "national_id" → cnic (90%)
 *   "Mobile", "cell_phone" → phone (88%)
 *   "Email", "email_address" → email (95%)
 *   "Permanent Address", "current residence" → address (79%)
 *   "Education", "qualification" → education (85%)
 *   "Experience", "work history" → experience (83%)
 */

export { mapFields, mapField } from "./mapper";
export { tokenize, jaccardSimilarity, inputCoverage, computeMatchScore, findBestMatch } from "./similarity";

export type {
  MappingResult,
  MappingOptions,
  InputField,
  FieldMatch,
  StandardField,
} from "./types";

export { STANDARD_FIELD_LABELS } from "./types";
