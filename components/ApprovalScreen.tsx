"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  AlertCircle,
  X,
  Check,
  ImageIcon,
} from "lucide-react";
import { EmptyState, ImageSkeleton } from "@/components/ui";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ApprovalField {
  name: string;
  label: string;
  value: string;
  type?: string;
}

export interface ApprovalScreenProps {
  /** Whether the panel is visible */
  isOpen: boolean;
  /** Called when user clicks Approve */
  onApprove: () => void;
  /** Called when user clicks Cancel or closes */
  onCancel: () => void;
  /** Whether the approve action is currently processing */
  isProcessing?: boolean;
  /** Page title / form name */
  pageTitle?: string;
  /** All form fields (filled + missing) */
  fields: ApprovalField[];
  /** URL to load the screenshot image (optional) */
  screenshotUrl?: string;
  /** Summary lines to display */
  summary: string[];
  /** File upload status */
  fileUploads?: {
    resume: boolean;
    photo: boolean;
    documents: boolean;
    documentsCount: number;
  };
}

// ─── Helper: format field name as readable label ────────────────────────────

function formatLabel(name: string): string {
  // camelCase → Camel Case, snake_case → Snake Case
  return name
    .replace(/([A-Z])/g, " $1")
    .replace(/[-_]/g, " ")
    .replace(/^./, (s) => s.toUpperCase())
    .trim();
}

// ─── Helper: format file upload summary line ────────────────────────────────

function fileUploadSummary(uploads?: ApprovalScreenProps["fileUploads"]): string {
  if (!uploads) return "";
  const parts: string[] = [];
  if (uploads.resume) parts.push("Resume");
  if (uploads.photo) parts.push("Photo");
  if (uploads.documents) parts.push(`${uploads.documentsCount} doc(s)`);
  return parts.length > 0 ? `Files: ${parts.join(", ")}` : "";
}

// ═══════════════════════════════════════════════════════════════════════════════
// APPROVAL SCREEN
// ═══════════════════════════════════════════════════════════════════════════════

export default function ApprovalScreen({
  isOpen,
  onApprove,
  onCancel,
  isProcessing = false,
  pageTitle,
  fields,
  screenshotUrl,
  summary,
  fileUploads,
}: ApprovalScreenProps) {
  const filledFields = fields.filter((f) => f.value.trim().length > 0);
  const missingFields = fields.filter((f) => f.value.trim().length === 0);
  const [screenshotLoaded, setScreenshotLoaded] = useState(false);
  const [screenshotError, setScreenshotError] = useState(false);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onCancel}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          />

          {/* Slide-in panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 z-50 h-dvh w-full sm:w-[440px] bg-navy-950 border-l border-slate-800 shadow-2xl flex flex-col"
          >
            {/* ── HEADER ──────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-extrabold text-white leading-tight">
                  Approval Screen
                </h2>
                {pageTitle && (
                  <p className="text-xs text-slate-400 mt-1 truncate max-w-[300px]">
                    {pageTitle}
                  </p>
                )}
              </div>
              <button
                onClick={onCancel}
                disabled={isProcessing}
                aria-label="Close"
                className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-30"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* ── BODY ────────────────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Filled Fields */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-bold text-white">
                    Filled Fields ({filledFields.length}/{fields.length})
                  </h3>
                </div>
                <div className="rounded-xl border border-emerald-800/40 bg-emerald-950/20 overflow-hidden">
                  {filledFields.length === 0 ? (
                    <EmptyState
                      variant="empty"
                      title="No fields were filled"
                      description="The AI couldn't find any data to fill. Try manually entering values."
                      size="sm"
                      className="!p-6"
                    />
                  ) : (
                    <div className="divide-y divide-emerald-900/30">
                      {filledFields.map((field) => (
                        <div
                          key={field.name}
                          className="flex items-center justify-between px-3 py-2.5 gap-2"
                        >
                          <span className="text-xs text-slate-300 font-medium truncate">
                            {field.label || formatLabel(field.name)}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-xs text-emerald-400 font-mono max-w-[140px] truncate">
                              {field.value}
                            </span>
                            <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Missing Fields */}
              {missingFields.length > 0 && (
                <section>
                  <div className="flex items-center gap-2 mb-3">
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-bold text-white">
                      Missing Fields ({missingFields.length})
                    </h3>
                  </div>
                  <div className="rounded-xl border border-amber-800/40 bg-amber-950/20 overflow-hidden">
                    <div className="divide-y divide-amber-900/30">
                      {missingFields.map((field) => (
                        <div
                          key={field.name}
                          className="flex items-center justify-between px-3 py-2.5"
                        >
                          <span className="text-xs text-slate-400 font-medium">
                            {field.label || formatLabel(field.name)}
                          </span>
                          <span className="text-[10px] font-semibold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                            Missing
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Screenshot */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <ImageIcon className="w-4 h-4 text-teal-400" />
                  <h3 className="text-sm font-bold text-white">Screenshot</h3>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-navy-900">
                  {screenshotUrl ? (
                    <div className="relative">
                      {/* Loading state */}
                      {!screenshotLoaded && !screenshotError && (
                        <ImageSkeleton aspectRatio="4/3" label="Screenshot loading..." />
                      )}
                      {/* Error state */}
                      {screenshotError && (
                        <div className="flex flex-col items-center justify-center h-48 bg-navy-900 text-slate-500 gap-2">
                          <ImageIcon className="w-8 h-8 text-slate-600" />
                          <span className="text-xs">Screenshot unavailable</span>
                        </div>
                      )}
                      {/* Actual image */}
                      <img
                        src={screenshotUrl}
                        alt="Form screenshot"
                        className={`w-full object-contain bg-navy-900 max-h-64 ${
                          screenshotLoaded ? "block" : "hidden"
                        }`}
                        onLoad={() => setScreenshotLoaded(true)}
                        onError={() => setScreenshotError(true)}
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-32 bg-navy-900 text-slate-500 gap-2">
                      <ImageIcon className="w-8 h-8 text-slate-600" />
                      <span className="text-xs">No screenshot taken</span>
                    </div>
                  )}
                </div>
              </section>

              {/* Summary */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                  <h3 className="text-sm font-bold text-white">Summary</h3>
                </div>
                <div className="rounded-xl border border-slate-800 bg-navy-900 px-4 py-3 space-y-1.5">
                  {summary.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-2">No summary available</p>
                  ) : (
                    summary.map((line, i) => (
                      <p key={i} className="text-xs text-slate-300 leading-relaxed">
                        {line}
                      </p>
                    ))
                  )}
                  {fileUploads && (
                    <p className="text-xs text-slate-400 pt-1 border-t border-slate-800/60 mt-1.5">
                      {fileUploadSummary(fileUploads)}
                    </p>
                  )}
                </div>
              </section>
            </div>

            {/* ── BUTTONS ─────────────────────────────────────────────── */}
            <div className="px-5 py-4 border-t border-slate-800 bg-navy-950 flex gap-3">
              <button
                onClick={onCancel}
                disabled={isProcessing}
                className="flex-1 rounded-xl border border-slate-700 text-slate-200 text-sm font-bold py-3 hover:bg-slate-800 transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={onApprove}
                disabled={isProcessing}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 text-white text-sm font-bold py-3 transition-all active:scale-95 hover:from-teal-500 hover:to-teal-400 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-teal-600/25"
              >
                {isProcessing ? (
                  <>
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}>
                      <Check className="w-4 h-4" />
                    </motion.div>
                    Processing...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Approve ✅
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
