"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, ArrowLeft, Building, MapPin,
  DollarSign, CheckCircle2, Download,
  ExternalLink, Clock, GraduationCap, Tag, ChevronDown, ChevronUp,
  Briefcase, Globe, Bot,
} from "lucide-react";
import { getProfile, saveApplication } from "@/lib/auth";
import JobChatAssistant from "@/components/JobChatAssistant";
import {
  FormField,
  validateFields,
  getFormStatus,
  mergeProfileWithFormFields,
} from "@/lib/formFiller";
import type { ScrapedJob } from "@/lib/jobScraper";
import type { ScrapedFormField, ScrapeResult } from "@/lib/jobFormScraper";
import { sanitizeScrapedFields } from "@/lib/jobFormScraper";
import type { AutoFillResult } from "@/lib/jobAutoFill";
import GuideMode from "@/components/GuideMode";

// ─── Types ───────────────────────────────────────────────────────────────────
type FormStatus = "Ready" | "Partial" | "Empty";

// ─── Known default labels by key (fallback when scraped labels are garbled) ─
const DEFAULT_LABELS: Record<string, string> = {
  fullName: "Pura Naam",
  email: "Email Address",
  phone: "Phone Number",
  city: "Shehar",
  location: "Location",
  coverLetter: "Cover Letter / Apna Baare Mein",
  experience: "Experience (years)",
  expectedSalary: "Salary Ki Umeed (Rs.)",
  salary: "Salary",
  availability: "Kab Join Kar Sakte Hain",
  skills: "Skills (comma separated)",
  linkedin: "LinkedIn URL / Portfolio",
  resume: "Resume/CV Link",
  full_name: "Full Name",
  applicant_name: "Full Name",
  candidate_name: "Full Name",
  phone_number: "Phone Number",
  contact_number: "Phone Number",
  email_address: "Email Address",
  email_id: "Email Address",
  cover_letter: "Cover Letter",
  years_experience: "Experience (years)",
  work_experience: "Experience",
  salary_expectation: "Salary Expectation (Rs.)",
  expected_salary: "Salary Expectation (Rs.)",
  current_ctc: "Current CTC",
  portfolio_url: "Portfolio URL",
};

// ─── Map ScrapedFormField → FormField (add empty value) ─────────────────────
function toFormFields(scraped: ScrapedFormField[], location: string, salary: string): FormField[] {
  // First, sanitize scraped fields (removes CSS/garbled fields)
  const cleanScraped = sanitizeScrapedFields(scraped);

  // If all fields were filtered out, fall back to defaults
  if (cleanScraped.length === 0) {
    return createDefaultForm(location, salary);
  }

  const locationKeys = new Set(["city", "location", "city_id", "location_id"]);
  const salaryKeys = new Set(["expectedSalary", "salary", "salary_expectation", "expected_salary"]);

  return cleanScraped.map((f) => {
    let value = "";
    if (locationKeys.has(f.key)) value = location || "";
    if (salaryKeys.has(f.key)) value = salary || "";

    // Use DEFAULT_LABELS for known fields (clean Urdu/English names),
    // otherwise use the sanitized scraped label
    const label = DEFAULT_LABELS[f.key] || f.label;

    return { key: f.key, label, value, required: f.required };
  });
}

// ─── Default form fields (fallback when scraping fails) ─────────────────────
const DEFAULT_FORM_FIELDS: Omit<FormField, "value">[] = [
  { key: "fullName", label: "Pura Naam", required: true },
  { key: "email", label: "Email Address", required: true },
  { key: "phone", label: "Phone Number", required: true },
  { key: "city", label: "Shehar", required: true },
  { key: "coverLetter", label: "Cover Letter / Apna Baare Mein", required: true },
  { key: "experience", label: "Experience (years)", required: true },
  { key: "expectedSalary", label: "Salary Ki Umeed (Rs.)", required: false },
  { key: "availability", label: "Kab Join Kar Sakte Hain", required: true },
  { key: "skills", label: "Skills (comma separated)", required: false },
  { key: "linkedin", label: "LinkedIn URL / Portfolio", required: false },
];

function createDefaultForm(location: string, salary: string): FormField[] {
  return DEFAULT_FORM_FIELDS.map((f) => {
    let value = "";
    if (f.key === "city") value = location || "";
    if (f.key === "expectedSalary") value = salary || "";
    return { ...f, value };
  });
}

// ─── Form Field Editor ───────────────────────────────────────────────────────
function FormFieldEditor({
  fields,
  onChange,
  onSubmit,
  isSubmitting,
  submitted,
  referenceNumber,
  onDownloadJson,
  jobUrl,
  validationErrors,
  onAutoFill,
  isAutoFilling,
  autoFillResult,
  autoFillError,
  isScraping,
}: {
  fields: FormField[];
  onChange: (key: string, value: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  submitted: boolean;
  referenceNumber: string;
  onDownloadJson: () => void;
  jobUrl?: string;
  validationErrors: string[];
  onAutoFill?: () => void;
  isAutoFilling?: boolean;
  autoFillResult?: AutoFillResult | null;
  autoFillError?: string | null;
  isScraping?: boolean;
}) {
  const status: FormStatus = getFormStatus(fields);

  const STATUS_STYLES: Record<FormStatus, string> = {
    Ready: "bg-emerald-500/15 text-emerald-400 border-emerald-500/40",
    Partial: "bg-amber-500/15 text-amber-400 border-amber-500/40",
    Empty: "bg-slate-500/15 text-slate-400 border-slate-500/40",
  };

  if (submitted) {
    return (
      <div className="flex flex-col py-4 space-y-5">
        {/* Step 1: Form filled */}
        <div className="flex flex-col items-center text-center space-y-2">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center"
          >
            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
          </motion.div>
          <div>
            <h3 className="text-base font-extrabold text-white">✅ Form Ready — Submit kar diya gaya!</h3>
            <p className="text-xs text-slate-400 mt-1">Reference: <span className="font-mono text-teal-400 font-bold">{referenceNumber}</span></p>
          </div>
        </div>

        {/* Step 2: Auto-Fill on Original Site */}
        {onAutoFill && jobUrl && (
          <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-full bg-purple-500/15 border border-purple-500/30 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-purple-300">🤖 Original Site par Auto-Fill</h4>
                <p className="text-[11px] text-slate-400 mt-1">
                  AI aapki di hui information original job site par automatically fill kar dega. Aap bas confirm karein.
                </p>
              </div>
            </div>

            {!autoFillResult && !isAutoFilling && (
              <button
                onClick={onAutoFill}
                className="flex items-center justify-center gap-2 w-full rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold py-2.5 transition-all active:scale-95"
              >
                <Globe className="w-4 h-4" />
                Auto-Fill on Original Site
              </button>
            )}

            {isAutoFilling && (
              <div className="flex items-center justify-center gap-2 py-2.5">
                <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                <span className="text-sm text-purple-300">Original site par fill kar raha hai...</span>
              </div>
            )}

            {autoFillResult && (
              <>
                {autoFillResult.loginRequired ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                    <GuideMode
                      fields={fields.map((f) => ({ key: f.key, label: f.label, value: f.value }))}
                      siteUrl={autoFillResult.filledUrl || jobUrl || ""}
                      siteName={(() => {
                        try {
                          const host = new URL(jobUrl || "").hostname.replace("www.", "");
                          if (host.includes("linkedin")) return "LinkedIn";
                          if (host.includes("rozee")) return "Rozee.pk";
                          if (host.includes("indeed")) return "Indeed";
                          return host.split(".")[0]?.charAt(0).toUpperCase() + host.split(".")[0]?.slice(1) || "Job Site";
                        } catch { return "Job Site"; }
                      })()}
                      type="job"
                    />
                  </div>
                ) : autoFillResult.success ? (
                  <div className="rounded-lg bg-slate-900/50 border border-slate-700 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{autoFillResult.message}</span>
                    </div>
                    {autoFillResult.filledUrl && (
                      <a
                        href={autoFillResult.filledUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 w-full rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2 transition-colors active:scale-95"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Filled Form on Site
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg bg-slate-900/50 border border-slate-700 p-3 space-y-2">
                    <div className="flex items-start gap-2">
                      <span className="text-amber-400 text-xs shrink-0 mt-0.5">⚠️</span>
                      <div>
                        <p className="text-xs text-amber-300 font-medium">
                          {autoFillResult.captchaDetected ? "CAPTCHA detected" : "Auto-fill incomplete"}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">{autoFillResult.message}</p>
                      </div>
                    </div>
                    {autoFillResult.filledUrl && (
                      <a
                        href={autoFillResult.filledUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 w-full rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2 transition-colors active:scale-95"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Site
                      </a>
                    )}
                  </div>
                )}
              </>
            )}

            {autoFillError && (
              <p className="text-xs text-rose-400 text-center">{autoFillError}</p>
            )}
          </div>
        )}

        {/* Step 3: Apply on original site */}
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
              <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-300">Original Website par bhi apply karein</h4>
              <p className="text-[11px] text-slate-400 mt-1">
                Ye form PakHelper mein save ho gaya hai. Asal job site par apply karne ke liye neeche link par jaayen.
              </p>
            </div>
          </div>
          {jobUrl ? (
            <a
              href={jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold py-2.5 transition-all active:scale-95"
            >
              <ExternalLink className="w-4 h-4" />
              Apply on Job Site
            </a>
          ) : (
            <p className="text-xs text-slate-500 text-center py-2">
              Job link available nahi hai.
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="border-t border-slate-800 pt-3 space-y-3">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</h4>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onDownloadJson}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-bold py-3 transition-colors active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              Download JSON
            </button>
            <Link
              href="/applications"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold py-3 transition-colors active:scale-95"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              My Applications
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Info message */}
      <div className="rounded-lg bg-teal-500/10 border border-teal-500/20 px-3 py-2.5">
        <p className="text-xs text-teal-300">
          ✏️ Neeche diye gaye fields manually fill karein. Zaroori fields <span className="text-rose-400">*</span> se mark hain.
          {isScraping && (
            <span className="block text-[10px] text-slate-400 mt-1">
              <Loader2 className="w-3 h-3 inline animate-spin mr-1" />
              Original site se form fields scrape ho rahe hain...
            </span>
          )}
        </p>
      </div>

      {/* Status badge */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">Status</span>
        <span
          className={`text-xs font-bold px-3 py-1 rounded-full border ${STATUS_STYLES[status]}`}
        >
          {status}
        </span>
      </div>

      {/* Validation errors */}
      {validationErrors.length > 0 && (
        <div className="rounded-lg border border-rose-900/60 bg-rose-950/30 px-3 py-2.5 space-y-1">
          {validationErrors.map((err, i) => (
            <p key={i} className="text-xs text-rose-400">• {err}</p>
          ))}
        </div>
      )}

      {/* Fields table */}
      <div className="rounded-xl border border-slate-800 overflow-hidden">
        <div className="grid grid-cols-2 bg-slate-900/70 text-[11px] font-bold uppercase tracking-wide text-slate-400 px-3 py-2">
          <span>Field</span>
          <span>Value</span>
        </div>
        <div className="divide-y divide-slate-800 max-h-[50vh] overflow-y-auto">
          {fields.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500">
              Koi field available nahi hai. Scrape ho rahe hain...
            </div>
          ) : (
            fields.map((field) => (
              <div
                key={field.key}
                className="grid grid-cols-2 items-center px-3 py-2.5 gap-2"
              >
                <span className="text-xs text-slate-300 font-medium">
                  {field.label}
                  {field.required && (
                    <span className="text-rose-400 ml-0.5">*</span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  {field.key === "coverLetter" || field.key === "skills" ? (
                    <textarea
                      value={field.value}
                      onChange={(e) => onChange(field.key, e.target.value)}
                      placeholder="—"
                      rows={2}
                      className={`flex-1 text-xs bg-navy-900 border rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-600 outline-none transition-colors resize-none ${
                        field.fromProfile
                          ? "border-teal-600/50 focus:border-teal-500"
                          : "border-slate-700 focus:border-teal-500"
                      }`}
                    />
                  ) : (
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) => onChange(field.key, e.target.value)}
                      placeholder="—"
                      className={`flex-1 text-xs bg-navy-900 border rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-600 outline-none transition-colors ${
                        field.fromProfile
                          ? "border-teal-600/50 focus:border-teal-500"
                          : "border-slate-700 focus:border-teal-500"
                      }`}
                    />
                  )}
                  {field.fromProfile && (
                    <span
                      title="Profile se auto-fill hua"
                      className="shrink-0 text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/30 whitespace-nowrap"
                    >
                      Profile
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Submit button */}
      <button
        onClick={onSubmit}
        disabled={isSubmitting}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold py-3 transition-colors active:scale-95 disabled:opacity-50"
      >
        {isSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>Haan, Submit Karo 🚀</>
        )}
      </button>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN APPLY PAGE — Split layout: Chat (left) + Form (right)
// ═════════════════════════════════════════════════════════════════════════════
function ApplyPageContent() {
  const searchParams = useSearchParams();

  // Job details from query params
  const jobTitle = searchParams.get("title") || "Unknown Position";
  const jobCompany = searchParams.get("company") || "Unknown Company";
  const jobLocation = searchParams.get("location") || "";
  const jobSalary = searchParams.get("salary") || "";
  const jobUrl = searchParams.get("url") || "";

  // ── Form state ──────────────────────────────────────────────────────────
  const [fields, setFields] = useState<FormField[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // ── Helper: merge profile data into fields ────────────────────────────
  const mergeProfileIntoFields = useCallback((baseFields: FormField[]): FormField[] => {
    const profile = getProfile();
    if (!profile) return baseFields;
    return mergeProfileWithFormFields(baseFields, {
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      city: profile.city,
      profession: profile.profession,
    });
  }, []);

  // ── Scraped fields state ────────────────────────────────────────────────
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);

  // ── Auto-fill state ─────────────────────────────────────────────────────
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [autoFillResult, setAutoFillResult] = useState<AutoFillResult | null>(null);
  const [autoFillError, setAutoFillError] = useState<string | null>(null);

  // ── Scrape form fields from original job site ──────────────────────────
  const scrapeFormFields = useCallback(async () => {
    const applyMerge = (base: FormField[]) => setFields(mergeProfileIntoFields(base));

    if (!jobUrl) {
      // No URL — use default fields immediately with profile merge
      applyMerge(createDefaultForm(jobLocation, jobSalary));
      return;
    }

    setIsScraping(true);
    setScrapeError(null);

    try {
      const res = await fetch("/api/jobs/scrape-fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: jobUrl }),
      });

      if (!res.ok) throw new Error("Scraping failed");

      const data: ScrapeResult = await res.json();
      if (data.fields && data.fields.length > 0) {
        // sanitizeScrapedFields is called inside toFormFields
        applyMerge(toFormFields(data.fields, jobLocation, jobSalary));
      } else {
        applyMerge(createDefaultForm(jobLocation, jobSalary));
      }
    } catch {
      setScrapeError("Scraping failed — using default fields");
      applyMerge(createDefaultForm(jobLocation, jobSalary));
    } finally {
      setIsScraping(false);
    }
  }, [jobUrl, jobLocation, jobSalary, mergeProfileIntoFields]);

  // Reset everything when navigating between jobs
  useEffect(() => {
    setSubmitted(false);
    setReferenceNumber("");
    setValidationErrors([]);
    setAutoFillResult(null);
    setAutoFillError(null);
    // Show default fields immediately while scraping loads
    setFields(createDefaultForm(jobLocation, jobSalary));
    scrapeFormFields();
  }, [scrapeFormFields, jobLocation, jobSalary]);

  // ── Read full job data from sessionStorage ────────────────────────────────
  const [storedJob, setStoredJob] = useState<ScrapedJob | null>(null);
  const [showRequirements, setShowRequirements] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem("pakhelper_selected_job");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.title === jobTitle && parsed.company === jobCompany) {
            setStoredJob(parsed);
          }
        }
      } catch { }
    }
  }, [jobTitle, jobCompany]);

  // ── Form handlers ───────────────────────────────────────────────────────
  const handleFieldChange = (key: string, value: string) => {
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, value } : f)));
    setValidationErrors([]);
  };

  // ── Auto-fill form fields from chat ────────────────────────────────────
  const handleFieldDetected = useCallback((key: string, value: string) => {
    setFields((prev) => {
      const updated = prev.map((f) => {
        if (f.key === key && (!f.value.trim() || f.value.trim().length < value.trim().length)) {
          return { ...f, value };
        }
        return f;
      });
      const changed = updated.some((f, i) => f.value !== prev[i].value);
      if (changed) {
        setValidationErrors([]);
      }
      return updated;
    });
  }, []);

  // ── Generate reference number ──────────────────────────────────────────
  const generateRefNumber = useCallback((): string => {
    const prefix = "JOB";
    const ts = Date.now().toString().slice(-8);
    const rand = Math.floor(Math.random() * 900 + 100);
    return `${prefix}-${ts}-${rand}`;
  }, []);

  const handleSubmit = async () => {
    const errors = validateFields(fields);
    if (errors.length > 0) {
      setValidationErrors(errors.map((e) => e.message));
      return;
    }

    setValidationErrors([]);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/fill-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formType: "Job Application",
          fields,
        }),
      });

      const data = await res.json();
      if (data.success) {
        const refNum = data.referenceNumber || generateRefNumber();
        setReferenceNumber(refNum);
        setSubmitted(true);

        const fieldsObj = fields.reduce<Record<string, string>>((acc, f) => {
          acc[f.key] = f.value;
          return acc;
        }, {});
        saveApplication({
          id: `app-${Date.now()}`,
          title: jobTitle,
          company: jobCompany,
          location: jobLocation,
          salary: jobSalary,
          appliedAt: new Date().toISOString(),
          status: "Ready",
          referenceNumber: refNum,
          url: jobUrl,
          fields: fieldsObj,
        });
      } else {
        throw new Error(data.message || "Submit failed — server ne kaha success nahi hai.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Submit karte waqt masla aa gaya.";
      setValidationErrors([msg]);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Auto-Fill on Original Site ──────────────────────────────────────────
  const handleAutoFill = async () => {
    if (!jobUrl) return;

    setIsAutoFilling(true);
    setAutoFillResult(null);
    setAutoFillError(null);

    try {
      const fillFields = fields
        .filter((f) => f.value.trim())
        .map((f) => ({ key: f.key, value: f.value, selector: f.key }));

      const res = await fetch("/api/jobs/auto-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobUrl,
          fields: fillFields,
        }),
      });

      if (!res.ok) throw new Error("Auto-fill request failed");

      const data: AutoFillResult = await res.json();
      setAutoFillResult(data);
    } catch (err) {
      setAutoFillError(err instanceof Error ? err.message : "Auto-fill failed");
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handleDownloadJson = () => {
    const payload = {
      formType: "Job Application",
      jobTitle,
      jobCompany,
      jobLocation,
      submittedAt: new Date().toISOString(),
      referenceNumber: referenceNumber || undefined,
      fields: fields.reduce<Record<string, string>>((acc, f) => {
        acc[f.key] = f.value;
        return acc;
      }, {}),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `job-application-${jobTitle.toLowerCase().replace(/\s+/g, "-")}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-dvh bg-navy-950 flex flex-col">
      {/* ── Top Bar ────────────────────────────────────────────────────── */}
      <header className="flex items-center gap-3 h-14 px-3 border-b border-slate-800/70 bg-navy-950/90 flex-shrink-0 z-10">
        <Link
          href="/jobs"
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
          aria-label="Back to jobs"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-600/30 to-emerald-600/20 border border-teal-500/20 flex items-center justify-center text-teal-400 font-bold text-xs flex-shrink-0">
            {jobCompany.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white truncate">{jobTitle}</h1>
            <p className="text-[10px] text-slate-400 truncate flex items-center gap-1.5">
              <Building className="w-2.5 h-2.5" />
              {jobCompany}
              {jobLocation && (
                <>
                  <MapPin className="w-2.5 h-2.5 ml-1" />
                  {jobLocation}
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {jobUrl && (
            <a
              href={jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:text-white border border-teal-600/40 hover:border-teal-500 rounded-lg transition-all"
            >
              <ExternalLink className="w-3 h-3" />
              Apply on Site
            </a>
          )}
          <Link
            href="/jobs"
            className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white border border-slate-700 hover:border-slate-600 rounded-lg transition-colors"
          >
            Jobs wapas
          </Link>
        </div>
      </header>

      {/* ── Main Content ──────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* ── LEFT COLUMN: Chat Assistant (desktop) ────────────────── */}
            <div className="hidden lg:block lg:col-span-1">
              <div className="sticky top-0 h-[calc(100dvh-60px)] rounded-xl border border-slate-800 overflow-hidden bg-navy-900/50">
                <JobChatAssistant
                  jobTitle={jobTitle}
                  jobCompany={jobCompany}
                  jobDetails={storedJob ?? undefined}
                  submitted={submitted}
                  referenceNumber={referenceNumber}
                  onFieldDetected={handleFieldDetected}
                />
              </div>
            </div>

            {/* ── RIGHT COLUMN: Form ───────────────────────────────────── */}
            <div className="lg:col-span-1 space-y-5">
              {/* ── Job Requirements Section ───────────────────────────── */}
              {storedJob && (
                <div className="rounded-xl border border-slate-800 bg-navy-900/70 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowRequirements(!showRequirements)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-teal-400" />
                      <h3 className="text-sm font-bold text-white">Job Requirements</h3>
                    </div>
                    {showRequirements ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </button>

                  <AnimatePresence>
                    {showRequirements && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 space-y-3 border-t border-slate-800 pt-3">
                          {storedJob.description && (
                            <div>
                              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                Job Description
                              </h4>
                              <p className="text-xs text-slate-300 leading-relaxed">
                                {storedJob.description}
                              </p>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2">
                            {storedJob.type && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                <Briefcase className="w-3 h-3 text-slate-500" />
                                {storedJob.type}
                              </span>
                            )}
                            {storedJob.experience && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                <GraduationCap className="w-3 h-3 text-slate-500" />
                                {storedJob.experience}
                              </span>
                            )}
                            {storedJob.postedAt && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                <Clock className="w-3 h-3 text-slate-500" />
                                {storedJob.postedAt}
                              </span>
                            )}
                            {storedJob.source && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                <Tag className="w-3 h-3 text-slate-500" />
                                {storedJob.source}
                              </span>
                            )}
                            {storedJob.category && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-teal-500/10 text-teal-300 border border-teal-500/20">
                                {storedJob.category}
                              </span>
                            )}
                          </div>

                          {(storedJob.location || storedJob.salary) && (
                            <div className="flex items-center gap-3 text-xs text-slate-400">
                              {storedJob.location && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-slate-500" />
                                  {storedJob.location}
                                </span>
                              )}
                              {storedJob.salary && (
                                <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                                  <DollarSign className="w-3 h-3" />
                                  {storedJob.salary}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* ── Form ──────────────────────────────────────── */}
              <div className="rounded-xl border border-slate-800 bg-navy-900/60 p-5">
                <h2 className="text-base font-extrabold text-white mb-1">📋 Job Application Form</h2>
                <p className="text-xs text-slate-400 mb-4">
                  {jobTitle} at {jobCompany}
                  {scrapeError && (
                    <span className="block text-[10px] text-amber-400 mt-0.5">{scrapeError}</span>
                  )}
                </p>
                <FormFieldEditor
                  fields={fields}
                  onChange={handleFieldChange}
                  onSubmit={handleSubmit}
                  isSubmitting={isSubmitting}
                  submitted={submitted}
                  referenceNumber={referenceNumber}
                  onDownloadJson={handleDownloadJson}
                  jobUrl={jobUrl}
                  validationErrors={validationErrors}
                  onAutoFill={handleAutoFill}
                  isAutoFilling={isAutoFilling}
                  autoFillResult={autoFillResult}
                  autoFillError={autoFillError}
                  isScraping={isScraping}
                />
              </div>

              {/* ── Mobile Chat ────────────────────────────────── */}
              <div className="lg:hidden">
                <JobChatAssistant
                  jobTitle={jobTitle}
                  jobCompany={jobCompany}
                  jobDetails={storedJob ?? undefined}
                  submitted={submitted}
                  referenceNumber={referenceNumber}
                  onFieldDetected={handleFieldDetected}
                />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// ─── Default export with Suspense boundary ───────────────────────────────────
export default function ApplyPage() {
  return (
    <Suspense fallback={
      <div className="flex h-dvh items-center justify-center bg-navy-950">
        <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <ApplyPageContent />
    </Suspense>
  );
}
