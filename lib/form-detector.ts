/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PakHelper Universal Form Detection — Playwright Edition
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Uses Playwright (via BrowserEngine) to inspect the live rendered DOM of any
 * webpage and detect every form element with full metadata.
 *
 * Supports:
 *   - input (text, email, password, tel, number, url, date, file, checkbox,
 *     radio, hidden, color, range, search)
 *   - textarea
 *   - select / multi-select
 *   - Submit buttons (button[type=submit], input[type=submit])
 *   - Multi-step forms (stepper, wizard, tabbed forms)
 *   - Disabled / read-only fields
 *   - CAPTCHA detection (reCAPTCHA, hCaptcha, Turnstile, etc.)
 *   - Dynamic fields added by JavaScript
 *
 * For each field, extracts:
 *   id, name, label, placeholder, required, type, accept, options,
 *   validation attributes (min, max, maxLength, minLength, step, pattern),
 *   CSS selector, XPath, aria-label, autocomplete, disabled, readonly,
 *   checked, value
 *
 * Includes:
 *   - Retry logic for page navigation
 *   - Request timeout handling
 *   - Structured server-side logging
 *   - Comprehensive error handling
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { BrowserEngine } from "@/lib/browser";
import type { NavigationResult } from "@/lib/browser";
import { logger } from "@/lib/logger";

// ─── Types ───────────────────────────────────────────────────────────────────

/** A single detected form field with full metadata */
export interface PlaywrightDetectedField {
  /** Field identifier (name attribute, then id, then auto-generated) */
  name: string;
  /** DOM element id */
  id: string;
  /** Field type (text, email, password, tel, number, url, date, file, checkbox, radio, select, textarea, hidden, etc.) */
  type: string;
  /** Input type attribute from HTML */
  inputType: string;
  /** Human-readable label (from associated <label>, aria-label, placeholder, or title) */
  label: string;
  /** Whether the field has a required attribute */
  required: boolean;
  /** Placeholder text */
  placeholder: string;
  /** Current / default value */
  value: string;
  /** For <select> fields: array of option texts */
  options: string[];
  /** For <select> fields: array of option values */
  optionValues: string[];
  /** For radio/checkbox: whether it's checked by default */
  checked: boolean;
  /** Whether the field is disabled */
  disabled: boolean;
  /** Whether the field is read-only */
  readonly: boolean;
  /** HTML tag name */
  tagName: string;
  /** CSS selector that uniquely identifies this field */
  selector: string;
  /** XPath that uniquely identifies this field */
  xpath: string;
  /** Autocomplete hint if present */
  autocomplete: string;
  /** aria-label attribute */
  ariaLabel: string;
  /** aria-labelledby attribute */
  ariaLabelledby: string;
  /** aria-describedby attribute */
  ariaDescribedby: string;
  /** Maximum length (for text inputs) */
  maxLength: number | null;
  /** Minimum length */
  minLength: number | null;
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
  /** Whether the field is inside a <form> element */
  inForm: boolean;
  /** Index of the form this field belongs to (-1 if standalone) */
  formIndex: number;
  /** The parent form's index on the page */
  stepIndex: number | null;
}

/** A detected HTML <form> element */
export interface PlaywrightDetectedForm {
  /** Form index on the page (0-based) */
  index: number;
  /** Form action URL */
  action: string;
  /** Form method (GET/POST/DIALOG/any) */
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
  /** Whether this form has submit buttons */
  hasSubmitButton: boolean;
  /** Submit button text / value */
  submitButtonText: string;
  /** Whether this form is likely multi-step */
  isMultiStep: boolean;
  /** Number of steps detected (if multi-step) */
  stepCount: number | null;
  /** Step indicators found (class names, data attributes) */
  stepIndicators: string[];
  /** Whether CAPTCHA was detected in this form */
  hasCaptcha: boolean;
  /** Type of CAPTCHA detected (if any) */
  captchaType: string | null;
  /** All fields belonging to this form */
  fields: PlaywrightDetectedField[];
}

/** Top-level form detection result */
export interface PlaywrightDetectionResult {
  /** The URL that was analyzed */
  url: string;
  /** The page title */
  title: string;
  /** Whether the page was successfully analyzed */
  success: boolean;
  /** Error message if analysis failed */
  error?: string;
  /** Error code for programmatic handling */
  code?: string;
  /** Total number of forms detected */
  totalForms: number;
  /** Total number of fields detected */
  totalFields: number;
  /** Total number of submit buttons detected */
  totalSubmitButtons: number;
  /** Number of CAPTCHAs detected */
  totalCaptchas: number;
  /** Whether any multi-step forms were detected */
  hasMultiStepForms: boolean;
  /** All detected forms */
  forms: PlaywrightDetectedForm[];
  /** Standalone fields (not inside any <form>) */
  standaloneFields: PlaywrightDetectedField[];
  /** Summary by field type */
  summary: Record<string, number>;
  /** Page load metrics */
  pageLoadMs: number;
  /** Detection duration */
  detectionDurationMs: number;
}

// ─── JavaScript injected into the page to inspect the DOM ────────────────────

const DOM_INSPECTOR_SCRIPT = `
/**
 * Generate a unique CSS selector for a given element.
 */
function generateSelector(el) {
  if (!el || el === document || el === document.body) return 'body';
  if (el.id) return '#' + CSS.escape(el.id);

  const path = [];
  let current = el;

  while (current && current !== document.body && current !== document) {
    let selector = current.tagName.toLowerCase();

    if (current.id) {
      path.unshift('#' + CSS.escape(current.id));
      break;
    }

    if (current.className && typeof current.className === 'string') {
      const classes = current.className.trim().split(/\\s+/).filter(Boolean);
      if (classes.length > 0) {
        selector += '.' + classes.map(c => CSS.escape(c)).join('.');
      }
    }

    // Add nth-child if needed for uniqueness
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        s => s.tagName === current.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += ':nth-child(' + index + ')';
      }
    }

    path.unshift(selector);
    current = current.parentElement;
  }

  return path.join(' > ');
}

/**
 * Generate an XPath for a given element.
 */
function generateXpath(el) {
  if (!el || el === document || el === document.body) return '/html/body';

  const parts = [];
  let current = el;

  while (current && current !== document.body && current !== document) {
    let segment = current.tagName.toLowerCase();

    if (current.id) {
      segment += '[@id="' + current.id.replace(/"/g, '&quot;') + '"]';
      parts.unshift(segment);
      break;
    }

    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        s => s.tagName === current.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        segment += '[' + index + ']';
      } else if (siblings.length === 1) {
        segment += '[1]';
      }
    }

    parts.unshift(segment);
    current = current.parentElement;
  }

  return '/html/' + parts.join('/');
}

/**
 * Get the label text for a field element.
 */
function getLabel(el) {
  // 1. aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();

  const id = el.id;

  // 2. aria-labelledby
  const labelledby = el.getAttribute('aria-labelledby');
  if (labelledby) {
    const ref = document.getElementById(labelledby);
    if (ref) {
      const text = ref.textContent.trim();
      if (text) return text;
    }
  }

  // 3. <label for="id">
  if (id) {
    const labelFor = document.querySelector('label[for="' + CSS.escape(id) + '"]');
    if (labelFor) {
      const text = labelFor.textContent.trim();
      if (text) return text;
    }
  }

  // 4. Wrapping <label>
  const parentLabel = el.closest('label');
  if (parentLabel) {
    const text = parentLabel.textContent.replace(el.textContent || '', '').trim();
    if (text) return text;
  }

  // 5. Previous sibling label-like element
  let prev = el.previousElementSibling;
  while (prev) {
    const tag = prev.tagName.toLowerCase();
    if (tag === 'label' || tag === 'span' || tag === 'div') {
      const text = prev.textContent.trim();
      if (text && text.length < 200) return text;
    }
    prev = prev.previousElementSibling;
  }

  // 6. Placeholder as fallback
  const placeholder = el.getAttribute('placeholder');
  if (placeholder && placeholder.trim()) return placeholder.trim();

  // 7. Title attribute
  const title = el.getAttribute('title');
  if (title && title.trim()) return title.trim();

  return '';
}

/**
 * Check for CAPTCHA presence in a given container.
 */
function detectCaptcha(container) {
  const html = container.innerHTML.toLowerCase();

  const patterns = [
    { type: 'reCAPTCHA', checks: ['recaptcha', 'g-recaptcha', 'data-sitekey'] },
    { type: 'hCaptcha', checks: ['hcaptcha', 'data-hcaptcha'] },
    { type: 'Cloudflare Turnstile', checks: ['turnstile', 'cf-turnstile'] },
    { type: 'Friendly Captcha', checks: ['friendlycaptcha', 'frc-captcha'] },
    { type: 'altcha', checks: ['altcha', 'data-altcha'] },
    { type: 'CAPTCHA (generic)', checks: ['captcha', 'captchaimg'] },
  ];

  for (const pattern of patterns) {
    for (const check of pattern.checks) {
      if (html.includes(check)) {
        return pattern.type;
      }
    }
  }

  return null;
}

/**
 * Detect multi-step form patterns in a container.
 */
function detectSteps(container) {
  const indicators = [];

  // Step indicators via class names
  const stepClasses = ['step', 'steps', 'stepper', 'wizard-step', 'form-step',
    'step-indicator', 'progress-step', 'step-active', 'step-current',
    'form-page', 'page-break', 'multistep', 'multi-step', 'tab-step',
    'wizard-page', 'form-section'];

  for (const cls of stepClasses) {
    if (container.querySelector('.' + cls)) {
      indicators.push('class:' + cls);
    }
  }

  // Data attributes for steps
  const stepAttrs = ['data-step', 'data-wizard', 'data-form-step',
    'data-page', 'data-tab', 'data-stage'];
  for (const attr of stepAttrs) {
    if (container.querySelector('[' + attr + ']')) {
      indicators.push('attr:' + attr);
    }
  }

  // aria attributes
  const ariaAttrs = ['aria-current="step"', 'aria-selected', 'aria-labelledby'];
  for (const attr of ariaAttrs) {
    if (container.querySelector('[' + attr + ']')) {
      indicators.push('aria:' + attr);
    }
  }

  // Role-based step indicators
  const stepRoles = ['tab', 'tabpanel', 'step', 'progressbar'];
  for (const role of stepRoles) {
    if (container.querySelector('[role="' + role + '"]')) {
      indicators.push('role:' + role);
    }
  }

  // Next/Previous buttons (strong indicator of multi-step)
  const nextPrev = container.querySelectorAll(
    'button, input[type="button"], a[role="button"]'
  );
  for (const btn of nextPrev) {
    const text = (btn.textContent || btn.value || '').toLowerCase().trim();
    if (text === 'next' || text === 'continue' || text === 'back' ||
        text === 'previous' || text === 'prev' || text === 'forward' ||
        text.startsWith('next ') || text.startsWith('previous ')) {
      indicators.push('nav-btn:' + text);
    }
  }

  return indicators;
}

/**
 * Inspect the entire DOM and detect all forms, fields, buttons, and CAPTCHAs.
 */
function inspectDOM() {
  const forms = [];
  const standaloneFields = [];
  const allSubmitButtons = [];
  const allCaptchas = [];
  let multiStepCount = 0;

  // ══════════════════════════════════════════════════════════════════
  // 1. Detect <form> elements
  // ══════════════════════════════════════════════════════════════════
  const formElements = document.querySelectorAll('form');

  formElements.forEach(function(form, formIndex) {
    const fields = [];
    const formHasCaptcha = detectCaptcha(form);
    const stepIndicators = detectSteps(form);

    if (formHasCaptcha) {
      allCaptchas.push({ formIndex: formIndex, type: formHasCaptcha });
    }

    // Detect all field elements within this form
    const fieldElements = form.querySelectorAll(
      'input, textarea, select, button, datalist, output'
    );

    let fieldIndex = 0;
    fieldElements.forEach(function(el) {
      const tagName = el.tagName.toLowerCase();
      const typeAttr = (el.getAttribute('type') || 'text').toLowerCase();

      // Skip button types that aren't data inputs
      if (tagName === 'button') {
        const btnType = el.getAttribute('type') || 'submit';
        if (btnType === 'submit' || btnType === 'button') {
          allSubmitButtons.push({
            formIndex: formIndex,
            text: el.textContent.trim() || el.getAttribute('value') || '',
            selector: generateSelector(el),
            type: btnType,
          });
        }
        return; // Don't add buttons as fields
      }

      // Skip datalist and output for now
      if (tagName === 'datalist' || tagName === 'output') return;

      // Capture submit inputs
      if (tagName === 'input' && (typeAttr === 'submit' || typeAttr === 'button' || typeAttr === 'image')) {
        allSubmitButtons.push({
          formIndex: formIndex,
          text: el.getAttribute('value') || '',
          selector: generateSelector(el),
          type: typeAttr,
        });
        return;
      }

      const name = el.getAttribute('name') || el.id || 'field_' + formIndex + '_' + fieldIndex;
      const id = el.id || '';
      const selector = generateSelector(el);
      const xpath = generateXpath(el);
      const label = getLabel(el);

      let options = [];
      let optionValues = [];
      if (tagName === 'select') {
        const opts = el.querySelectorAll('option');
        opts.forEach(function(opt) {
          const text = opt.textContent.trim();
          const val = opt.getAttribute('value');
          if (text) options.push(text);
          if (val !== null) optionValues.push(val); else optionValues.push(text);
        });
      }

      const field = {
        name: name,
        id: id,
        type: tagName === 'select' ? 'select' : tagName === 'textarea' ? 'textarea' : typeAttr,
        inputType: typeAttr,
        label: label,
        required: el.hasAttribute('required') || el.getAttribute('aria-required') === 'true',
        placeholder: el.getAttribute('placeholder') || '',
        value: el.value || '',
        options: options,
        optionValues: optionValues,
        checked: el.checked || false,
        disabled: el.disabled || false,
        readonly: el.hasAttribute('readonly') || el.getAttribute('aria-readonly') === 'true',
        tagName: tagName,
        selector: selector,
        xpath: xpath,
        autocomplete: el.getAttribute('autocomplete') || '',
        ariaLabel: el.getAttribute('aria-label') || '',
        ariaLabelledby: el.getAttribute('aria-labelledby') || '',
        ariaDescribedby: el.getAttribute('aria-describedby') || '',
        maxLength: el.getAttribute('maxlength') ? parseInt(el.getAttribute('maxlength'), 10) : null,
        minLength: el.getAttribute('minlength') ? parseInt(el.getAttribute('minlength'), 10) : null,
        min: el.getAttribute('min') || null,
        max: el.getAttribute('max') || null,
        step: el.getAttribute('step') || null,
        pattern: el.getAttribute('pattern') || null,
        accept: el.getAttribute('accept') || null,
        inForm: true,
        formIndex: formIndex,
        stepIndex: stepIndicators.length > 0 ? 0 : null,
      };

      fields.push(field);
      fieldIndex++;
    });

    const hasFileUpload = fields.some(function(f) { return f.type === 'file'; });
    const requiredCount = fields.filter(function(f) { return f.required; }).length;
    const hasSubmitButton = allSubmitButtons.some(function(b) { return b.formIndex === formIndex; });
    const submitBtnText = allSubmitButtons
      .filter(function(b) { return b.formIndex === formIndex; })
      .map(function(b) { return b.text; })
      .filter(Boolean)
      .join(', ');

    const isMultiStep = stepIndicators.length > 0;

    if (isMultiStep) multiStepCount++;

    forms.push({
      index: formIndex,
      action: form.getAttribute('action') || '',
      method: (form.getAttribute('method') || 'GET').toUpperCase(),
      id: form.id || '',
      name: form.getAttribute('name') || '',
      hasFileUpload: hasFileUpload,
      fieldCount: fields.length,
      requiredCount: requiredCount,
      hasSubmitButton: hasSubmitButton,
      submitButtonText: submitBtnText,
      isMultiStep: isMultiStep,
      stepCount: isMultiStep ? stepIndicators.length : null,
      stepIndicators: stepIndicators,
      hasCaptcha: formHasCaptcha !== null,
      captchaType: formHasCaptcha,
      fields: fields,
    });
  });

  // ══════════════════════════════════════════════════════════════════
  // 2. Detect standalone fields (outside any <form>)
  // ══════════════════════════════════════════════════════════════════
  // Query ALL input/textarea/select on the page, then exclude those inside <form>
  const allFormFields = document.querySelectorAll('form input, form textarea, form select, form button');
  const formFieldSet = new Set();
  allFormFields.forEach(function(el) { formFieldSet.add(el); });

  const allFields = document.querySelectorAll('input, textarea, select');

  let standaloneIndex = 0;
  allFields.forEach(function(el) {
    // Skip elements inside a <form>
    if (formFieldSet.has(el)) return;
    // Skip elements whose closest form parent is a <form> (nested forms, deeper fields)
    if (el.closest('form')) return;

    const tagName = el.tagName.toLowerCase();
    const typeAttr = (el.getAttribute('type') || 'text').toLowerCase();

    if (tagName === 'input' && (typeAttr === 'submit' || typeAttr === 'button' || typeAttr === 'image')) {
      allSubmitButtons.push({
        formIndex: -1,
        text: el.getAttribute('value') || '',
        selector: generateSelector(el),
        type: 'standalone',
      });
      return;
    }

    const name = el.getAttribute('name') || el.id || 'standalone_' + standaloneIndex;
    const id = el.id || '';
    const selector = generateSelector(el);
    const xpath = generateXpath(el);
    const label = getLabel(el);

    let options = [];
    let optionValues = [];
    if (tagName === 'select') {
      const opts = el.querySelectorAll('option');
      opts.forEach(function(opt) {
        const text = opt.textContent.trim();
        const val = opt.getAttribute('value');
        if (text) options.push(text);
        if (val !== null) optionValues.push(val); else optionValues.push(text);
      });
    }

    standaloneFields.push({
      name: name,
      id: id,
      type: tagName === 'select' ? 'select' : tagName === 'textarea' ? 'textarea' : typeAttr,
      inputType: typeAttr,
      label: label,
      required: el.hasAttribute('required') || el.getAttribute('aria-required') === 'true',
      placeholder: el.getAttribute('placeholder') || '',
      value: el.value || '',
      options: options,
      optionValues: optionValues,
      checked: el.checked || false,
      disabled: el.disabled || false,
      readonly: el.hasAttribute('readonly') || el.getAttribute('aria-readonly') === 'true',
      tagName: tagName,
      selector: selector,
      xpath: xpath,
      autocomplete: el.getAttribute('autocomplete') || '',
      ariaLabel: el.getAttribute('aria-label') || '',
      ariaLabelledby: el.getAttribute('aria-labelledby') || '',
      ariaDescribedby: el.getAttribute('aria-describedby') || '',
      maxLength: el.getAttribute('maxlength') ? parseInt(el.getAttribute('maxlength'), 10) : null,
      minLength: el.getAttribute('minlength') ? parseInt(el.getAttribute('minlength'), 10) : null,
      min: el.getAttribute('min') || null,
      max: el.getAttribute('max') || null,
      step: el.getAttribute('step') || null,
      pattern: el.getAttribute('pattern') || null,
      accept: el.getAttribute('accept') || null,
      inForm: false,
      formIndex: -1,
      stepIndex: null,
    });

    standaloneIndex++;
  });

  // ══════════════════════════════════════════════════════════════════
  // 3. Detect CAPTCHAs outside forms
  // ══════════════════════════════════════════════════════════════════
  const bodyCaptcha = detectCaptcha(document.body);
  if (bodyCaptcha && !forms.some(function(f) { return f.hasCaptcha; })) {
    allCaptchas.push({ formIndex: -1, type: bodyCaptcha });
  }

  // ══════════════════════════════════════════════════════════════════
  // 4. Detect standalone submit buttons (not in any form)
  // ══════════════════════════════════════════════════════════════════
  const formSubmitBtnCount = allSubmitButtons.filter(function(b) { return b.formIndex >= 0; }).length;

  // ══════════════════════════════════════════════════════════════════
  // 5. Build field type summary
  // ══════════════════════════════════════════════════════════════════
  const summary = {};
  forms.forEach(function(form) {
    form.fields.forEach(function(field) {
      summary[field.type] = (summary[field.type] || 0) + 1;
    });
  });
  standaloneFields.forEach(function(field) {
    summary[field.type] = (summary[field.type] || 0) + 1;
  });

  return {
    forms: forms,
    standaloneFields: standaloneFields,
    submitButtons: allSubmitButtons,
    captchas: allCaptchas,
    totalForms: forms.length,
    totalFields: forms.reduce(function(acc, f) { return acc + f.fields.length; }, 0) + standaloneFields.length,
    totalSubmitButtons: allSubmitButtons.length,
    totalCaptchas: allCaptchas.length,
    hasMultiStepForms: multiStepCount > 0,
    summary: summary,
  };
}

inspectDOM();
`;

// ─── Logger ──────────────────────────────────────────────────────────────────

const PREFIX = "[FormDetector]";

function log(level: "info" | "warn" | "error", message: string, meta?: Record<string, unknown>): void {
  const ts = new Date().toISOString();
  const base = `${ts} ${PREFIX} ${message}`;
  if (level === "error") {
    logger.error(base, meta ? JSON.stringify(meta, null, 0) : "");
  } else if (level === "warn") {
    logger.warn(base, meta ? JSON.stringify(meta, null, 0) : "");
  } else {
    logger.log(base, meta ? JSON.stringify(meta, null, 0) : "");
  }
}

// ─── Retry Helper ────────────────────────────────────────────────────────────

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  baseDelay = 1000,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt) + Math.random() * baseDelay;
        log("warn", `Retry ${attempt + 1}/${maxRetries} after ${Math.round(delay)}ms`, {
          error: err instanceof Error ? err.message : String(err),
        });
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

// ─── Main Detection Function ─────────────────────────────────────────────────

/**
 * Detect all forms, fields, submit buttons, and CAPTCHAs on a webpage using
 * Playwright to inspect the live rendered DOM.
 *
 * @param url - The URL to analyze
 * @param options - Optional configuration
 * @returns A structured PlaywrightDetectionResult
 */
export async function detectFormsWithPlaywright(
  url: string,
  options?: {
    /** Timeout for page navigation (default: 20s) */
    navigationTimeout?: number;
    /** Whether to run headless (default: true) */
    headless?: boolean;
    /** Whether to wait for network idle (default: true) */
    waitForNetworkIdle?: boolean;
    /** Custom viewport width (default: 1280) */
    viewportWidth?: number;
    /** Custom viewport height (default: 720) */
    viewportHeight?: number;
  },
): Promise<PlaywrightDetectionResult> {
  const startTime = performance.now();
  const {
    navigationTimeout = 20_000,
    headless = true,
    waitForNetworkIdle = true,
    viewportWidth = 1280,
    viewportHeight = 720,
  } = options ?? {};

  // ── Validate URL ──────────────────────────────────────────────────────────
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return {
        url,
        title: "",
        success: false,
        error: "Only HTTP and HTTPS URLs are supported",
        code: "INVALID_PROTOCOL",
        totalForms: 0,
        totalFields: 0,
        totalSubmitButtons: 0,
        totalCaptchas: 0,
        hasMultiStepForms: false,
        forms: [],
        standaloneFields: [],
        summary: {},
        pageLoadMs: 0,
        detectionDurationMs: 0,
      };
    }
  } catch {
    return {
      url,
      title: "",
      success: false,
      error: `Invalid URL: "${url}"`,
      code: "INVALID_URL",
      totalForms: 0,
      totalFields: 0,
      totalSubmitButtons: 0,
      totalCaptchas: 0,
      hasMultiStepForms: false,
      forms: [],
      standaloneFields: [],
      summary: {},
      pageLoadMs: 0,
      detectionDurationMs: 0,
    };
  }

  log("info", `Detecting forms on: ${url}`);

  // ── Create and launch browser engine ──────────────────────────────────────
  const engine = new BrowserEngine({
    headless,
    viewportWidth,
    viewportHeight,
    defaultTimeout: navigationTimeout,
    navigationTimeout,
  });

  let pageTitle = "";
  let navDuration = 0;

  try {
    // ── Launch browser ──────────────────────────────────────────────────────
    log("info", "Launching browser");
    await engine.launch();

    // ── Navigate to URL ─────────────────────────────────────────────────────
    log("info", "Navigating to page", { url });

    let navResult: NavigationResult;
    try {
      navResult = await withRetry(
        () =>
          engine.navigate({
            url: parsedUrl.href,
            waitUntil: waitForNetworkIdle ? "networkidle" : "load",
            timeout: navigationTimeout,
          }),
        2,
        navigationTimeout > 10000 ? 2000 : 1000,
      );
      navDuration = navResult.durationMs;
      pageTitle = navResult.title;
      log("info", `Page loaded in ${navDuration}ms`, { title: pageTitle });
    } catch (navErr) {
      log("error", "Navigation failed", {
        error: navErr instanceof Error ? navErr.message : String(navErr),
      });
      await engine.close().catch(() => {});
      return {
        url,
        title: "",
        success: false,
        error: `Navigation failed: ${navErr instanceof Error ? navErr.message : "Unknown error"}`,
        code: "NAVIGATION_FAILED",
        totalForms: 0,
        totalFields: 0,
        totalSubmitButtons: 0,
        totalCaptchas: 0,
        hasMultiStepForms: false,
        forms: [],
        standaloneFields: [],
        summary: {},
        pageLoadMs: navDuration,
        detectionDurationMs: Math.round(performance.now() - startTime),
      };
    }

    // ── Wait for page to fully render ───────────────────────────────────────
    await engine.wait(800);

    // ── Run DOM inspector ───────────────────────────────────────────────────
    log("info", "Inspecting DOM for forms and fields");

    let inspectionResult: Record<string, unknown>;
    try {
      inspectionResult = await engine.evaluate(DOM_INSPECTOR_SCRIPT) as Record<string, unknown>;
    } catch (inspectErr) {
      log("error", "DOM inspection failed", {
        error: inspectErr instanceof Error ? inspectErr.message : String(inspectErr),
      });
      await engine.close().catch(() => {});
      return {
        url,
        title: pageTitle,
        success: false,
        error: `DOM inspection failed: ${inspectErr instanceof Error ? inspectErr.message : "Unknown error"}`,
        code: "INSPECTION_FAILED",
        totalForms: 0,
        totalFields: 0,
        totalSubmitButtons: 0,
        totalCaptchas: 0,
        hasMultiStepForms: false,
        forms: [],
        standaloneFields: [],
        summary: {},
        pageLoadMs: navDuration,
        detectionDurationMs: Math.round(performance.now() - startTime),
      };
    }

    // ── Close browser ───────────────────────────────────────────────────────
    await engine.close().catch(() => {});

    const detectionDuration = Math.round(performance.now() - startTime);

    // ── Build result ────────────────────────────────────────────────────────
    const result: PlaywrightDetectionResult = {
      url,
      title: pageTitle,
      success: true,
      totalForms: (inspectionResult.totalForms ?? 0) as number,
      totalFields: (inspectionResult.totalFields ?? 0) as number,
      totalSubmitButtons: (inspectionResult.totalSubmitButtons ?? 0) as number,
      totalCaptchas: (inspectionResult.totalCaptchas ?? 0) as number,
      hasMultiStepForms: (inspectionResult.hasMultiStepForms ?? false) as boolean,
      forms: (inspectionResult.forms ?? []) as PlaywrightDetectedForm[],
      standaloneFields: (inspectionResult.standaloneFields ?? []) as PlaywrightDetectedField[],
      summary: (inspectionResult.summary ?? {}) as Record<string, number>,
      pageLoadMs: navDuration,
      detectionDurationMs: detectionDuration,
    };

    log("info", `Detection complete`, {
      forms: result.totalForms,
      fields: result.totalFields,
      captchas: result.totalCaptchas,
      multiStep: result.hasMultiStepForms,
      durationMs: detectionDuration,
    });

    return result;
  } catch (fatalErr) {
    // Fatal error — ensure cleanup
    await engine.close().catch(() => {});

    const detectionDuration = Math.round(performance.now() - startTime);
    log("error", "Fatal error during form detection", {
      error: fatalErr instanceof Error ? fatalErr.message : String(fatalErr),
    });

    return {
      url,
      title: pageTitle,
      success: false,
      error: `Detection failed: ${fatalErr instanceof Error ? fatalErr.message : "Unknown error"}`,
      code: "DETECTION_FAILED",
      totalForms: 0,
      totalFields: 0,
      totalSubmitButtons: 0,
      totalCaptchas: 0,
      hasMultiStepForms: false,
      forms: [],
      standaloneFields: [],
      summary: {},
      pageLoadMs: navDuration,
      detectionDurationMs: detectionDuration,
    };
  }
}
