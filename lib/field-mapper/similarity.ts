/**
 * PakHelper AI Field Mapping — Similarity Engine
 *
 * String similarity algorithms for fuzzy field matching.
 *
 * Uses:
 *   - Word tokenization (split on space, underscore, camelCase, hyphen)
 *   - Jaccard word overlap coefficient (tiebreaker)
 *   - Input-centric keyword coverage (primary signal)
 *   - Direct match bonus (confidence boost)
 *   - Combined weighted score
 *
 * No hardcoded 1:1 field maps — purely algorithmic.
 * The keyword sets are feature descriptions, not mapping tables.
 */

// ─── Standard field keyword signatures ───────────────────────────────────────
// Each standard field has a set of characteristic words.
// These are NOT a 1:1 map — they're used for similarity scoring against
// arbitrary input labels. The matching algorithm computes overlap scores
// between input words and these keyword sets.

export const STANDARD_KEYWORDS: Record<string, string[]> = {
  full_name: ["name", "full", "applicant", "candidate", "first", "last", "surname", "firstname", "lastname", "forename", "given"],
  cnic:      ["cnic", "nic", "id", "identity", "card", "national", "number", "form"],
  phone:     ["phone", "mobile", "tel", "telephone", "cell", "contact", "cellphone", "landline", "number"],
  email:     ["email", "mail"],
  address:   ["address", "location", "residence", "residential", "domicile", "postal", "home", "current", "permanent", "mailing", "living", "street", "city"],
  education: ["education", "qualification", "degree", "academic", "study", "school", "college", "university", "institute", "major", "graduated", "enrolled"],
  experience: ["experience", "work", "employment", "job", "professional", "career", "years", "background", "history", "previous"],
};

/**
 * Tokenize a string into lowercase word tokens.
 *
 * Handles: spaces, underscores, hyphens, camelCase, dots, commas.
 *
 * @example
 * tokenize("Applicant Name") // ["applicant", "name"]
 * tokenize("mobileNumber")   // ["mobile", "number"]
 * tokenize("email_address")  // ["email", "address"]
 */
export function tokenize(text: string): string[] {
  if (!text || typeof text !== "string") return [];

  // Split on camelCase boundaries
  const camelSplit = text.replace(/([a-z])([A-Z])/g, "$1 $2");

  // Split on common delimiters
  const words = camelSplit
    .toLowerCase()
    .split(/[\s_.\-/:;,()\[\]{}]+/)
    .map((w) => w.replace(/[^a-z0-9]/g, "").trim())
    .filter((w) => w.length > 0);

  // Filter out very short tokens (single chars) and common stop words
  const stopWords = new Set(["the", "a", "an", "is", "of", "to", "in", "for", "and", "or", "on", "at", "by", "with", "your", "our"]);
  return words.filter((w) => w.length >= 2 && !stopWords.has(w));
}

/**
 * Compute Jaccard similarity between two sets of words.
 *
 * J(A, B) = |A ∩ B| / |A ∪ B|
 * Ranges from 0 (no overlap) to 1 (identical sets).
 *
 * Used as a tiebreaker in match scoring.
 */
export function jaccardSimilarity(wordsA: string[], wordsB: string[]): number {
  if (wordsA.length === 0 && wordsB.length === 0) return 0;
  if (wordsA.length === 0 || wordsB.length === 0) return 0;

  const setA = new Set(wordsA);
  const setB = new Set(wordsB);

  let intersection = 0;
  for (const word of setA) {
    if (setB.has(word)) intersection++;
  }

  const union = new Set([...setA, ...setB]).size;
  if (union === 0) return 0;

  return intersection / union;
}

/**
 * Compute input-centric keyword coverage.
 *
 * Measures what fraction of the INPUT's words are found in the
 * standard field's keyword set. This rewards inputs that use
 * standard terminology regardless of how large the keyword set is.
 *
 * Range: 0 (no input words match) to 1 (all input words match).
 *
 * @example
 * inputCoverage(["mobile"], phone_keywords)
 *   // "mobile" is in phone keywords → 1/1 = 1.0
 *
 * inputCoverage(["applicant", "name"], full_name_keywords)
 *   // both "applicant" and "name" are in full_name keywords → 2/2 = 1.0
 */
export function inputCoverage(inputTokens: string[], standardTokens: string[]): number {
  if (inputTokens.length === 0) return 0;
  if (standardTokens.length === 0) return 0;

  const inputSet = new Set(inputTokens);
  const standardSet = new Set(standardTokens);

  let matched = 0;
  for (const word of inputSet) {
    if (standardSet.has(word)) {
      matched++;
    }
  }

  return matched / inputTokens.length;
}

/**
 * Compute weighted combined similarity score between an input field
 * and a standard field.
 *
 * Scoring factors:
 *   1. Input-centric keyword coverage (50 pts max) — how much of the input
 *      matches the standard field's vocabulary
 *   2. Direct match bonus (30 pts max) — proportional to what fraction of
 *      input tokens found a match in the keyword set
 *   3. Jaccard similarity (20 pts max) — set overlap, acts as a tiebreaker
 *      and helps distinguish between closely related fields
 *   4. Length penalty — short/unreliable inputs get penalized
 *
 * Returns a score from 0–100.
 */
export function computeMatchScore(
  inputLabel: string,
  inputName: string,
  standardField: string,
): number {
  const labelTokens = tokenize(inputLabel);
  const nameTokens = tokenize(inputName);
  const inputTokens = [...new Set([...labelTokens, ...nameTokens])];

  const standardTokens = STANDARD_KEYWORDS[standardField] ?? [];

  if (inputTokens.length === 0 || standardTokens.length === 0) return 0;

  // Count how many input tokens match standard keywords
  const standardSet = new Set(standardTokens);
  let matchedCount = 0;
  for (const token of inputTokens) {
    if (standardSet.has(token)) {
      matchedCount++;
    }
  }

  const matchFraction = matchedCount / inputTokens.length;

  // 1. Input-centric coverage (50 pts)
  // What fraction of the input is covered by standard keywords
  const coverageScore = matchFraction * 50;

  // 2. Direct match bonus (30 pts)
  // Proportional to the fraction of input tokens that matched
  const directBonus = matchFraction * 30;

  // 3. Jaccard similarity (20 pts) — acts as a tiebreaker
  const labelJaccard = jaccardSimilarity(labelTokens, standardTokens);
  const nameJaccard = jaccardSimilarity(nameTokens, standardTokens);
  const jaccardScore = Math.max(labelJaccard, nameJaccard) * 20;

  // 4. Length penalty
  // Penalize if BOTH label and name are very short (< 4 chars) — unreliable
  const labelLen = inputLabel.trim().length;
  const nameLen = inputName.trim().length;
  const bothShort = labelLen < 4 && nameLen < 4;
  const lengthPenalty = bothShort ? -20 : 0;

  // 5. Single-word input penalty
  // Single-word inputs get more false positives, reduce confidence
  const singleWordPenalty = inputTokens.length <= 1 && matchedCount >= 1 ? -10 : 0;

  const total = Math.max(0, Math.min(100, coverageScore + directBonus + jaccardScore + lengthPenalty + singleWordPenalty));

  return Math.round(total);
}

/**
 * Find the best matching standard field for a given input field.
 *
 * Returns the standard field with the highest similarity score,
 * along with the confidence value.
 */
export function findBestMatch(
  label: string,
  name: string,
): { standardField: string; confidence: number } {
  const standardFields = Object.keys(STANDARD_KEYWORDS);
  let bestField = "";
  let bestScore = 0;

  for (const field of standardFields) {
    const score = computeMatchScore(label, name, field);
    if (score > bestScore) {
      bestScore = score;
      bestField = field;
    }
  }

  return {
    standardField: bestField,
    confidence: bestScore,
  };
}
