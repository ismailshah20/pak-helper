"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, ExternalLink, PartyPopper, CheckCircle2, Sparkles, AlertCircle } from "lucide-react";
import { FormInput } from "@/components/ui/FormInput";
import { EmptyState } from "@/components/ui";
import { FormData, FormField, validateFields, getFormStatus, generateReferenceNumber, OFFICIAL_SITES, FormType } from "@/lib/formFiller";

interface FormPreviewProps { isOpen: boolean; onClose: () => void; formData: FormData | null; }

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

  useEffect(() => {
    if (formData) { setFields(formData.fields); setSubmitted(false); setReferenceNumber(""); setErrors([]); }
  }, [formData, isOpen]);

  const status = useMemo(() => getFormStatus(fields), [fields]);
  const formType = formData?.formType ?? "Unknown";
  const officialSiteUrl = formType !== "Unknown" ? OFFICIAL_SITES[formType as FormType] : "https://gov.pk";

  const handleFieldChange = (key: string, value: string) => setFields((prev) => prev.map((f) => (f.key === key ? { ...f, value } : f)));
  const handleSubmit = () => {
    const validationErrors = validateFields(fields);
    if (validationErrors.length > 0) { setErrors(validationErrors.map((e) => e.message)); return; }
    setErrors([]); setReferenceNumber(generateReferenceNumber(formType as FormType | "Unknown")); setSubmitted(true);
  };

  const handleDownloadJson = () => {
    const payload = { formType, submittedAt: new Date().toISOString(), referenceNumber: referenceNumber || undefined, fields: fields.reduce<Record<string, string>>((acc, f) => { acc[f.key] = f.value; return acc; }, {}) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url;
    a.download = `${formType.toString().toLowerCase().replace(/\s+/g, "-")}-form.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
          <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 z-50 h-dvh w-full sm:w-[480px] bg-slate-900 border-l border-slate-700/30 shadow-2xl flex flex-col">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4 border-b border-slate-700/20">
              <div>
                <h2 className="text-lg font-extrabold text-white leading-tight flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-teal-400" />Form Ready! ✅
                </h2>
                {formType !== "Unknown" && <p className="text-xs text-slate-400 mt-1">{formType} Form</p>}
              </div>
              <button onClick={onClose} className="shrink-0 w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {!submitted ? (
                <>
                  {/* Status badge */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">Status</span>
                    <span className={`text-xs font-bold px-3 py-1.5 rounded-full border ${STATUS_STYLES[status]}`}>{status}</span>
                  </div>

                  {/* Fields */}
                  <div className="space-y-3">
                    {fields.length === 0 ? (
                      <EmptyState
                        variant="empty"
                        title="No fields detected yet"
                        description="Fields will appear here when the AI detects a form on the page you're viewing."
                        size="sm"
                        className="!p-6"
                      />
                    ) : (
                      fields.map((field) => (
                        <FormInput
                          key={field.key}
                          label={field.label}
                          value={field.value}
                          onChange={(v) => handleFieldChange(field.key, v)}
                          placeholder={field.required ? "Required" : "Optional"}
                          required={field.required}
                          hint={field.fromProfile ? "Auto-filled from profile" : undefined}
                          success={field.fromProfile ? "Profile" : undefined}
                        />
                      ))
                    )}
                  </div>

                  {/* Validation errors */}
                  {errors.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/5 px-4 py-3 space-y-1"
                    >
                      {errors.map((err, i) => (
                        <p key={i} className="text-xs text-rose-400 flex items-center gap-1.5">
                          <AlertCircle className="w-3 h-3 shrink-0" />{err}
                        </p>
                      ))}
                    </motion.div>
                  )}

                  {/* Actions */}
                  <div className="space-y-2 pt-2">
                    <button onClick={handleSubmit}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold py-3.5 transition-all active:scale-95 shadow-lg shadow-teal-600/20"
                    >Yes, Submit 🚀</button>
                    <button onClick={onClose}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700/30 hover:bg-white/5 text-slate-300 text-sm font-bold py-3.5 transition-all active:scale-95"
                    >No, Let Me Edit ✏️</button>
                  </div>
                </>
              ) : (
                /* Success state */
                <div className="relative flex flex-col items-center text-center py-6 space-y-4 overflow-hidden">
                  {/* Confetti */}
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
                      Form Submitted! <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    </h3>
                    <p className="text-xs text-slate-400">Reference Number</p>
                    <p className="text-lg font-mono font-bold text-teal-400 tracking-wider">{referenceNumber}</p>
                  </div>

                  <div className="relative w-full space-y-2 pt-2">
                    <button onClick={handleDownloadJson}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700/30 hover:bg-white/5 text-slate-300 text-sm font-bold py-3.5 transition-all active:scale-95"
                    ><Download className="w-4 h-4" />Download JSON</button>
                    <a href={officialSiteUrl} target="_blank" rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold py-3.5 transition-all active:scale-95 shadow-lg shadow-teal-600/20"
                    ><ExternalLink className="w-4 h-4" />Official Site</a>
                  </div>
                </div>
              )}
            </div>
          </motion.div></>
      )}
    </AnimatePresence>
  );
}
