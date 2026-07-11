"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ExternalLink, Copy, CheckCheck, Globe, Lock, ArrowRight, LogIn, ClipboardList, Smartphone, Sparkles } from "lucide-react";
import { DataTable } from "@/components/ui";

export interface GuideField { key: string; label: string; value: string; }

interface GuideModeProps {
  fields: GuideField[];
  siteUrl: string;
  siteName: string;
  type?: "job" | "university";
  registerUrl?: string;
}

function formatFieldsAsText(fields: GuideField[]): string { return fields.filter((f) => f.value.trim()).map((f) => `${f.label}: ${f.value}`).join("\n"); }

export default function GuideMode({ fields, siteUrl, siteName, type = "job", registerUrl }: GuideModeProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(1);
  const filledFields = fields.filter((f) => f.value.trim());

  const handleCopyField = useCallback(async (key: string, value: string) => {
    try { await navigator.clipboard.writeText(value); setCopiedField(key); setTimeout(() => setCopiedField(null), 2000); }
    catch { const ta = document.createElement("textarea"); ta.value = value; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); setCopiedField(key); setTimeout(() => setCopiedField(null), 2000); }
  }, []);

  const handleCopyAll = useCallback(async () => {
    const text = formatFieldsAsText(filledFields);
    try { await navigator.clipboard.writeText(text); setCopiedAll(true); setTimeout(() => setCopiedAll(false), 2500); }
    catch { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); setCopiedAll(true); setTimeout(() => setCopiedAll(false), 2500); }
  }, [filledFields]);

  const steps = [
    {
      icon: Globe, title: `Open ${siteName}`,
      description: "Go to the original website where the form needs to be filled",
      action: (<a href={siteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold px-4 py-2.5 transition-all active:scale-95 w-full"><ExternalLink className="w-3.5 h-3.5" />Open {siteName}</a>),
    },
    {
      icon: LogIn, title: "Login / Register",
      description: type === "university" ? `Create an account or login to the ${siteName} portal` : `Sign in to ${siteName}. If you don't have an account, register first.`,
      action: registerUrl ? (<a href={registerUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-warning hover:bg-amber-500 text-white text-xs font-bold px-4 py-2.5 transition-all active:scale-95 w-full"><ExternalLink className="w-3.5 h-3.5" />Open Registration Page</a>) : null,
    },
    {
      icon: ClipboardList, title: "Copy Details",
      description: "Copy your information from below and paste it on the site",
      action: (<div className="space-y-2">
        <button onClick={handleCopyAll} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold px-4 py-2.5 transition-all active:scale-95 w-full">
          {copiedAll ? <><CheckCheck className="w-3.5 h-3.5" />All Copied! ✅</> : <><Copy className="w-3.5 h-3.5" />Copy All Fields</>}
        </button>                        <DataTable
                          data={filledFields}
                          columns={[
                            { key: "label", header: "Field", width: "w-1/3", textClass: "text-[11px] text-slate-200 font-medium truncate" },
                            { key: "value", header: "Value", render: (field) => (
                              <div className="flex items-center gap-1.5">
                                <span className="flex-1 text-[11px] text-slate-400 truncate font-mono">{field.value}</span>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleCopyField(field.key, field.value); }}
                                  className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-slate-500 hover:text-teal-400 hover:bg-teal-500/10 transition-all"
                                  title={`Copy ${field.label}`}
                                >
                                  {copiedField === field.key ? <CheckCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                </button>
                              </div>
                            ),
                          },
                        ]}
                          keyExtractor={(f) => f.key}
                          className="rounded-lg border border-white/[0.06]"
                          compact
                          emptyState={
                            <div className="px-3 py-4 text-center text-xs text-slate-500">
                              Fill in the form fields first
                            </div>
                          }
                        />
      </div>),
    },
    {
      icon: Smartphone, title: "Submit the Form",
      description: type === "university" ? "After filling all details, submit the form and note the reference number" : "Submit the application form and check for a confirmation email",
      action: null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-warning/15 border border-warning/30 flex items-center justify-center shrink-0 mt-0.5">
          <Lock className="w-4 h-4 text-warning" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-warning">🔐 Login Required — {siteName}</h3>
          <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">{type === "university" ? `You need to register/login on the ${siteName} admission portal first. Follow the steps below.` : `Login is required to apply on ${siteName}. Step-by-step guide below.`}</p>
        </div>
      </div>

      <div className="rounded-lg bg-primary/5 border border-primary/20 px-3 py-2.5 flex items-start gap-2">
        <span className="text-primary text-xs shrink-0 mt-0.5">💡</span>
        <p className="text-[11px] text-primary leading-relaxed">Your details are saved in PakHelper. Copy them from below and paste on the site. Double-check before submitting.</p>
      </div>

      <div className="space-y-0">
        {steps.map((step, idx) => {
          const StepIcon = step.icon;
          const isActive = activeStep === idx + 1;
          const isCompleted = idx + 1 < activeStep;
          const isLast = idx === steps.length - 1;
          return (
            <div key={idx} className="relative flex gap-3 pb-4 last:pb-0">
              {!isLast && (<div className={`absolute left-[17px] top-8 bottom-0 w-0.5 transition-colors duration-300 ${isCompleted ? "bg-primary/50" : "bg-[rgba(255,255,255,0.06)]"}`} />)}
              <button onClick={() => setActiveStep(idx + 1)}
                className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 border-2 transition-all duration-300 ${isCompleted ? "bg-primary/20 border-primary/50 text-primary" : isActive ? "bg-warning/20 border-warning/50 text-warning ring-2 ring-warning/20" : "bg-surface/60 border-[rgba(255,255,255,0.08)] text-[#475569] hover:border-primary/50"}`}
                title={`Step ${idx + 1}: ${step.title}`}>
                {isCompleted ? <CheckCheck className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
              </button>
              <div className="flex-1 min-w-0 pt-1.5">
                <button onClick={() => setActiveStep(idx + 1)} className="w-full text-left">
                  <h4 className={`text-xs font-bold transition-colors ${isActive ? "text-warning" : isCompleted ? "text-primary" : "text-[#CBD5E1]"}`}>Step {idx + 1}: {step.title}</h4>
                  <p className="text-[10px] text-[#475569] mt-0.5 leading-relaxed">{step.description}</p>
                </button>
                <AnimatePresence>
                  {isActive && step.action && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden mt-3">
                      {step.action}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg bg-gradient-to-br from-success/10 to-primary/5 border border-success/20 px-3 py-2.5">
        <p className="text-[10px] text-success leading-relaxed">🎯 <span className="font-semibold">Tip:</span> First open the site and login, then copy fields and paste. File uploads (photo, documents, resume) need to be added manually.</p>
      </div>
    </div>
  );
}
