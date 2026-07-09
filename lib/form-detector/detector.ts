/**
 * PakHelper Universal Form Detection — Detector
 *
 * Parses HTML content and detects all form fields:
 *   Input (text), Textarea, Select, Radio, Checkbox,
 *   File, Date, Email, Password, Phone, Number, URL
 *
 * For each field, extracts: name, id, type, label, required,
 * placeholder, value, options, checked, disabled, readonly,
 * autocomplete, validation attributes.
 *
 * Groups fields by <form> element and also detects standalone fields.
 * No filling — detection only.
 */

import * as cheerio from "cheerio";
import type { Element } from "domhandler";
import type {
  DetectedField,
  DetectedFieldType,
  DetectedForm,
  DetectionResult,
  DetectionOptions,
} from "./types";

// ─── HTML input type → our DetectedFieldType mapping ─────────────────────────

const INPUT_TYPE_MAP: Record<string, DetectedFieldType> = {
  text: "text",
  email: "email",
  password: "password",
  tel: "tel",
  number: "number",
  url: "url",
  date: "date",
  time: "date",
  "datetime-local": "date",
  month: "date",
  week: "date",
  file: "file",
  checkbox: "checkbox",
  radio: "radio",
  hidden: "hidden",
  color: "color",
  range: "range",
  submit: "hidden",
  button: "hidden",
  reset: "hidden",
  image: "hidden",
  search: "text",
};

// ─── Safe CSS selector escaping (Node.js-compatible) ────────────────────────

function escapeCssValue(value: string): string {
  // CSS.escape() is browser-only. Use a simple, safe fallback.
  return value.replace(/([!"#$%&'()*+,.\/:;<=>?@[\]^`{|}~\\])/g, "\\$1");
}

// ─── Generate a CSS selector for a field ─────────────────────────────────────

function generateSelector(
  tagName: string,
  name: string,
  id: string,
  formIndex: number,
  fieldIndex: number,
): string {
  if (id) return `#${escapeCssValue(id)}`;
  if (name) {
    const escaped = name.replace(/['"\\]/g, "\\$&");
    return `${tagName}[name="${escaped}"]`;
  }
  if (formIndex >= 0) {
    return `form:nth-child(${formIndex + 1}) ${tagName}:nth-child(${fieldIndex + 1})`;
  }
  return `${tagName}:nth-child(${fieldIndex + 1})`;
}

// ─── Resolve DetectedFieldType from input type attribute ────────────────────

function resolveFieldType(tagName: string, typeAttr: string): DetectedFieldType {
  if (tagName === "textarea") return "textarea";
  if (tagName === "select") return "select";
  if (tagName === "input") {
    return INPUT_TYPE_MAP[typeAttr.toLowerCase()] || "unknown";
  }
  return "unknown";
}

// ─── Extract label for a field ───────────────────────────────────────────────

function extractLabel($: cheerio.CheerioAPI, field: cheerio.Cheerio<Element>, id: string): string {
  const esc = (v: string) => escapeCssValue(v);

  // 1. aria-label
  const ariaLabel = field.attr("aria-label");
  if (ariaLabel) return ariaLabel.trim();

  // 2. <label for="id">
  if (id) {
    const labelFor = $(`label[for="${esc(id)}"]`).first().text().trim();
    if (labelFor) return labelFor;
  }

  // 3. aria-labelledby
  const labelledBy = field.attr("aria-labelledby");
  if (labelledBy) {
    const ref = $(`#${esc(labelledBy)}`).first().text().trim();
    if (ref) return ref;
  }

  // 4. Parent <label>
  const parentLabel = field.closest("label").text().trim();
  if (parentLabel) return parentLabel;

  // 5. Closest label-like element
  const prevLabel = field.prevAll("label, .label, .field-label").first().text().trim();
  if (prevLabel) return prevLabel;

  // 6. Title attribute
  const title = field.attr("title");
  if (title) return title.trim();

  // 7. Placeholder as fallback label
  const placeholder = field.attr("placeholder");
  if (placeholder) return placeholder.trim();

  return "";
}

// ─── Parse a single field element ────────────────────────────────────────────

function parseField(
  $: cheerio.CheerioAPI,
  el: Element,
  formIndex: number,
  fieldIndex: number,
): DetectedField {
  const $el = $(el);
  const tagName = el.tagName.toLowerCase();
  const typeAttr = $el.attr("type") || "text";
  const name = $el.attr("name") || $el.attr("id") || `field_${formIndex}_${fieldIndex}`;
  const id = $el.attr("id") || "";

  const fieldType = resolveFieldType(tagName, typeAttr);
  const label = extractLabel($, $el, id);
  const placeholder = $el.attr("placeholder") || "";
  const value = $el.attr("value") || "";
  const required = $el.attr("required") !== undefined || $el.attr("aria-required") === "true";
  const disabled = $el.attr("disabled") !== undefined;
  const readonly = $el.attr("readonly") !== undefined || $el.attr("aria-readonly") === "true";
  const checked = $el.attr("checked") !== undefined;
  const autocomplete = $el.attr("autocomplete") || "";
  const maxLengthStr = $el.attr("maxlength");
  const maxLength = maxLengthStr ? parseInt(maxLengthStr, 10) : null;
  const min = $el.attr("min") || null;
  const max = $el.attr("max") || null;
  const step = $el.attr("step") || null;
  const pattern = $el.attr("pattern") || null;
  const accept = $el.attr("accept") || null;

  let options: string[] = [];
  if (tagName === "select") {
    $el.find("option").each((_, opt) => {
      const val = $(opt).attr("value");
      const text = $(opt).text().trim();
      if (val !== undefined && val !== "") {
        options.push(text || val);
      } else if (text) {
        options.push(text);
      }
    });
  }

  const selector = generateSelector(tagName, name, id, formIndex, fieldIndex);
  const inForm = formIndex >= 0;

  return {
    name,
    id,
    type: fieldType,
    inputType: typeAttr,
    label,
    required,
    placeholder,
    value,
    options,
    checked,
    disabled,
    readonly,
    selector,
    autocomplete,
    maxLength,
    min,
    max,
    step,
    pattern,
    accept,
    inForm,
    formIndex,
  };
}

// ─── Initialize a summary with all field types set to 0 ─────────────────────

function emptySummary(): Record<DetectedFieldType, number> {
  const types: DetectedFieldType[] = [
    "text", "textarea", "select", "radio", "checkbox", "file",
    "date", "email", "password", "tel", "number", "url",
    "hidden", "color", "range", "unknown",
  ];
  const summary = {} as Record<DetectedFieldType, number>;
  for (const t of types) {
    summary[t] = 0;
  }
  return summary;
}

// ─── Main detection function ─────────────────────────────────────────────────

/**
 * Detect all form fields from HTML content.
 *
 * Parses the HTML, finds all <form> elements and standalone fields,
 * and returns a structured DetectionResult with full field details.
 *
 * @example
 * ```ts
 * const result = detectForms({
 *   url: "https://example.com/form",
 *   html: "<html>...</html>",
 * });
 * console.log(result.totalFields); // 12
 * console.log(result.forms[0].fields[0].label); // "Full Name"
 * ```
 */
export function detectForms(options: DetectionOptions): DetectionResult {
  const {
    url,
    html,
    detectStandalone = true,
    includeHidden = false,
  } = options;

  if (!html || html.trim().length < 50) {
    return {
      url,
      success: false,
      error: "No HTML content provided or content too short",
      totalFields: 0,
      totalForms: 0,
      forms: [],
      standaloneFields: [],
      summary: emptySummary(),
    };
  }

  const $ = cheerio.load(html);
  const forms: DetectedForm[] = [];
  const allFields: DetectedField[] = [];
  const summary = emptySummary();

  // ── Parse all <form> elements ─────────────────────────────────────────
  $("form").each((formIndex, formEl) => {
    const $form = $(formEl);
    const formFields: DetectedField[] = [];
    let fieldIndex = 0;

    $form.find("input, textarea, select").each((_, el) => {
      const $el = $(el);
      const typeAttr = $el.attr("type") || "text";

      if (!includeHidden && typeAttr.toLowerCase() === "hidden") return;

      const field = parseField($, el as Element, formIndex, fieldIndex);
      formFields.push(field);
      allFields.push(field);
      summary[field.type]++;
      fieldIndex++;
    });

    const hasFileUpload = formFields.some((f) => f.type === "file");
    const requiredCount = formFields.filter((f) => f.required).length;

    forms.push({
      index: formIndex,
      action: $form.attr("action") || "",
      method: ($form.attr("method") || "GET").toUpperCase(),
      id: $form.attr("id") || "",
      name: $form.attr("name") || "",
      hasFileUpload,
      fieldCount: formFields.length,
      requiredCount,
      fields: formFields,
    });
  });

  // ── Detect standalone fields (outside any <form>) ─────────────────────
  let standaloneFields: DetectedField[] = [];
  if (detectStandalone) {
    let standaloneIndex = 0;

    $("body input:not(form input), body textarea:not(form textarea), body select:not(form select)").each((_, el) => {
      const $el = $(el);
      const typeAttr = $el.attr("type") || "text";
      if (!includeHidden && typeAttr.toLowerCase() === "hidden") return;

      const field = parseField($, el as Element, -1, standaloneIndex);
      standaloneFields.push(field);
      allFields.push(field);
      summary[field.type]++;
      standaloneIndex++;
    });
  }

  return {
    url,
    success: true,
    totalFields: allFields.length,
    totalForms: forms.length,
    forms,
    standaloneFields,
    summary,
  };
}

/**
 * Fetch a URL and detect all form fields on the page.
 * Uses HTTP (axios) with cheerio parsing — no browser needed.
 */
export async function detectFormsFromUrl(
  url: string,
  options?: { includeHidden?: boolean; detectStandalone?: boolean },
): Promise<DetectionResult> {
  try {
    new URL(url);
  } catch {
    return {
      url,
      success: false,
      error: `Invalid URL: "${url}"`,
      totalFields: 0,
      totalForms: 0,
      forms: [],
      standaloneFields: [],
      summary: emptySummary(),
    };
  }

  const axios = (await import("axios")).default;

  try {
    const response = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: 10000,
      validateStatus: () => true,
      maxRedirects: 5,
    });

    // Check HTTP status
    if (response.status >= 400) {
      return {
        url,
        success: false,
        error: `Server returned HTTP ${response.status} ${response.statusText}`,
        totalFields: 0,
        totalForms: 0,
        forms: [],
        standaloneFields: [],
        summary: emptySummary(),
      };
    }

    const html = typeof response.data === "string" ? response.data : String(response.data);

    return detectForms({
      url,
      html,
      includeHidden: options?.includeHidden ?? false,
      detectStandalone: options?.detectStandalone ?? true,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      url,
      success: false,
      error: `Failed to fetch page: ${msg}`,
      totalFields: 0,
      totalForms: 0,
      forms: [],
      standaloneFields: [],
      summary: emptySummary(),
    };
  }
}
