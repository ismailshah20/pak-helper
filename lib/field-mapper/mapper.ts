/**
 * PakHelper AI Field Mapping — Mapper Engine
 *
 * Maps any form field label/name to standard field names using
 * fuzzy semantic matching (word overlap, keyword coverage, Jaccard similarity).
 *
 * Key principle: No hardcoded 1:1 maps. All matching is algorithmic.
 *
 * @example
 * ```ts
 * const result = mapFields({
 *   fields: [
 *     { label: "Applicant Name", name: "applicant_name" },
 *     { label: "Mobile", name: "mobile_number" },
 *   ],
 * });
 * // result.matched[0].standardField === "full_name"
 * // result.matched[1].standardField === "phone"
 * ```
 */

import { findBestMatch } from "./similarity";
import type {
  InputField,
  FieldMatch,
  MappingResult,
  MappingOptions,
  StandardField,
} from "./types";
import { STANDARD_FIELD_LABELS } from "./types";

/**
 * Map input fields to standard field names using fuzzy semantic matching.
 *
 * Uses a multi-factor scoring algorithm:
 *   1. Jaccard word overlap (30%)
 *   2. Keyword coverage (40%)
 *   3. Direct substring match (20%)
 *   4. Length normalization (10%)
 *
 * No hardcoded 1:1 dictionaries — purely algorithmic.
 */
export function mapFields(options: MappingOptions): MappingResult {
  const startTime = performance.now();
  const {
    fields,
    threshold = 35,
  } = options;

  if (!fields || fields.length === 0) {
    return {
      fields: [],
      matched: [],
      unmatched: [],
      durationMs: Math.round(performance.now() - startTime),
    };
  }

  const results: FieldMatch[] = [];

  for (const input of fields) {
    const { label, name } = input;
    const { standardField, confidence } = findBestMatch(label, name);
    const matched = confidence >= threshold;

    results.push({
      input,
      standardField: matched ? (standardField as StandardField) : null,
      standardLabel: matched ? (STANDARD_FIELD_LABELS[standardField as StandardField] ?? standardField) : "Unknown",
      confidence,
      matched,
    });
  }

  const matched = results.filter((r) => r.matched);
  const unmatched = results.filter((r) => !r.matched);

  return {
    fields: results,
    matched,
    unmatched,
    durationMs: Math.round(performance.now() - startTime),
  };
}

/**
 * Convenience — map a single field label/name to a standard field.
 *
 * @example
 * ```ts
 * const { standardField, confidence } = mapField("Applicant Name", "name");
 * // standardField === "full_name", confidence === 82
 * ```
 */
export function mapField(
  label: string,
  name: string,
  threshold?: number,
): FieldMatch {
  const result = mapFields({
    fields: [{ label, name }],
    threshold,
  });
  return result.fields[0];
}
