/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PakHelper Human Approval & Review Engine (Phase 8)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Before submitting any form, the AI stops and asks for user approval.
 * This engine manages the full review lifecycle:
 *   - Create review sessions from form fill / agent run results
 *   - Track field edits, file replacements, AI answer regenerations
 *   - Calculate confidence scores and validation status
 *   - Store review history in database (Prisma) + localStorage
 *   - Generate final summaries with audit trail
 *   - NEVER submit automatically — user must explicitly approve
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import type { FilledField, MissingField, UploadedFile, FormFillResult, UserProfileData, FormFillerFiles } from "./form-filler";
import type { AgentRunResult, AgentTimelineEntry } from "./agent-engine";
import { logger } from "@/lib/logger";


// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/** Source of the review — from form filler or agent engine */
export type ReviewSource = "form_filler" | "agent_engine";

/** Status of a review session */
export type ReviewStatus = "pending" | "approved" | "rejected" | "draft" | "submitted";

/** A field displayed in the review with editing support */
export interface ReviewField {
  /** Original field name from the form */
  name: string;
  /** Human-readable label */
  label: string;
  /** Current value (may be edited by user) */
  value: string;
  /** Original value before any edits */
  originalValue: string;
  /** Field type (text, email, tel, select, textarea, file, etc.) */
  type: string;
  /** How the field was filled */
  method: "profile" | "ai" | "manual" | "user_edit";
  /** Whether the field is required */
  required: boolean;
  /** Validation status */
  validationStatus: "valid" | "warning" | "error" | "unchecked";
  /** Validation message */
  validationMessage?: string;
  /** Whether the user has edited this field */
  edited: boolean;
  /** Whether the user has skipped this field */
  skipped: boolean;
}

/** An uploaded file in the review */
export interface ReviewFile {
  /** Field name */
  fieldName: string;
  /** Original file path */
  filePath: string;
  /** Original file name */
  originalName: string;
  /** Upload success */
  success: boolean;
  /** Whether user replaced this file */
  replaced: boolean;
  /** New file path if replaced */
  newFilePath?: string;
  /** New file name if replaced */
  newFileName?: string;
}

/** An AI-generated answer displayed in the review */
export interface ReviewAIGeneratedAnswer {
  /** Field name */
  fieldName: string;
  /** Current content */
  content: string;
  /** Original content before any regeneration */
  originalContent: string;
  /** Confidence score (0–1) */
  confidence: number;
  /** Whether user regenerated this */
  regenerated: boolean;
  /** Number of times regenerated */
  regenerationCount: number;
  /** Whether user edited it manually */
  edited: boolean;
}

/** Confidence assessment for the review */
export interface ReviewConfidence {
  /** Overall score (0–100) */
  overall: number;
  /** Profile match score */
  profileMatchScore: number;
  /** AI generation score */
  aiGenerationScore: number;
  /** File upload score */
  fileUploadScore: number;
  /** Validation score */
  validationScore: number;
  /** Breakdown label */
  label: "Excellent" | "High" | "Medium" | "Low";
}

/** Validation status for the entire review */
export interface ReviewValidation {
  /** Overall status */
  status: "passed" | "warnings" | "errors";
  /** Total fields */
  totalFields: number;
  /** Fields that passed validation */
  passed: number;
  /** Fields with warnings */
  warnings: number;
  /** Fields with errors */
  errors: number;
  /** Individual field validation results */
  fieldResults: Array<{
    name: string;
    label: string;
    status: "valid" | "warning" | "error";
    message: string;
  }>;
}

/** A single audit log entry */
export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: "field_edit" | "file_replace" | "ai_regenerate" | "field_skip" | "field_unskip" | "approve" | "reject" | "save_draft" | "submit" | "go_back" | "view";
  fieldName?: string;
  fieldLabel?: string;
  details: string;
  previousValue?: string;
  newValue?: string;
}

/** Input to create a new review session */
export interface CreateReviewInput {
  /** Source of the review */
  source: ReviewSource;
  /** URL of the form */
  url: string;
  /** Page title */
  pageTitle?: string;
  /** Organization name (company, university, etc.) */
  organization?: string;
  /** Title of the opportunity (job title, admission, scholarship) */
  opportunityTitle?: string;
  /** Form fill result (from Phase 6) */
  formFillResult?: FormFillResult;
  /** Agent run result (from Phase 7) */
  agentRunResult?: AgentRunResult;
  /** User profile used */
  userProfile?: UserProfileData;
  /** File paths */
  files?: FormFillerFiles;
  /** Screenshot paths */
  screenshots: string[];
  /** User ID for DB persistence */
  userId?: string;
}

/** Complete review session */
export interface ReviewSession {
  /** Unique session ID */
  id: string;
  /** Source */
  source: ReviewSource;
  /** Status */
  status: ReviewStatus;
  /** URL */
  url: string;
  /** Page title */
  pageTitle: string;
  /** Organization name */
  organization: string;
  /** Opportunity title */
  opportunityTitle: string;
  /** All fields for review */
  fields: ReviewField[];
  /** Uploaded files */
  files: ReviewFile[];
  /** AI-generated answers */
  aiAnswers: ReviewAIGeneratedAnswer[];
  /** Confidence assessment */
  confidence: ReviewConfidence;
  /** Validation status */
  validation: ReviewValidation;
  /** Screenshot paths */
  screenshots: string[];
  /** User profile used */
  userProfile: UserProfileData;
  /** Available files for upload */
  availableFiles: FormFillerFiles;
  /** Audit log */
  auditLog: AuditLogEntry[];
  /** Form summary text */
  formSummary: string;
  /** Final summary generated on approve */
  finalSummary?: string;
  /** Created at */
  createdAt: string;
  /** Updated at */
  updatedAt: string;
  /** Approved at (if approved) */
  approvedAt?: string;
  /** Database record ID (if saved) */
  dbId?: string;
  /** User ID for DB */
  userId?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STORAGE KEYS
// ═══════════════════════════════════════════════════════════════════════════════

const REVIEWS_KEY = "pakhelper_reviews";
const MAX_REVIEWS = 50;

// ═══════════════════════════════════════════════════════════════════════════════
// STORAGE HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function safeReadReviews(): ReviewSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function safeWriteReviews(reviews: ReviewSession[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
  } catch (e) {
    logger.warn("[ReviewEngine] localStorage write failed:", e);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIDENCE & VALIDATION CALCULATIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Calculate the confidence score for a review session.
 */
function calculateConfidence(
  fields: ReviewField[],
  files: ReviewFile[],
  aiAnswers: ReviewAIGeneratedAnswer[],
): ReviewConfidence {
  const totalFields = fields.length;
  if (totalFields === 0) {
    return { overall: 0, profileMatchScore: 0, aiGenerationScore: 0, fileUploadScore: 0, validationScore: 0, label: "Low" };
  }

  // Profile match score: fields filled from profile
  const profileFilled = fields.filter((f) => f.method === "profile").length;
  const profileMatchScore = Math.round((profileFilled / totalFields) * 100);

  // AI generation score: fields filled by AI with confidence weighting
  const aiFilled = fields.filter((f) => f.method === "ai").length;
  const aiConfidenceAvg = aiAnswers.length > 0
    ? aiAnswers.reduce((s, a) => s + a.confidence, 0) / aiAnswers.length
    : 0;
  const aiGenerationScore = aiFilled > 0
    ? Math.round((aiFilled / totalFields) * 100 * aiConfidenceAvg)
    : 0;

  // File upload score
  const successfulUploads = files.filter((f) => f.success).length;
  const totalUploads = files.length || 1;
  const fileUploadScore = Math.round((successfulUploads / totalUploads) * 100);

  // Validation score
  const validated = fields.filter((f) => f.validationStatus !== "unchecked").length;
  const validFields = fields.filter((f) => f.validationStatus === "valid").length;
  const validationScore = validated > 0 ? Math.round((validFields / validated) * 100) : 0;

  // Overall
  const overall = Math.round(
    (profileMatchScore * 0.35) +
    (aiGenerationScore * 0.25) +
    (fileUploadScore * 0.2) +
    (validationScore * 0.2),
  );

  const label: ReviewConfidence["label"] = overall >= 85 ? "Excellent" : overall >= 65 ? "High" : overall >= 40 ? "Medium" : "Low";

  return { overall, profileMatchScore, aiGenerationScore, fileUploadScore, validationScore, label };
}

/**
 * Validate all fields in a review.
 */
function validateFields(fields: ReviewField[]): ReviewValidation {
  const fieldResults: ReviewValidation["fieldResults"] = [];
  let passed = 0;
  let warnings = 0;
  let errors = 0;

  for (const field of fields) {
    if (field.skipped) {
      fieldResults.push({ name: field.name, label: field.label, status: "warning", message: "Field was skipped by user" });
      warnings++;
      continue;
    }

    if (field.value.trim().length === 0) {
      if (field.required) {
        fieldResults.push({ name: field.name, label: field.label, status: "error", message: "Required field is empty" });
        errors++;
      } else {
        fieldResults.push({ name: field.name, label: field.label, status: "warning", message: "Optional field is empty" });
        warnings++;
      }
      continue;
    }

    // Type-specific validation
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) {
      fieldResults.push({ name: field.name, label: field.label, status: "error", message: "Invalid email format" });
      errors++;
      continue;
    }

    if (field.type === "tel" && field.value.replace(/[\s\-\(\)\+]/g, "").length < 7) {
      fieldResults.push({ name: field.name, label: field.label, status: "warning", message: "Phone number seems too short" });
      warnings++;
      continue;
    }

    if (field.type === "number" && isNaN(Number(field.value))) {
      fieldResults.push({ name: field.name, label: field.label, status: "error", message: "Invalid number" });
      errors++;
      continue;
    }

    fieldResults.push({ name: field.name, label: field.label, status: "valid", message: "Valid" });
    passed++;
  }

  const totalFields = fields.length;
  const status: ReviewValidation["status"] = errors > 0 ? "errors" : warnings > 0 ? "warnings" : "passed";

  return { status, totalFields, passed, warnings, errors, fieldResults };
}

// ═══════════════════════════════════════════════════════════════════════════════
// REVIEW SESSION CREATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Create a new review session from form fill / agent run results.
 */
export function createReviewSession(input: CreateReviewInput): ReviewSession {
  const id = `review-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const timestamp = new Date().toISOString();

  // Build fields from form fill result or agent run
  let reviewFields: ReviewField[] = [];
  let reviewFiles: ReviewFile[] = [];
  let reviewAiAnswers: ReviewAIGeneratedAnswer[] = [];

  if (input.source === "form_filler" && input.formFillResult) {
    const fr = input.formFillResult;

    // Map filled fields
    reviewFields = fr.filledFields.map((f) => ({
      name: f.name,
      label: f.label,
      value: f.value,
      originalValue: f.value,
      type: "text",
      method: f.method,
      required: false,
      validationStatus: "unchecked" as const,
      edited: false,
      skipped: false,
    }));

    // Add missing fields
    for (const mf of fr.missingFields) {
      if (!reviewFields.some((f) => f.name === mf.name)) {
        reviewFields.push({
          name: mf.name,
          label: mf.label,
          value: "",
          originalValue: "",
          type: mf.type,
          method: "manual",
          required: mf.required,
          validationStatus: "unchecked" as const,
          edited: false,
          skipped: false,
        });
      }
    }

    // Add allFields for complete listing
    for (const af of fr.allFields) {
      if (!reviewFields.some((f) => f.name === af.name)) {
        reviewFields.push({
          name: af.name,
          label: af.label,
          value: af.value || "",
          originalValue: af.value || "",
          type: af.type,
          method: "manual",
          required: false,
          validationStatus: "unchecked" as const,
          edited: false,
          skipped: false,
        });
      }
    }

    // Map uploaded files
    reviewFiles = fr.uploadedFiles.map((f) => ({
      fieldName: f.fieldName,
      filePath: f.filePath,
      originalName: f.originalName,
      success: f.success,
      replaced: false,
    }));

    // Find AI-generated fields
    reviewAiAnswers = fr.filledFields
      .filter((f) => f.method === "ai")
      .map((f) => ({
        fieldName: f.name,
        content: f.value,
        originalContent: f.value,
        confidence: 0.7,
        regenerated: false,
        regenerationCount: 0,
        edited: false,
      }));
  }

  if (input.source === "agent_engine" && input.agentRunResult) {
    const ar = input.agentRunResult;

    // Extract fields from timeline — find fill_form actions
    const fillActions = ar.timeline.filter((t) => t.action.type === "fill_form");
    if (fillActions.length > 0 && ar.formFillResult) {
      // Convert form fill result fields
      const ffResult = ar.formFillResult as Record<string, unknown>;
      const filled = (ffResult.filledFields as FilledField[]) || [];
      const missing = (ffResult.missingFields as MissingField[]) || [];
      const uploaded = (ffResult.uploadedFiles as UploadedFile[]) || [];

      reviewFields = filled.map((f: FilledField) => ({
        name: f.name,
        label: f.label,
        value: f.value,
        originalValue: f.value,
        type: "text",
        method: f.method,
        required: false,
        validationStatus: "unchecked" as const,
        edited: false,
        skipped: false,
      }));

      for (const mf of missing) {
        if (!reviewFields.some((f) => f.name === mf.name)) {
          reviewFields.push({
            name: mf.name,
            label: mf.label,
            value: "",
            originalValue: "",
            type: mf.type,
            method: "manual",
            required: mf.required,
            validationStatus: "unchecked" as const,
            edited: false,
            skipped: false,
          });
        }
      }

      reviewFiles = uploaded.map((f: UploadedFile) => ({
        fieldName: f.fieldName,
        filePath: f.filePath,
        originalName: f.originalName,
        success: f.success,
        replaced: false,
      }));

      reviewAiAnswers = filled
        .filter((f: FilledField) => f.method === "ai")
        .map((f: FilledField) => ({
          fieldName: f.name,
          content: f.value,
          originalContent: f.value,
          confidence: 0.7,
          regenerated: false,
          regenerationCount: 0,
          edited: false,
        }));
    }
  }

  // Run validation
  const validation = validateFields(reviewFields);

  // Calculate confidence
  const confidence = calculateConfidence(reviewFields, reviewFiles, reviewAiAnswers);

  // Build form summary
  const formSummary = buildFormSummary(input, reviewFields, reviewFiles, reviewAiAnswers);

  // Create audit log with initial entry
  const auditLog: AuditLogEntry[] = [
    {
      id: `audit-${Date.now()}-0`,
      timestamp,
      action: "view",
      details: `Review session created from ${input.source.replace("_", " ")}`,
    },
  ];

  const session: ReviewSession = {
    id,
    source: input.source,
    status: "pending",
    url: input.url,
    pageTitle: input.pageTitle || "",
    organization: input.organization || extractOrganization(input.url),
    opportunityTitle: input.opportunityTitle || input.pageTitle || "Form Review",
    fields: reviewFields,
    files: reviewFiles,
    aiAnswers: reviewAiAnswers,
    confidence,
    validation,
    screenshots: input.screenshots,
    userProfile: input.userProfile || {},
    availableFiles: input.files || {},
    auditLog,
    formSummary,
    createdAt: timestamp,
    updatedAt: timestamp,
    userId: input.userId,
  };

  // Save to localStorage
  saveReview(session);

  return session;
}

/**
 * Extract organization name from a URL.
 */
function extractOrganization(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    // Remove www. and common TLDs
    return hostname
      .replace(/^www\./, "")
      .replace(/\.(com|gov|pk|org|edu|net|io|app)(\.\w+)?$/, "")
      .replace(/\./g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return "";
  }
}

/**
 * Build a human-readable form summary.
 */
function buildFormSummary(
  input: CreateReviewInput,
  fields: ReviewField[],
  files: ReviewFile[],
  aiAnswers: ReviewAIGeneratedAnswer[],
): string {
  const parts: string[] = [];

  const totalFields = fields.length;
  const filledFields = fields.filter((f) => f.value.trim().length > 0).length;
  const missingFields = totalFields - filledFields;
  const aiCount = aiAnswers.length;
  const uploadedCount = files.filter((f) => f.success).length;

  parts.push(`${totalFields} total fields · ${filledFields} filled · ${missingFields} missing`);
  if (aiCount > 0) parts.push(`${aiCount} AI-generated answer(s)`);
  if (uploadedCount > 0) parts.push(`${uploadedCount} file(s) uploaded`);
  parts.push(`Source: ${input.source.replace("_", " ")}`);

  return parts.join(" | ");
}

// ═══════════════════════════════════════════════════════════════════════════════
// REVIEW SESSION OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Get all saved review sessions.
 */
export function getReviews(): ReviewSession[] {
  return safeReadReviews();
}

/**
 * Get a review session by ID.
 */
export function getReviewById(id: string): ReviewSession | undefined {
  return safeReadReviews().find((r) => r.id === id);
}

/**
 * Get pending review sessions.
 */
export function getPendingReviews(): ReviewSession[] {
  return safeReadReviews().filter((r) => r.status === "pending");
}

/**
 * Get draft review sessions.
 */
export function getDraftReviews(): ReviewSession[] {
  return safeReadReviews().filter((r) => r.status === "draft");
}

/**
 * Get approved (not yet submitted) review sessions.
 */
export function getApprovedReviews(): ReviewSession[] {
  return safeReadReviews().filter((r) => r.status === "approved");
}

/**
 * Save a review session to localStorage.
 */
export function saveReview(session: ReviewSession): void {
  const reviews = safeReadReviews();
  const idx = reviews.findIndex((r) => r.id === session.id);
  if (idx >= 0) {
    reviews[idx] = { ...session, updatedAt: new Date().toISOString() };
  } else {
    reviews.unshift(session);
  }
  // Trim
  if (reviews.length > MAX_REVIEWS) reviews.length = MAX_REVIEWS;
  safeWriteReviews(reviews);
}

/**
 * Edit a field value in the review.
 */
export function editField(
  session: ReviewSession,
  fieldName: string,
  newValue: string,
): ReviewSession {
  const field = session.fields.find((f) => f.name === fieldName);
  if (!field) return session;

  const previousValue = field.value;
  field.value = newValue;
  field.edited = true;
  field.method = "user_edit";

  // Re-validate
  const result = validateField(field);
  field.validationStatus = result.status;
  field.validationMessage = result.message;

  // Audit
  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: "field_edit",
    fieldName,
    fieldLabel: field.label,
    details: `User edited "${field.label}"`,
    previousValue,
    newValue,
  });

  // Recalculate confidence
  session.confidence = calculateConfidence(session.fields, session.files, session.aiAnswers);
  session.validation = validateFields(session.fields);

  saveReview(session);
  return session;
}

/**
 * Skip or unskip a field.
 */
export function skipField(
  session: ReviewSession,
  fieldName: string,
  skip: boolean,
): ReviewSession {
  const field = session.fields.find((f) => f.name === fieldName);
  if (!field) return session;

  field.skipped = skip;

  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: skip ? "field_skip" : "field_unskip",
    fieldName,
    fieldLabel: field.label,
    details: skip ? `User skipped "${field.label}"` : `User un-skipped "${field.label}"`,
  });

  session.validation = validateFields(session.fields);
  session.confidence = calculateConfidence(session.fields, session.files, session.aiAnswers);

  saveReview(session);
  return session;
}

/**
 * Replace an uploaded file.
 */
export function replaceFile(
  session: ReviewSession,
  fieldName: string,
  newFilePath: string,
  newFileName: string,
): ReviewSession {
  const file = session.files.find((f) => f.fieldName === fieldName);
  if (!file) return session;

  const previousPath = file.filePath;
  file.replaced = true;
  file.newFilePath = newFilePath;
  file.newFileName = newFileName;

  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: "file_replace",
    fieldName,
    fieldLabel: `File: ${file.originalName}`,
    details: `User replaced file "${file.originalName}" with "${newFileName}"`,
    previousValue: previousPath,
    newValue: newFilePath,
  });

  session.confidence = calculateConfidence(session.fields, session.files, session.aiAnswers);

  saveReview(session);
  return session;
}

/**
 * Regenerate an AI-generated answer.
 */
export async function regenerateAIAnswer(
  session: ReviewSession,
  fieldName: string,
): Promise<ReviewSession> {
  const answer = session.aiAnswers.find((a) => a.fieldName === fieldName);
  if (!answer) return session;

  try {
    const previousContent = answer.content;
    const field = session.fields.find((f) => f.name === fieldName);
    const label = field?.label || fieldName;

    const newContent = await regenerateContent(
      label,
      fieldName,
      session.userProfile,
      session.url,
    );

    if (newContent) {
      answer.content = newContent;
      answer.regenerated = true;
      answer.regenerationCount++;

      // Update the field value too
      if (field) {
        field.value = newContent;
        field.edited = true;
      }

      session.auditLog.push({
        id: `audit-${Date.now()}-${session.auditLog.length}`,
        timestamp: new Date().toISOString(),
        action: "ai_regenerate",
        fieldName,
        fieldLabel: label,
        details: `User regenerated AI answer for "${label}" (attempt ${answer.regenerationCount})`,
        previousValue: previousContent,
        newValue: newContent,
      });

      session.validation = validateFields(session.fields);
      session.confidence = calculateConfidence(session.fields, session.files, session.aiAnswers);

      saveReview(session);
    }
  } catch (err) {
    logger.error("[ReviewEngine] Regeneration failed:", err);
  }

  return session;
}

/**
 * Regenerate content via Gemini.
 */
async function regenerateContent(
  fieldLabel: string,
  fieldName: string,
  profile: UserProfileData,
  url: string,
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    // Build a simpler prompt for regeneration
    const profileSummary = [
      profile.name ? `Name: ${profile.name}` : null,
      profile.email ? `Email: ${profile.email}` : null,
      profile.phone ? `Phone: ${profile.phone}` : null,
      profile.city ? `City: ${profile.city}` : null,
      profile.profession ? `Profession: ${profile.profession}` : null,
      profile.education ? `Education: ${profile.education}` : null,
      profile.experience ? `Experience: ${profile.experience}` : null,
      profile.skills ? `Skills: ${profile.skills}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const prompt = `Re-write the following form field response in a professional, compelling way. Use the user's profile context for personalization. Return ONLY the rewritten text, no labels.

Field: ${fieldLabel}
URL: ${url}

User Profile:
${profileSummary || "No profile details available."}

Write in first-person ("I" / "My"). Keep it concise (2-4 sentences). Do NOT use placeholders.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 512, temperature: 0.8 },
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!res.ok) return null;

    const data = (await res.json()) as Record<string, unknown>;
    const candidates = data?.candidates as Array<Record<string, unknown>> | undefined;
    const text = candidates?.[0]?.content as Record<string, unknown> | undefined;
    const parts = text?.parts as Array<Record<string, unknown>> | undefined;
    return (parts?.[0]?.text as string) || null;
  } catch {
    return null;
  }
}

/**
 * Validate a single field.
 */
function validateField(field: ReviewField): { status: ReviewField["validationStatus"]; message: string } {
  if (field.skipped) return { status: "warning", message: "Skipped by user" };

  const value = field.value.trim();
  if (!value) {
    return { status: field.required ? "error" : "warning", message: field.required ? "Required field is empty" : "Optional field is empty" };
  }

  if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { status: "error", message: "Invalid email format" };
  }

  if (field.type === "tel" && value.replace(/[\s\-\(\)\+]/g, "").length < 7) {
    return { status: "warning", message: "Phone number seems too short" };
  }

  if (field.type === "number" && isNaN(Number(value))) {
    return { status: "error", message: "Invalid number" };
  }

  return { status: "valid", message: "Valid" };
}

// ═══════════════════════════════════════════════════════════════════════════════
// REVIEW ACTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Approve the review — marks as approved and generates final summary.
 */
export function approveReview(session: ReviewSession): ReviewSession {
  session.status = "approved";
  session.approvedAt = new Date().toISOString();
  session.finalSummary = generateFinalSummary(session);

  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: "approve",
    details: "User approved the review",
  });

  saveReview(session);
  return session;
}

/**
 * Save the review as draft.
 */
export function saveDraft(session: ReviewSession): ReviewSession {
  session.status = "draft";

  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: "save_draft",
    details: "User saved review as draft",
  });

  saveReview(session);
  return session;
}

/**
 * Cancel the review.
 */
export function cancelReview(session: ReviewSession): ReviewSession {
  session.status = "rejected";

  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: "reject",
    details: "User cancelled the review",
  });

  saveReview(session);
  return session;
}

/**
 * Go back to editing the review (re-open a draft/approved).
 */
export function goBack(session: ReviewSession): ReviewSession {
  session.status = "pending";

  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: "go_back",
    details: "User went back to edit the review",
  });

  saveReview(session);
  return session;
}

/**
 * Mark review as submitted (after actual form submission).
 */
export function markSubmitted(session: ReviewSession, dbId?: string): ReviewSession {
  session.status = "submitted";
  if (dbId) session.dbId = dbId;

  session.auditLog.push({
    id: `audit-${Date.now()}-${session.auditLog.length}`,
    timestamp: new Date().toISOString(),
    action: "submit",
    details: "Form was submitted after approval",
  });

  saveReview(session);
  return session;
}

// ═══════════════════════════════════════════════════════════════════════════════
// FINAL SUMMARY GENERATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generate a comprehensive final summary for the approved review.
 */
function generateFinalSummary(session: ReviewSession): string {
  const lines: string[] = [];
  const ts = new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" });

  lines.push(`╔══════════════════════════════════════════════════╗`);
  lines.push(`║         PAKHELPER — REVIEW SUMMARY             ║`);
  lines.push(`╚══════════════════════════════════════════════════╝`);
  lines.push(``);
  lines.push(`📋 Form:     ${session.opportunityTitle}`);
  lines.push(`🏢 Org:      ${session.organization}`);
  lines.push(`🌐 URL:      ${session.url}`);
  lines.push(`📄 Title:    ${session.pageTitle || "N/A"}`);
  lines.push(`🆔 Review:   ${session.id}`);
  lines.push(`📅 Date:     ${ts}`);
  lines.push(``);

  // Fields summary
  const totalFields = session.fields.length;
  const filled = session.fields.filter((f) => f.value.trim().length > 0).length;
  const skipped = session.fields.filter((f) => f.skipped).length;
  const profileFilled = session.fields.filter((f) => f.method === "profile").length;
  const aiFilled = session.fields.filter((f) => f.method === "ai").length;
  const userEdited = session.fields.filter((f) => f.edited).length;

  lines.push(`📝 FIELDS`);
  lines.push(`   Total:     ${totalFields}`);
  lines.push(`   Filled:    ${filled}/${totalFields}`);
  lines.push(`   Skipped:   ${skipped}`);
  lines.push(`   From Profile: ${profileFilled}`);
  lines.push(`   AI-Generated: ${aiFilled}`);
  lines.push(`   User-Edited:  ${userEdited}`);

  if (session.files.length > 0) {
    const uploaded = session.files.filter((f) => f.success).length;
    const replaced = session.files.filter((f) => f.replaced).length;
    lines.push(``);
    lines.push(`📎 FILES`);
    lines.push(`   Uploaded:  ${uploaded}`);
    if (replaced > 0) lines.push(`   Replaced:  ${replaced}`);
  }

  lines.push(``);
  lines.push(`📊 CONFIDENCE`);
  lines.push(`   Overall:   ${session.confidence.overall}% (${session.confidence.label})`);
  lines.push(`   Profile:   ${session.confidence.profileMatchScore}%`);
  lines.push(`   AI:        ${session.confidence.aiGenerationScore}%`);
  lines.push(`   Files:     ${session.confidence.fileUploadScore}%`);
  lines.push(`   Validated: ${session.confidence.validationScore}%`);

  if (session.validation.errors > 0 || session.validation.warnings > 0) {
    lines.push(``);
    lines.push(`⚠️ VALIDATION`);
    if (session.validation.errors > 0) lines.push(`   Errors:    ${session.validation.errors}`);
    if (session.validation.warnings > 0) lines.push(`   Warnings:  ${session.validation.warnings}`);
  }

  lines.push(``);
  lines.push(`🔄 ACTIONS (${session.auditLog.length} entries)`);
  const lastActions = session.auditLog.slice(-5);
  for (const a of lastActions) {
    const time = new Date(a.timestamp).toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi" });
    lines.push(`   [${time}] ${a.details}`);
  }

  lines.push(``);
  const screenCount = session.screenshots.length;
  if (screenCount > 0) lines.push(`📸 Screenshots: ${screenCount}`);
  lines.push(`✅ Status: ${session.status.toUpperCase()}`);

  return lines.join("\n");
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export {
  generateFinalSummary,
  extractOrganization,
  buildFormSummary,
  calculateConfidence,
  validateFields,
};
