"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, ExternalLink, PartyPopper, CheckCircle2 } from "lucide-react";
import {
  FormData,
  FormField,
  validateFields,
  getFormStatus,
  generateReferenceNumber,
  OFFICIAL_SITES,
  FormType,
} from "@/lib/formFiller";

interface FormPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  formData: FormData | null;
}

const STATUS_STYLES: Record<string, string> = {
  Ready: "bg-emerald-500/15 text-emerald-400 border-emerald-500/40",
  Partial: "bg-amber-500/15 text-amber-400 border-amber-500/40",
  Empty: "bg-slate-500/15 text-slate-400 border-slate-500/40",
};

const CONFETTI_EMOJIS = ["🎉", "✅", "🎊", "✨", "🥳"];

export default function FormPreview({ isOpen, onClose, formData }: FormPreviewProps) {
  const [fields, setFields] = useState<FormField[]>(formData?.fields ?? []);
  const [submitted, setSubmitted] = useState(false);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  // Sync local editable state whenever a new formData comes in / panel re-opens
  useEffect(() => {
    if (formData) {
      setFields(formData.fields);
      setSubmitted(false);
      setReferenceNumber("");
      setErrors([]);
    }
  }, [formData, isOpen]);

  const status = useMemo(() => getFormStatus(fields), [fields]);
  const formType = formData?.formType ?? "Unknown";
  const officialSiteUrl =
    formType !== "Unknown" ? OFFICIAL_SITES[formType as FormType] : "https://gov.pk";

  const handleFieldChange = (key: string, value: string) => {
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, value } : f)));
  };

  const handleSubmit = () => {
    const validationErrors = validateFields(fields);
    if (validationErrors.length > 0) {
      setErrors(validationErrors.map((e) => e.message));
      return;
    }
    setErrors([]);
    setReferenceNumber(generateReferenceNumber(formType as FormType | "Unknown"));
    setSubmitted(true);
  };

  const handleEdit = () => {
    onClose();
  };

  const handleDownloadJson = () => {
    const payload = {
      formType,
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
    a.download = `${formType.toString().toLowerCase().replace(/\s+/g, "-")}-form.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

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
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          />

          {/* Slide-in panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 z-50 h-dvh w-full sm:w-[440px] bg-navy-950 border-l border-slate-800 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-extrabold text-white leading-tight">
                  Form Ready hai! ✅ Check kar lo
                </h2>
                {formType !== "Unknown" && (
                  <p className="text-xs text-slate-400 mt-1">{formType} Form</p>
                )}
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {!submitted ? (
                <>
                  {/* Status badge */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">Status</span>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border ${STATUS_STYLES[status]}`}
                    >
                      {status}
                    </span>
                  </div>

                  {/* Editable table */}
                  <div className="rounded-xl border border-slate-800 overflow-hidden">
                    <div className="grid grid-cols-2 bg-slate-900/70 text-[11px] font-bold uppercase tracking-wide text-slate-400 px-3 py-2">
                      <span>Field</span>
                      <span>Value</span>
                    </div>
                    <div className="divide-y divide-slate-800">
                      {fields.length === 0 ? (
                        <div className="px-3 py-6 text-center text-xs text-slate-500">
                          Abhi tak koi field detect nahi hui.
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
                            <div className="relative">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={field.value}
                                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                                  placeholder="—"
                                  className={`w-full text-xs bg-navy-900 border rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-600 outline-none transition-colors ${
                                    field.fromProfile
                                      ? "border-teal-600/50 focus:border-teal-500"
                                      : "border-slate-700 focus:border-teal-500"
                                  }`}
                                />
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
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Validation errors */}
                  {errors.length > 0 && (
                    <div className="rounded-lg border border-rose-900/60 bg-rose-950/30 px-3 py-2.5 space-y-1">
                      {errors.map((err, i) => (
                        <p key={i} className="text-xs text-rose-400">
                          • {err}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="space-y-2 pt-2">
                    <button
                      onClick={handleSubmit}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold py-3 transition-colors active:scale-95"
                    >
                      Haan, Submit Karo 🚀
                    </button>
                    <button
                      onClick={handleEdit}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-bold py-3 transition-colors active:scale-95"
                    >
                      Nahi, Badalna Hai ✏️
                    </button>
                  </div>
                </>
              ) : (
                <SubmittedView
                  referenceNumber={referenceNumber}
                  onDownloadJson={handleDownloadJson}
                  officialSiteUrl={officialSiteUrl}
                />
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Submitted state: confetti + reference number + download/official buttons ──
function SubmittedView({
  referenceNumber,
  onDownloadJson,
  officialSiteUrl,
}: {
  referenceNumber: string;
  onDownloadJson: () => void;
  officialSiteUrl: string;
}) {
  return (
    <div className="relative flex flex-col items-center text-center py-6 space-y-4 overflow-hidden">
      {/* Confetti burst */}
      <div className="pointer-events-none absolute inset-0">
        {Array.from({ length: 18 }).map((_, i) => {
          const emoji = CONFETTI_EMOJIS[i % CONFETTI_EMOJIS.length];
          const left = Math.random() * 100;
          const delay = Math.random() * 0.4;
          const duration = 1.4 + Math.random() * 0.8;
          return (
            <motion.span
              key={i}
              initial={{ y: -20, opacity: 0, x: `${left}%` }}
              animate={{ y: 260, opacity: [0, 1, 1, 0] }}
              transition={{ duration, delay, ease: "easeIn" }}
              className="absolute text-xl"
              style={{ left: `${left}%` }}
            >
              {emoji}
            </motion.span>
          );
        })}
      </div>

      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="relative w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center"
      >
        <PartyPopper className="w-8 h-8 text-emerald-400" />
      </motion.div>

      <div className="relative space-y-1">
        <h3 className="text-base font-extrabold text-white flex items-center gap-1.5 justify-center">
          Form submit ho gaya! <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        </h3>
        <p className="text-xs text-slate-400">Reference Number</p>
        <p className="text-lg font-mono font-bold text-teal-400 tracking-wider">
          {referenceNumber}
        </p>
      </div>

      <div className="relative w-full space-y-2 pt-2">
        <button
          onClick={onDownloadJson}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-bold py-3 transition-colors active:scale-95"
        >
          <Download className="w-4 h-4" />
          Download JSON
        </button>
        <a
          href={officialSiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold py-3 transition-colors active:scale-95"
        >
          <ExternalLink className="w-4 h-4" />
          Official Site
        </a>
      </div>
    </div>
  );
}
