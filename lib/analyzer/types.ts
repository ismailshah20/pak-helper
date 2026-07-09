/**
 * PakHelper Website Analyzer — Type Definitions
 *
 * Given any URL, the analyzer determines the page type with a confidence score
 * and extracts structured data fields.
 */

/** Supported page types for classification */
export type PageType =
  | "job"
  | "admission"
  | "scholarship"
  | "visa"
  | "government_form"
  | "tender"
  | "registration"
  | "unknown";

/** Human-readable labels for each page type */
export const PAGE_TYPE_LABELS: Record<PageType, string> = {
  job: "Job Listing",
  admission: "Admission / Application",
  scholarship: "Scholarship",
  visa: "Visa / Passport",
  government_form: "Government Form",
  tender: "Tender / Procurement",
  registration: "Registration",
  unknown: "Unknown",
};

/** Classification result for a single page type */
export interface TypeScore {
  /** The page type */
  type: PageType;
  /** Confidence score 0–100 */
  score: number;
  /** Keywords that contributed to this score */
  matchedKeywords: string[];
}

/** Full classification result */
export interface ClassificationResult {
  /** Predicted primary page type */
  primaryType: PageType;
  /** Confidence score for the primary type */
  confidence: number;
  /** All types with their scores (sorted descending) */
  allScores: TypeScore[];
  /** Human-readable label */
  label: string;
}

/** Extracted structured data from a page */
export interface ExtractedData {
  /** Page title */
  title: string;
  /** Organization / company / institution name */
  organization: string;
  /** Deadline date string (raw) */
  deadline: string | null;
  /** Page description / summary */
  description: string;
  /** Eligibility criteria text */
  eligibility: string;
  /** Salary / stipend information */
  salary: string | null;
  /** Fee amount or fee structure */
  fees: string | null;
  /** List of required documents */
  requiredDocuments: string[];
}

/** Full analysis result for a URL */
export interface AnalysisResult {
  /** The URL that was analyzed */
  url: string;
  /** Whether the page was successfully fetched */
  success: boolean;
  /** Error message if fetch/parse failed */
  error?: string;
  /** Classification of the page type */
  classification: ClassificationResult;
  /** Extracted structured data */
  data: ExtractedData;
  /** Raw HTML metadata */
  meta: {
    /** HTTP status code */
    statusCode: number | null;
    /** Content length in bytes */
    contentLength: number;
    /** Time to fetch in ms */
    fetchTimeMs: number;
    /** Page language detected */
    language: string;
  };
}

/** Options for the analyzer */
export interface AnalyzeOptions {
  /** URL to analyze */
  url: string;
  /** Timeout for fetching the page in ms (default: 10000) */
  timeout?: number;
  /** Whether to use the BrowserEngine instead of HTTP (default: false) */
  useBrowser?: boolean;
}
