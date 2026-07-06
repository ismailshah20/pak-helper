"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ExternalLink, Copy, CheckCheck, Globe, Lock,
  ArrowRight, LogIn, ClipboardList, Smartphone,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────
export interface GuideField {
  key: string;
  label: string;
  value: string;
}

interface GuideModeProps {
  /** Form fields the user has filled */
  fields: GuideField[];
  /** URL of the external site to open */
  siteUrl: string;
  /** Name of the site (e.g. "LinkedIn", "Rozee.pk", "FAST NUCES") */
  siteName: string;
  /** Optional: Type of guide (job or university) */
  type?: "job" | "university";
  /** Optional: Registration/Login URL (different from apply form URL) */
  registerUrl?: string;
}

// ─── Helper: Format fields as key-value text block ──────────────────────────
function formatFieldsAsText(fields: GuideField[]): string {
  return fields
    .filter((f) => f.value.trim())
    .map((f) => `${f.label}: ${f.value}`)
    .join("\n");
}

// ─── Guide Mode Component ────────────────────────────────────────────────────
export default function GuideMode({
  fields,
  siteUrl,
  siteName,
  type = "job",
  registerUrl,
}: GuideModeProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(1);

  const filledFields = fields.filter((f) => f.value.trim());

  // ── Copy single field ──────────────────────────────────────────────────────
  const handleCopyField = useCallback(async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    }
  }, []);

  // ── Copy all fields ───────────────────────────────────────────────────────
  const handleCopyAll = useCallback(async () => {
    const text = formatFieldsAsText(filledFields);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2500);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2500);
    }
  }, [filledFields]);

  // ── Steps ─────────────────────────────────────────────────────────────────
  const steps = [
    {
      icon: Globe,
      title: `${siteName} kholo`,
      description: "Original website par jayen jahan form fill karna hai",
      action: (
        <a
          href={siteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold px-4 py-2.5 transition-all active:scale-95 w-full"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {siteName} Kholen
        </a>
      ),
    },
    {
      icon: LogIn,
      title: "Login / Register karein",
      description:
        type === "university"
          ? `${siteName} portal par pehle account banayein (Sign Up) ya login karein`
          : `${siteName} par sign in karein. Agar account nahi hai to pehle register karein`,
      action: registerUrl ? (
        <a
          href={registerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold px-4 py-2.5 transition-all active:scale-95 w-full"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Register Page Kholen
        </a>
      ) : null,
    },
    {
      icon: ClipboardList,
      title: "Details copy karein",
      description: "Apni information neeche se copy karein aur site par paste karein",
      action: (
        <div className="space-y-2">
          <button
            onClick={handleCopyAll}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold px-4 py-2.5 transition-all active:scale-95 w-full"
          >
            {copiedAll ? (
              <>
                <CheckCheck className="w-3.5 h-3.5" />
                Sab Copy Ho Gaya! ✅
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Sab Fields Copy Karein
              </>
            )}
          </button>

          {/* Fields table */}
          <div className="rounded-lg border border-slate-700 overflow-hidden">
            <div className="grid grid-cols-2 bg-slate-900/70 text-[10px] font-bold uppercase tracking-wide text-slate-400 px-3 py-1.5">
              <span>Field</span>
              <span>Value</span>
            </div>
            <div className="divide-y divide-slate-700">
              {filledFields.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-500">
                  Pehle form fields fill karein
                </div>
              ) : (
                filledFields.map((field) => (
                  <div
                    key={field.key}
                    className="grid grid-cols-2 items-center px-3 py-2 gap-2"
                  >
                    <span className="text-[11px] text-slate-300 font-medium truncate">
                      {field.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="flex-1 text-[11px] text-slate-400 truncate font-mono">
                        {field.value}
                      </span>
                      <button
                        onClick={() => handleCopyField(field.key, field.value)}
                        className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-slate-500 hover:text-teal-400 hover:bg-teal-500/10 transition-all"
                        title={`Copy ${field.label}`}
                      >
                        {copiedField === field.key ? (
                          <CheckCheck className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      icon: Smartphone,
      title: "Form submit karein",
      description:
        type === "university"
          ? "Saari details fill karne ke baad form submit karein aur reference note karein"
          : "Application form submit karein aur confirmation email check karein",
      action: null,
    },
  ];

  return (
    <div className="space-y-4">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
          <Lock className="w-4 h-4 text-amber-400" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-amber-300">
            🔐 Login Required — {siteName}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            {type === "university"
              ? `${siteName} admission portal par pehle register/login karna zaroori hai. Neeche diye gaye steps follow karein.`
              : `${siteName} par apply karne ke liye login chahiye. Step-by-step guide neeche hai.`}
          </p>
        </div>
      </div>

      {/* ── Info box ────────────────────────────────────────────────────── */}
      <div className="rounded-lg bg-teal-500/8 border border-teal-500/20 px-3 py-2.5 flex items-start gap-2">
        <span className="text-teal-400 text-xs shrink-0 mt-0.5">💡</span>
        <p className="text-[11px] text-teal-300 leading-relaxed">
          Aapki details PakHelper mein save hain. Neeche se copy karein aur site par paste karein. 
          Koi field chhut gaya to dubara check kar lena.
        </p>
      </div>

      {/* ── Steps ───────────────────────────────────────────────────────── */}
      <div className="space-y-0">
        {steps.map((step, idx) => {
          const StepIcon = step.icon;
          const isActive = activeStep === idx + 1;
          const isCompleted = idx + 1 < activeStep;
          const isLast = idx === steps.length - 1;

          return (
            <div key={idx} className="relative flex gap-3 pb-4 last:pb-0">
              {/* Timeline line */}
              {!isLast && (
                <div
                  className={`absolute left-[17px] top-8 bottom-0 w-0.5 transition-colors duration-300 ${
                    isCompleted ? "bg-teal-500/50" : "bg-slate-800"
                  }`}
                />
              )}

              {/* Step circle */}
              <button
                onClick={() => setActiveStep(idx + 1)}
                className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 border-2 transition-all duration-300 ${
                  isCompleted
                    ? "bg-teal-500/20 border-teal-500/50 text-teal-400"
                    : isActive
                    ? "bg-amber-500/20 border-amber-500/50 text-amber-400 ring-2 ring-amber-500/20"
                    : "bg-slate-800/60 border-slate-700 text-slate-500 hover:border-teal-600/50"
                }`}
                title={`Step ${idx + 1}: ${step.title}`}
              >
                {isCompleted ? (
                  <CheckCheck className="w-4 h-4" />
                ) : (
                  <StepIcon className="w-4 h-4" />
                )}
              </button>

              {/* Step content */}
              <div className="flex-1 min-w-0 pt-1.5">
                <button
                  onClick={() => setActiveStep(idx + 1)}
                  className="w-full text-left"
                >
                  <h4
                    className={`text-xs font-bold transition-colors ${
                      isActive
                        ? "text-amber-300"
                        : isCompleted
                        ? "text-teal-400"
                        : "text-slate-300"
                    }`}
                  >
                    Step {idx + 1}: {step.title}
                  </h4>
                  <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
                    {step.description}
                  </p>
                </button>

                {/* Step action */}
                <AnimatePresence>
                  {isActive && step.action && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                      className="overflow-hidden mt-3"
                    >
                      {step.action}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Completion Tip ───────────────────────────────────────────────── */}
      <div className="rounded-lg bg-gradient-to-br from-emerald-600/10 to-teal-600/5 border border-emerald-500/20 px-3 py-2.5">
        <p className="text-[10px] text-emerald-300 leading-relaxed">
          🎯 <span className="font-semibold">Tip:</span> Pehle site khol kar login karein, 
          phir fields copy karein aur paste karein. File uploads (photo, documents, resume) 
          manually add karni hongi.
        </p>
      </div>
    </div>
  );
}
