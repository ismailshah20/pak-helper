/**
 * PakHelper Universal Form Detection — Type Definitions
 *
 * Detects all form field types from HTML:
 *   Input (text), Textarea, Select/Dropdown, Radio, Checkbox,
 *   Upload/File, Date, Email, Password, Phone/Tel
 *
 * No filling — detection only.
 */

/** All possible field types the detector can identify */
export type DetectedFieldType =
  | "text"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "file"
  | "date"
  | "email"
  | "password"
  | "tel"
  | "number"
  | "url"
  | "hidden"
  | "color"
  | "range"
  | "unknown";

/** A single detected form field */
export interface DetectedField {
  /** Field identifier (name attribute, then id, then auto-generated) */
  name: string;
  /** DOM element id */
  id: string;
  /** Field type */
  type: DetectedFieldType;
  /** Input type attribute (from the HTML) */
  inputType: string;
  /** Human-readable label (from associated <label>, aria-label, or placeholder) */
  label: string;
  /** Whether the field has a required attribute */
  required: boolean;
  /** Placeholder text */
  placeholder: string;
  /** Current/default value */
  value: string;
  /** For <select> fields: array of option values/texts */
  options: string[];
  /** For radio/checkbox: whether it's checked by default */
  checked: boolean;
  /** Whether the field is disabled */
  disabled: boolean;
  /** Whether the field is read-only */
  readonly: boolean;
  /** CSS selector to uniquely identify this field */
  selector: string;
  /** Autocomplete hint if present */
  autocomplete: string;
  /** Maximum length (for text inputs) */
  maxLength: number | null;
  /** Minimum value (for number/date/range) */
  min: string | null;
  /** Maximum value (for number/date/range) */
  max: string | null;
  /** Step value (for number/range) */
  step: string | null;
  /** Pattern regex (for pattern validation) */
  pattern: string | null;
  /** Accept attribute (for file inputs) */
  accept: string | null;
  /** Whether the field is inside a <form> element or standalone */
  inForm: boolean;
  /** Index of the form this field belongs to (-1 if standalone) */
  formIndex: number;
}

/** A detected HTML <form> element */
export interface DetectedForm {
  /** Form index on the page (0-based) */
  index: number;
  /** Form action URL */
  action: string;
  /** Form method (GET/POST) */
  method: string;
  /** Form id attribute */
  id: string;
  /** Form name attribute */
  name: string;
  /** Whether the form has a file upload field */
  hasFileUpload: boolean;
  /** Number of fields in this form */
  fieldCount: number;
  /** Number of required fields */
  requiredCount: number;
  /** All fields belonging to this form */
  fields: DetectedField[];
}

/** Top-level detection result */
export interface DetectionResult {
  /** The URL that was analyzed */
  url: string;
  /** Whether the page was successfully parsed */
  success: boolean;
  /** Error message if parsing failed */
  error?: string;
  /** Total number of fields detected across all forms */
  totalFields: number;
  /** Total number of forms detected */
  totalForms: number;
  /** All detected forms (each with their fields) */
  forms: DetectedForm[];
  /** Standalone fields (not inside any <form>) */
  standaloneFields: DetectedField[];
  /** Summary by field type */
  summary: Record<DetectedFieldType, number>;
}

/** Options for the detector */
export interface DetectionOptions {
  /** URL being analyzed (for reference) */
  url: string;
  /** HTML content to parse. If not provided, will fetch from URL. */
  html?: string;
  /** Whether to detect fields outside forms (default: true) */
  detectStandalone?: boolean;
  /** Whether to include hidden fields (default: false) */
  includeHidden?: boolean;
}
