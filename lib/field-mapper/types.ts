/**
 * PakHelper AI Field Mapping — Type Definitions
 *
 * Maps any form field label/name to standard field names
 * using fuzzy semantic matching (no hardcoded 1:1 maps).
 */

/** Standard field names that input fields get mapped to */
export type StandardField =
  | "full_name"
  | "phone"
  | "email"
  | "address"
  | "education"
  | "experience"
  | "cnic";

/** Human-readable labels for standard fields */
export const STANDARD_FIELD_LABELS: Record<StandardField, string> = {
  full_name: "Full Name",
  phone: "Phone",
  email: "Email",
  address: "Address",
  education: "Education",
  experience: "Experience",
  cnic: "CNIC",
};

/** A single field from a form to be mapped */
export interface InputField {
  /** Field label (from <label>, aria-label, or placeholder) */
  label: string;
  /** Field name attribute (from name or id) */
  name: string;
  /** Field type (optional — may help disambiguation) */
  type?: string;
}

/** The result of mapping a single input field */
export interface FieldMatch {
  /** The original input field */
  input: InputField;
  /** The matched standard field */
  standardField: StandardField | null;
  /** Human-readable label of the matched field */
  standardLabel: string;
  /** Confidence score 0–100 */
  confidence: number;
  /** Whether the match is reliable enough (confidence >= threshold) */
  matched: boolean;
}

/** Top-level mapping result */
export interface MappingResult {
  /** All input fields that were mapped */
  fields: FieldMatch[];
  /** Only successfully matched fields */
  matched: FieldMatch[];
  /** Input fields that could not be confidently mapped */
  unmatched: FieldMatch[];
  /** Timing info */
  durationMs: number;
}

/** Options for the mapper */
export interface MappingOptions {
  /** Input fields to map (each has label and/or name) */
  fields: InputField[];
  /** Minimum confidence threshold to consider a match (0–100, default: 35) */
  threshold?: number;
  /** Whether to include scores in output (default: true) */
  includeScores?: boolean;
}
