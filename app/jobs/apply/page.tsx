"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, ArrowLeft, Building, MapPin,
  DollarSign, CheckCircle2, Download,
  ExternalLink, Clock, GraduationCap, Tag, ChevronDown, ChevronUp,
  Briefcase, Bot, Globe, ImageIcon, Check, X, AlertCircle,
  FileText, Sparkles, User, Upload, RefreshCw,
} from "lucide-react";
import { getProfile, saveApplication, getApplications } from "@/lib/auth";
import type { Application, AppStatus } from "@/lib/auth";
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
import type { AutoFillResult, AutoFillProfile } from "@/lib/jobAutoFill";
import ApprovalScreen from "@/components/ApprovalScreen";
import DocumentManager from "@/components/DocumentManager";
import type { UploadedDocuments } from "@/components/DocumentManager";
import { convertDocumentsToBase64, getDocumentSummary, getDocumentCount } from "@/components/DocumentManager";
import { approveReview, getReviewById } from "@/lib/review-engine";

// ─── Types ───────────────────────────────────────────────────────────────────
type FormStatus = "Ready" | "Partial" | "Empty";
type ApplyPhase = "form" | "autoFill" | "preview" | "submitting" | "done";

// ─── Known default labels by key ─────────────────────────────────────────────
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

// ─── Map ScrapedFormField → FormField ────────────────────────────────────────
function toFormFields(scraped: ScrapedFormField[], location: string, salary: string): FormField[] {
  const cleanScraped = sanitizeScrapedFields(scraped);
  if (cleanScraped.length === 0) {
    return createDefaultForm(location, salary);
  }

  const locationKeys = new Set(["city", "location", "city_id", "location_id"]);
  const salaryKeys = new Set(["expectedSalary", "salary", "salary_expectation", "expected_salary"]);

  return cleanScraped.map((f) => {
    let value = "";
    if (locationKeys.has(f.key)) value = location || "";
    if (salaryKeys.has(f.key)) value = salary || "";
    const label = DEFAULT_LABELS[f.key] || f.label;
    return { key: f.key, label, value, required: f.required };
  });
}

// ─── Default form fields ─────────────────────────────────────────────────────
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

// ═════════════════════════════════════════════════════════════════════════════
// MAIN APPLY PAGE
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // ── Document state (P1: File Uploads) ──────────────────────────────────
  const [documents, setDocuments] = useState<UploadedDocuments>({});

  // ── Phase state ─────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<ApplyPhase>("form");
  const [referenceNumber, setReferenceNumber] = useState("");

  // ── Auto-fill state ─────────────────────────────────────────────────────
  const [autoFillResult, setAutoFillResult] = useState<AutoFillResult | null>(null);
  const [autoFillError, setAutoFillError] = useState<string | null>(null);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  // Agent mode toggle
  const [useAgentEngine, setUseAgentEngine] = useState(true);

  // ── Blocker state (P3) ──────────────────────────────────────────────────
  const [blockerDetected, setBlockerDetected] = useState<{
    type: string;
    message: string;
  } | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  // ── Review session ID (from agent engine, used by submission engine) ────
  const [reviewId, setReviewId] = useState<string | null>(null);

  // ── Approval state ──────────────────────────────────────────────────────
  const [showApproval, setShowApproval] = useState(false);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    success: boolean;
    applicationId: string | null;
    confirmationText: string;
    screenshot: string | null;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // ── Scraped fields state ────────────────────────────────────────────────
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);

  // ── Auto-fill progress for UI display ───────────────────────────────────
  const [autoFillProgress, setAutoFillProgress] = useState<string[]>([]);

  // ── Helper: merge profile data into fields ──────────────────────────────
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

  // ── Scrape form fields from original job site ──────────────────────────
  const scrapeFormFields = useCallback(async () => {
    const applyMerge = (base: FormField[]) => setFields(mergeProfileIntoFields(base));

    if (!jobUrl) {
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
    setPhase("form");
    setReferenceNumber("");
    setValidationErrors([]);
    setAutoFillResult(null);
    setAutoFillError(null);
    setSubmitResult(null);
    setSubmitError(null);
    setShowApproval(false);
    setBlockerDetected(null);
    setReviewId(null);
    setDocuments({});
    setAutoFillProgress([]);
    setFields(createDefaultForm(jobLocation, jobSalary));
    scrapeFormFields();
  }, [scrapeFormFields, jobLocation, jobSalary]);

  // ── Read full job data from sessionStorage ──────────────────────────────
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
      if (changed) setValidationErrors([]);
      return updated;
    });
  }, []);

  // ── Generate reference number ──────────────────────────────────────────
  const generateRefNumber = useCallback((): string => {
    return `JOB-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 900 + 100)}`;
  }, []);

  // ── Step 1: Submit form → save locally → start auto-fill ───────────────
  const handleSubmit = async () => {
    const errors = validateFields(fields);
    if (errors.length > 0) {
      setValidationErrors(errors.map((e) => e.message));
      return;
    }

    setValidationErrors([]);
    setIsSubmitting(true);

    try {
      const refNum = generateRefNumber();
      setReferenceNumber(refNum);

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

      setIsSubmitting(false);

      // ── Step 2: Automatically launch browser auto-fill if URL exists ──
      if (jobUrl && jobUrl.trim().length > 0) {
        setPhase("autoFill");
        await runAutoFill(refNum);
      } else {
        setPhase("done");
      }
    } catch (err) {
      setIsSubmitting(false);
      const msg = err instanceof Error ? err.message : "Submit karte waqt masla aa gaya.";
      setValidationErrors([msg]);
    }
  };

  // ── Convert files to base64 for API transport ───────────────────────────
  const prepareFiles = useCallback(async (): Promise<Record<string, string | string[]>> => {
    if (getDocumentCount(documents) === 0) return {};
    return convertDocumentsToBase64(documents);
  }, [documents]);

  // ── Run browser auto-fill (P2: uses AgentEngine by default) ────────────
  const runAutoFill = async (refNum: string) => {
    setIsAutoFilling(true);
    setAutoFillResult(null);
    setAutoFillError(null);
    setBlockerDetected(null);
    setAutoFillProgress([
      "Launching browser...",
      "Navigating to job site...",
      "Detecting form fields...",
    ]);

    try {
      const profile = getProfile();
      const fillFields = fields
        .filter((f) => f.value.trim())
        .map((f) => ({ key: f.key, value: f.value }));

      const autoFillProfile: AutoFillProfile = profile
        ? {
            name: profile.name,
            email: profile.email,
            phone: profile.phone,
            city: profile.city,
            profession: profile.profession,
          }
        : {};

      // Convert files to base64 for transport
      const fileData = await prepareFiles();

      if (useAgentEngine) {
        // ── P2: Use AgentEngine ──────────────────────────────────────────
        setAutoFillProgress((p) => [...p, "Running AI AgentEngine..."]);

        const res = await fetch("/api/jobs/agent-apply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobUrl,
            fields: fillFields,
            profile: autoFillProfile,
            files: Object.keys(fileData).length > 0 ? fileData : undefined,
          }),
        });

        if (!res.ok) throw new Error("Agent engine request failed");

        const data = await res.json();
        setAutoFillProgress((p) => [...p, "Processing results..."]);

        // ── P3: Check for blockers ───────────────────────────────────────
        // Store review session ID (Phase 8 integration)
        if (data.reviewId) {
          setReviewId(data.reviewId);
        }

        if (data.blockerDetected) {
          setBlockerDetected(data.blockerDetected);
          setAutoFillError(data.blockerDetected.message);
        }

        // Map agent-apply response to AutoFillResult format
        const formFillResult = data.formFillResult || {};
        const agentAutoFillResult: AutoFillResult = {
          success: data.success || !!formFillResult.success,
          filledUrl: data.finalUrl || jobUrl,
          message: data.summary || (data.blockerDetected ? data.blockerDetected.message : "Auto-fill completed"),
          filledFields: formFillResult.filledFields || [],
          missingFields: formFillResult.missingFields || [],
          uploadedFiles: formFillResult.uploadedFiles || [],
          screenshotPath: data.lastScreenshot || null,
          allFields: formFillResult.allFields || [],
          readyToSubmit: formFillResult.readyToSubmit ?? false,
          finalUrl: data.finalUrl || jobUrl,
          pageTitle: data.pageTitle || jobTitle,
          loginRequired: data.blockerDetected?.type === "login",
          captchaDetected: data.blockerDetected?.type === "captcha",
        };

        setAutoFillResult(agentAutoFillResult);

        if (agentAutoFillResult.success && !data.blockerDetected) {
          setPhase("preview");
          setShowApproval(true);
        } else {
          setPhase("preview");
        }
      } else {
        // ── Fallback: Use direct auto-fill ────────────────────────────────
        setAutoFillProgress((p) => [...p, "Running auto-fill..."]);

        const res = await fetch("/api/jobs/auto-fill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobUrl,
            fields: fillFields,
            profile: autoFillProfile,
            files: Object.keys(fileData).length > 0 ? fileData : undefined,
            config: { headless: true },
          }),
        });

        if (!res.ok) throw new Error("Auto-fill request failed");

        const data: AutoFillResult = await res.json();
        setAutoFillProgress((p) => [...p, data.success ? "Auto-fill complete!" : "Auto-fill had issues"]);

        setAutoFillResult(data);

        // ── P3: Check for blockers ───────────────────────────────────────
        if (data.loginRequired) {
          setBlockerDetected({ type: "login", message: "Login required on the job site. Please sign in first." });
        } else if (data.captchaDetected) {
          setBlockerDetected({ type: "captcha", message: "CAPTCHA detected on the job site. Manual action needed." });
        }

        if (data.success) {
          setPhase("preview");
          setShowApproval(true);
        } else {
          setPhase("preview");
          setAutoFillError(data.message || "Auto-fill was unable to complete.");
        }
      }
    } catch (err) {
      setAutoFillError(err instanceof Error ? err.message : "Auto-fill failed");
      setPhase("preview");
    } finally {
      setIsAutoFilling(false);
    }
  };

  // ── P3: Resume after blocker ────────────────────────────────────────────
  const handleBlockerResume = async () => {
    setBlockerDetected(null);
    setAutoFillError(null);
    setIsRetrying(true);
    setPhase("autoFill");

    try {
      const refNum = referenceNumber || generateRefNumber();
      if (!referenceNumber) setReferenceNumber(refNum);
      await runAutoFill(refNum);
    } finally {
      setIsRetrying(false);
    }
  };

  const handleBlockerSkip = () => {
    setBlockerDetected(null);
    setPhase("preview");
  };

  // ── Step 3: User approves → submit the form ────────────────────────────
  const handleApprove = async () => {
    if (!autoFillResult?.filledUrl && !jobUrl) return;

    setIsSubmittingApproval(true);
    setSubmitError(null);

    try {
      const targetUrl = autoFillResult?.filledUrl || jobUrl;

      // ── Approve locally (review engine uses localStorage, not accessible server-side) ──
      if (reviewId) {
        try {
          const review = getReviewById(reviewId);
          if (review) {
            approveReview(review);
            console.log("[Submit] Review approved locally:", reviewId);
          } else {
            // Review was created server-side by agent-apply but never persisted to
            // client's localStorage (createReviewSession → saveReview → safeWriteReviews
            // hits typeof window === "undefined" and returns early).
            console.warn("[Submit] Review not found in localStorage (created server-side):", reviewId);
          }
        } catch (err) {
          console.warn("[Submit] Local review approval failed:", err);
        }
      }

      // ── Legacy path: direct submit with all fields ───────────────────────
      const allFieldsForSubmit = (autoFillResult?.allFields || fields.map((f) => ({
        name: f.key,
        label: f.label,
        value: f.value,
        type: "text" as const,
      }))).map((f) => ({
        name: f.name,
        value: f.value,
        type: f.type || "text",
      }));

      // ── P1: Pass files through to submit ────────────────────────────────
      const fileData = await prepareFiles();

      // If allFields is empty but we have a reviewId from the server-side
      // agent-apply flow, pass reviewId so the backend uses the secureSubmit
      // path (which resolves the server-created review session). Only omit
      // reviewId when allFields has real data from local component state.
      const hasFields = allFieldsForSubmit.length > 0;
      const submitBody: Record<string, unknown> = {
        jobUrl: targetUrl,
        allFields: allFieldsForSubmit,
        files: Object.keys(fileData).length > 0 ? fileData : undefined,
        pageTitle: autoFillResult?.pageTitle || jobTitle,
      };
      if (!hasFields && reviewId) {
        submitBody.reviewId = reviewId;
        console.log("[Submit] allFields empty, using reviewId for secureSubmit:", reviewId);
      }

      console.log("[Submit] Calling browser-apply/submit with body:", JSON.stringify(submitBody, null, 2));

      const res = await fetch("/api/jobs/browser-apply/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitBody),
      });

      if (!res.ok) throw new Error("Submit request failed");

      const data = await res.json();
      setSubmitResult({
        success: data.success,
        applicationId: data.applicationId,
        confirmationText: data.confirmationText || "",
        screenshot: data.screenshot,
      });

      // Update the existing application
      const existingApps = getApplications();
      const updated = existingApps.map((a: Application) =>
        a.referenceNumber === referenceNumber
          ? {
              ...a,
              status: (data.success ? "Applied" : "Ready") as AppStatus,
              appliedOnSite: true,
              referenceNumber: data.applicationId || a.referenceNumber,
              screenshotPath: data.screenshot || a.screenshotPath,
            }
          : a
      );
      localStorage.setItem("pakhelper_applications", JSON.stringify(updated));

      setPhase("done");
      setShowApproval(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  const handleCancel = () => {
    setShowApproval(false);
    setPhase("done");
  };

  // ── Download JSON ──────────────────────────────────────────────────────
  const handleDownloadJson = () => {
    const payload = {
      formType: "Job Application",
      jobTitle,
      jobCompany,
      jobLocation,
      submittedAt: new Date().toISOString(),
      referenceNumber: referenceNumber || undefined,
      applyUrl: jobUrl,
      documents: getDocumentSummary(documents),
      autoFillResult: autoFillResult
        ? {
            filledUrl: autoFillResult.filledUrl,
            filledFields: autoFillResult.filledFields?.length,
            missingFields: autoFillResult.missingFields?.length,
            uploadedFiles: autoFillResult.uploadedFiles?.length,
            screenshotPath: autoFillResult.screenshotPath,
          }
        : undefined,
      fields: fields.reduce<Record<string, string>>((acc, f) => {
        acc[f.key] = f.value;
        return acc;
      }, {}),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `job-application-${jobTitle.toLowerCase().replace(/\s+/g, "-")}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════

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
        <Link
          href="/jobs"
          className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white border border-slate-700 hover:border-slate-600 rounded-lg transition-colors"
        >
          Jobs wapas
        </Link>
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
                  submitted={phase !== "form"}
                  referenceNumber={referenceNumber}
                  onFieldDetected={handleFieldDetected}
                />
              </div>
            </div>

            {/* ── RIGHT COLUMN ──────────────────────────────────────────── */}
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
                    {showRequirements && storedJob && (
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
                              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Job Description</h4>
                              <p className="text-xs text-slate-300 leading-relaxed">{storedJob.description}</p>
                            </div>
                          )}
                          <div className="flex flex-wrap gap-2">
                            {storedJob.type && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                <Briefcase className="w-3 h-3 text-slate-500" /> {storedJob.type}
                              </span>
                            )}
                            {storedJob.experience && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                <GraduationCap className="w-3 h-3 text-slate-500" /> {storedJob.experience}
                              </span>
                            )}
                            {storedJob.source && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                <Tag className="w-3 h-3 text-slate-500" /> {storedJob.source}
                              </span>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* ══════════════════════════════════════════════════════════
                   PHASE: Form (manual field entry + documents)
                   ══════════════════════════════════════════════════════ */}
              {phase === "form" && (
                <div className="rounded-xl border border-slate-800 bg-navy-900/60 p-5 space-y-5">
                  <div>
                    <h2 className="text-base font-extrabold text-white mb-1">📋 Job Application Form</h2>
                    <p className="text-xs text-slate-400">
                      {jobTitle} at {jobCompany}
                      {scrapeError && (
                        <span className="block text-[10px] text-amber-400 mt-0.5">{scrapeError}</span>
                      )}
                      {jobUrl && (
                        <span className="block text-[10px] text-teal-400 mt-0.5">
                          <Globe className="w-2.5 h-2.5 inline mr-0.5" />
                          Browser automation will fill this site automatically
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Agent Engine toggle */}
                  <div className="flex items-center gap-3 bg-purple-500/5 border border-purple-500/20 rounded-xl px-4 py-3">
                    <Bot className="w-5 h-5 text-purple-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-white">AI Agent Engine</p>
                      <p className="text-[9px] text-slate-500">
                        {useAgentEngine
                          ? "AI-driven autonomous reasoning (recommended)"
                          : "Direct auto-fill without AI reasoning"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUseAgentEngine(!useAgentEngine)}
                      className={`shrink-0 w-10 h-5 rounded-full transition-colors relative ${
                        useAgentEngine ? "bg-purple-600" : "bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: useAgentEngine ? 20 : 2 }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        className="w-4 h-4 rounded-full bg-white absolute top-0.5"
                      />
                    </button>
                  </div>

                  {/* Status badge */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">Status</span>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border ${
                        getFormStatus(fields) === "Ready"
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40"
                          : getFormStatus(fields) === "Partial"
                          ? "bg-amber-500/15 text-amber-400 border-amber-500/40"
                          : "bg-slate-500/15 text-slate-400 border-slate-500/40"
                      }`}
                    >
                      {getFormStatus(fields)}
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
                          <div key={field.key} className="grid grid-cols-2 items-center px-3 py-2.5 gap-2">
                            <span className="text-xs text-slate-300 font-medium">
                              {field.label}
                              {field.required && <span className="text-rose-400 ml-0.5">*</span>}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {field.key === "coverLetter" || field.key === "skills" ? (
                                <textarea
                                  value={field.value}
                                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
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
                                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                                  placeholder="—"
                                  className={`flex-1 text-xs bg-navy-900 border rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-600 outline-none transition-colors ${
                                    field.fromProfile
                                      ? "border-teal-600/50 focus:border-teal-500"
                                      : "border-slate-700 focus:border-teal-500"
                                  }`}
                                />
                              )}
                              {field.fromProfile && (
                                <span className="shrink-0 text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/30 whitespace-nowrap">
                                  Profile
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* ── P1: Document Manager ─────────────────────────────── */}
                  <DocumentManager
                    documents={documents}
                    onChange={setDocuments}
                  />

                  {/* Submit button */}
                  <button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold py-3 transition-all active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>Haan, Submit Karo 🚀</>
                    )}
                  </button>
                </div>
              )}

              {/* ══════════════════════════════════════════════════════════
                   PHASE: Auto-Fill (browser automation running)
                   ══════════════════════════════════════════════════════ */}
              {phase === "autoFill" && (
                <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-8 flex flex-col items-center text-center space-y-4">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="w-16 h-16 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center">
                      <Bot className="w-8 h-8 text-purple-400" />
                    </div>
                  </motion.div>
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      🤖 Browser Auto-Fill in Progress
                    </h3>
                    <p className="text-xs text-slate-400 mt-2 max-w-sm">
                      {useAgentEngine
                        ? "AI AgentEngine is reasoning about the page and filling fields automatically."
                        : "I am automatically filling the form on the original website."}
                    </p>
                  </div>

                  {/* Dynamic progress steps */}
                  <div className="space-y-2 w-full max-w-sm text-left">
                    {autoFillProgress.map((step, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        {i === autoFillProgress.length - 1 ? (
                          <Loader2 className="w-3 h-3 animate-spin text-purple-400 shrink-0" />
                        ) : (
                          <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                        )}
                        <span className={i < autoFillProgress.length - 1 ? "text-slate-400" : "text-slate-200"}>
                          {step}
                        </span>
                      </div>
                    ))}
                  </div>

                  <motion.div
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <p className="text-[10px] text-slate-500">Please wait while automation completes...</p>
                  </motion.div>
                </div>
              )}

              {/* ══════════════════════════════════════════════════════════
                   PHASE: Preview (auto-fill done, showing results)
                   ══════════════════════════════════════════════════════ */}
              {phase === "preview" && autoFillResult && (
                <div className="space-y-4">
                  {/* ── P3: Blocker Banner ────────────────────────────────── */}
                  {blockerDetected && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5"
                    >
                      <div className="flex items-start gap-3">
                        <AlertCircle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-extrabold text-amber-300">
                            ⚠️ {blockerDetected.type === "captcha" ? "CAPTCHA Detected" :
                               blockerDetected.type === "login" ? "Login Required" :
                               blockerDetected.type === "mfa" ? "MFA / OTP Required" :
                               "Blocker Detected"}
                          </h3>
                          <p className="text-xs text-amber-200/80 mt-1">{blockerDetected.message}</p>
                          <div className="flex gap-2 mt-4">
                            <button
                              onClick={handleBlockerResume}
                              disabled={isRetrying}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                            >
                              {isRetrying ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3.5 h-3.5" />
                              )}
                              {isRetrying ? "Retrying..." : "I've completed the action — Resume"}
                            </button>
                            <button
                              onClick={handleBlockerSkip}
                              className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 text-xs font-bold hover:bg-slate-800 transition-all"
                            >
                              Skip — show results
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Auto-fill result summary */}
                  <div className={`rounded-xl border p-5 ${
                    autoFillResult.success && !blockerDetected
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-amber-500/30 bg-amber-500/5"
                  }`}>
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        autoFillResult.success && !blockerDetected
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-amber-500/15 text-amber-400"
                      }`}>
                        {autoFillResult.success && !blockerDetected ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <AlertCircle className="w-5 h-5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-extrabold text-white">
                          {autoFillResult.success && !blockerDetected
                            ? "✅ Auto-Fill Complete!"
                            : "⚠️ Auto-Fill Partial"}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">{autoFillResult.message}</p>

                        {/* Stats */}
                        <div className="flex flex-wrap gap-2 mt-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-semibold text-emerald-400">
                            <Check className="w-3 h-3" />
                            {autoFillResult.filledFields?.length || 0} filled
                          </span>
                          {(autoFillResult.missingFields?.length || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[10px] font-semibold text-amber-400">
                              <AlertCircle className="w-3 h-3" />
                              {autoFillResult.missingFields?.length} missing
                            </span>
                          )}
                          {(autoFillResult.uploadedFiles?.filter((u) => u.success).length || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-500/10 border border-teal-500/20 text-[10px] font-semibold text-teal-400">
                              <Upload className="w-3 h-3" />
                              {autoFillResult.uploadedFiles?.filter((u) => u.success).length} uploaded
                            </span>
                          )}
                          {autoFillResult.screenshotPath && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-[10px] font-semibold text-purple-400">
                              <ImageIcon className="w-3 h-3" />
                              Screenshot
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Error info */}
                  {autoFillError && !blockerDetected && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                      <p className="text-xs text-amber-400">
                        <AlertCircle className="w-3 h-3 inline mr-1" />
                        {autoFillError}
                      </p>
                    </div>
                  )}

                  {/* Screenshot preview */}
                  {autoFillResult.screenshotPath && (
                    <div className="rounded-xl border border-slate-800 bg-navy-900/60 overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-800">
                        <h4 className="text-xs font-bold text-white flex items-center gap-2">
                          <ImageIcon className="w-3.5 h-3.5 text-teal-400" />
                          Form Preview Screenshot
                        </h4>
                      </div>
                      <div className="p-3">
                        <ScreenshotViewer path={autoFillResult.screenshotPath} />
                      </div>
                    </div>
                  )}

                  {/* Filled fields summary */}
                  {autoFillResult.filledFields && autoFillResult.filledFields.length > 0 && (
                    <div className="rounded-xl border border-slate-800 bg-navy-900/60 overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-800">
                        <h4 className="text-xs font-bold text-white flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-teal-400" />
                          Filled Fields ({autoFillResult.filledFields.length})
                        </h4>
                      </div>
                      <div className="divide-y divide-slate-800">
                        {autoFillResult.filledFields.map((field, i) => (
                          <div key={i} className="flex items-center justify-between px-4 py-2.5 gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs text-slate-300 truncate">{field.label}</span>
                              <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                field.method === "profile"
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                  : field.method === "ai"
                                  ? "bg-purple-500/10 text-purple-400 border border-purple-500/30"
                                  : "bg-slate-500/10 text-slate-400 border border-slate-500/30"
                              }`}>
                                {field.method === "profile" ? "Profile" : field.method === "ai" ? "AI" : "Manual"}
                              </span>
                            </div>
                            <span className="text-xs text-slate-400 font-mono max-w-[160px] truncate shrink-0">
                              {field.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Missing fields */}
                  {autoFillResult.missingFields && autoFillResult.missingFields.length > 0 && (
                    <div className="rounded-xl border border-amber-800/40 bg-amber-950/20 overflow-hidden">
                      <div className="px-4 py-3 border-b border-amber-800/30">
                        <h4 className="text-xs font-bold text-amber-300">
                          Missing Fields ({autoFillResult.missingFields.length})
                        </h4>
                      </div>
                      <div className="divide-y divide-amber-800/20">
                        {autoFillResult.missingFields.map((field, i) => (
                          <div key={i} className="flex items-center justify-between px-4 py-2">
                            <span className="text-xs text-slate-400">{field.label}</span>
                            <span className="text-[10px] text-amber-500">{field.reason}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  {!showApproval && !blockerDetected && (
                    <div className="flex gap-3">
                      <button
                        onClick={handleDownloadJson}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-bold py-3 transition-all active:scale-95"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download JSON
                      </button>
                      <Link
                        href="/applications"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold py-3 transition-all active:scale-95"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        My Applications
                      </Link>
                    </div>
                  )}

                  {/* Submit error */}
                  {submitError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
                      <p className="text-xs text-rose-400">{submitError}</p>
                    </div>
                  )}
                </div>
              )}

              {/* ══════════════════════════════════════════════════════════
                   PHASE: Done
                   ══════════════════════════════════════════════════════ */}
              {phase === "done" && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6 flex flex-col items-center text-center space-y-4">
                  <motion.div
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 18 }}
                    className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                  </motion.div>
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      {submitResult?.success
                        ? "✅ Form Submitted Successfully!"
                        : "✅ Application Saved!"}
                    </h3>
                    {referenceNumber && (
                      <p className="text-xs text-slate-400 mt-1">
                        Reference: <span className="font-mono text-teal-400 font-bold">{referenceNumber}</span>
                      </p>
                    )}
                    {submitResult?.applicationId && (
                      <p className="text-xs text-slate-400 mt-1">
                        Application ID: <span className="font-mono text-teal-400 font-bold">{submitResult.applicationId}</span>
                      </p>
                    )}
                    {submitResult?.confirmationText && (
                      <p className="text-[10px] text-slate-500 mt-2 max-w-sm line-clamp-2">
                        {submitResult.confirmationText}
                      </p>
                    )}
                    {/* Uploaded files summary */}
                    {getDocumentCount(documents) > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2 justify-center">
                        {getDocumentSummary(documents).map((s, i) => (
                          <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-500/10 text-[9px] text-teal-400 border border-teal-500/30">
                            <Upload className="w-2.5 h-2.5" />
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Confirmation screenshot */}
                  {submitResult?.screenshot && (
                    <div className="w-full rounded-xl border border-slate-800 overflow-hidden">
                      <ScreenshotViewer path={submitResult.screenshot} />
                    </div>
                  )}

                  {!jobUrl && (
                    <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3">
                      <p className="text-xs text-amber-400">
                        No apply URL was available for this job. Your application has been saved locally.
                      </p>
                    </div>
                  )}

                  <div className="flex gap-3 w-full">
                    <button
                      onClick={handleDownloadJson}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-bold py-3 transition-all active:scale-95"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download JSON
                    </button>
                    <Link
                      href="/applications"
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold py-3 transition-all active:scale-95"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      My Applications
                    </Link>
                  </div>
                </div>
              )}

              {/* ── Mobile Chat ────────────────────────────────── */}
              <div className="lg:hidden">
                <JobChatAssistant
                  jobTitle={jobTitle}
                  jobCompany={jobCompany}
                  jobDetails={storedJob ?? undefined}
                  submitted={phase !== "form"}
                  referenceNumber={referenceNumber}
                  onFieldDetected={handleFieldDetected}
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ═══════════════════════════════════════════════════════════════════
           APPROVAL SCREEN (slide-in panel)
           ═══════════════════════════════════════════════════════════════ */}
      <ApprovalScreen
        isOpen={showApproval && autoFillResult !== null && !blockerDetected}
        onApprove={handleApprove}
        onCancel={handleCancel}
        isProcessing={isSubmittingApproval}
        pageTitle={autoFillResult?.pageTitle || jobTitle}
        fields={(autoFillResult?.allFields || []).map((f) => ({
          name: f.name,
          label: f.label,
          value: f.value,
          type: f.type,
        }))}
        screenshotUrl={
          autoFillResult?.screenshotPath
            ? `/api/screenshots?path=${encodeURIComponent(autoFillResult.screenshotPath)}`
            : undefined
        }
        summary={
          autoFillResult
            ? [
                `📝 ${autoFillResult.filledFields?.length || 0} fields filled`,
                autoFillResult.filledFields
                  ? `${autoFillResult.filledFields.filter((f) => f.method === "profile").length} from profile, ${autoFillResult.filledFields.filter((f) => f.method === "ai").length} AI-generated`
                  : "",
                `❌ ${autoFillResult.missingFields?.length || 0} fields missing`,
                autoFillResult.uploadedFiles
                  ? `📎 ${autoFillResult.uploadedFiles.filter((u) => u.success).length} file(s) uploaded`
                  : "",
                getDocumentCount(documents) > 0
                  ? `📁 ${getDocumentCount(documents)} document(s) attached`
                  : "",
                "⏸️ Stopped before Submit — waiting for your approval",
              ].filter(Boolean)
            : []
        }
        fileUploads={
          autoFillResult?.uploadedFiles
            ? {
                resume: autoFillResult.uploadedFiles.some((u) => u.fieldName.includes("resume") && u.success),
                photo: autoFillResult.uploadedFiles.some((u) => u.fieldName.includes("photo") && u.success),
                documents: autoFillResult.uploadedFiles.filter((u) => u.success).length > 0,
                documentsCount: autoFillResult.uploadedFiles.filter((u) => u.success).length,
              }
            : undefined
        }
      />
    </div>
  );
}

// ─── Screenshot Viewer Component ─────────────────────────────────────────────

function ScreenshotViewer({ path }: { path: string }) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  return (
    <div className="relative rounded-lg overflow-hidden bg-navy-900 border border-slate-800">
      {!loaded && !errored && (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
        </div>
      )}
      {errored ? (
        <div className="flex flex-col items-center justify-center h-40 text-slate-500 gap-2">
          <ImageIcon className="w-8 h-8 text-slate-600" />
          <span className="text-xs">Screenshot unavailable</span>
        </div>
      ) : (
        <img
          src={`/api/screenshots?path=${encodeURIComponent(path)}`}
          alt="Form screenshot"
          className={`w-full object-contain max-h-96 bg-navy-900 ${loaded ? "block" : "hidden"}`}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
        />
      )}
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
