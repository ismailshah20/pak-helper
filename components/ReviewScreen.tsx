"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, AlertCircle, X, Check, ImageIcon,
  FileText, Upload, RefreshCw, Edit3, SkipForward, Eye,
  Clock, Globe, Building2, Briefcase, Hash, Percent,
  Shield, ArrowLeft, Save, Trash2, ChevronDown, ChevronUp,
  Sparkles, AlertTriangle, Terminal,  User, FileUp,
  Layers, ExternalLink, Zap, Download,
} from "lucide-react";
import { ImageSkeleton, PulseDot } from "@/components/ui";
import type {
  ReviewSession,
  ReviewField,
  ReviewFile,
  ReviewAIGeneratedAnswer,
  AuditLogEntry,
} from "@/lib/review-engine";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface ReviewScreenProps {
  /** The review session to display */
  session: ReviewSession;
  /** Called when user approves */
  onApprove: (session: ReviewSession) => void;
  /** Called when user saves draft */
  onSaveDraft: (session: ReviewSession) => void;
  /** Called when user cancels */
  onCancel: (session: ReviewSession) => void;
  /** Called when user goes back to editing */
  onGoBack?: (session: ReviewSession) => void;
  /** Called when a field is edited */
  onEditField: (fieldName: string, newValue: string) => void;
  /** Called when a field is skipped/unskipped */
  onSkipField: (fieldName: string, skip: boolean) => void;
  /** Called when user requests AI regeneration */
  onRegenerate: (fieldName: string) => Promise<void>;
  /** Called when a file is replaced */
  onReplaceFile: (fieldName: string, filePath: string, fileName: string) => void;
  /** Whether approve action is processing */
  isProcessing?: boolean;
  /** Whether to show full-page backdrop */
  standalone?: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const CONFIDENCE_COLORS: Record<string, string> = {
  Excellent: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  High: "text-teal-400 border-teal-500/30 bg-teal-500/10",
  Medium: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  Low: "text-rose-400 border-rose-500/30 bg-rose-500/10",
};

const STATUS_CONFIG = {
  pending: { label: "Pending Review", color: "bg-amber-500/15 text-amber-400 border-amber-500/30", icon: Clock },
  approved: { label: "Approved", color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30", icon: Check },
  rejected: { label: "Cancelled", color: "bg-rose-500/15 text-rose-400 border-rose-500/30", icon: X },
  draft: { label: "Draft", color: "bg-slate-500/15 text-slate-400 border-slate-500/30", icon: Save },
  submitted: { label: "Submitted", color: "bg-teal-500/15 text-teal-400 border-teal-500/30", icon: ExternalLink },
};

// ═══════════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

/** Header section with org, title, status badge, and URL */
function ReviewHeader({ session }: { session: ReviewSession }) {
  const StatusIcon = STATUS_CONFIG[session.status].icon;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 via-navy-900/60 to-navy-900/40 p-5 sm:p-6 shadow-lg">
      {/* Glass effect */}
      <div className="absolute inset-0 bg-gradient-to-br from-teal-500/5 to-emerald-500/5 pointer-events-none" />
      <div className="absolute top-0 right-0 w-48 h-48 bg-teal-500/5 rounded-full blur-3xl" />

      <div className="relative z-10">
        {/* Status badge */}
        <div className="flex items-center justify-between mb-4">
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold border ${STATUS_CONFIG[session.status].color}`}>
            <StatusIcon className="w-3 h-3" />
            {STATUS_CONFIG[session.status].label}
          </div>
          <span className="text-[10px] font-mono text-slate-600">{session.id}</span>
        </div>

        {/* Title and org */}
        <h1 className="text-xl sm:text-2xl font-extrabold text-white leading-tight mb-2">
          {session.opportunityTitle}
        </h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <Building2 className="w-3 h-3 text-teal-400" />
            {session.organization || "Unknown"}
          </span>
          <span className="flex items-center gap-1.5">
            <Globe className="w-3 h-3 text-teal-400" />
            <a href={session.url} target="_blank" rel="noopener noreferrer" className="hover:text-teal-300 transition-colors truncate max-w-[240px]">
              {session.url.replace(/^https?:\/\//, "")}
            </a>
          </span>
          {session.pageTitle && (
            <span className="flex items-center gap-1.5">
              <FileText className="w-3 h-3 text-teal-400" />
              <span className="truncate max-w-[200px]">{session.pageTitle}</span>
            </span>
          )}
        </div>

        {/* Form summary */}
        <div className="mt-4 flex flex-wrap gap-2">
          {session.formSummary.split(" | ").map((part, i) => (
            <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/50 border border-slate-700/50 text-[10px] font-semibold text-slate-300">
              {part}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Confidence ring display */
function ConfidenceGauge({ confidence }: { confidence: ReviewSession["confidence"] }) {
  const percent = confidence.overall;
  const circumference = 2 * Math.PI * 28;
  const offset = circumference - (percent / 100) * circumference;

  const color = percent >= 85 ? "#34D399" : percent >= 65 ? "#14B8A6" : percent >= 40 ? "#FBBF24" : "#F87171";

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-800/80 bg-navy-900/40">
      <div className="relative shrink-0">
        <svg width="72" height="72" className="transform -rotate-90">
          <circle cx="36" cy="36" r="28" fill="none" stroke="#1E293B" strokeWidth="5" />
          <circle
            cx="36" cy="36" r="28"
            fill="none"
            stroke={color}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-extrabold text-white">{percent}%</span>
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${CONFIDENCE_COLORS[confidence.label] || "text-slate-400 border-slate-600 bg-slate-800"}`}>
            {confidence.label}
          </span>
          <span className="text-[10px] text-slate-500">Confidence</span>
        </div>
        <div className="space-y-1">
          {[
            { label: "Profile", value: confidence.profileMatchScore },
            { label: "AI", value: confidence.aiGenerationScore },
            { label: "Files", value: confidence.fileUploadScore },
            { label: "Validation", value: confidence.validationScore },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-500/60 rounded-full transition-all duration-500"
                  style={{ width: `${item.value}%` }}
                />
              </div>
              <span className="text-[9px] font-mono text-slate-500 w-8 text-right">{item.value}%</span>
              <span className="text-[9px] text-slate-600 w-10">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Validation summary bar */
function ValidationBar({ validation }: { validation: ReviewSession["validation"] }) {
  const total = validation.totalFields || 1;
  const passedWidth = (validation.passed / total) * 100;
  const warningWidth = (validation.warnings / total) * 100;
  const errorWidth = (validation.errors / total) * 100;

  return (
    <div className="p-4 rounded-xl border border-slate-800/80 bg-navy-900/40">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal-400" />
          <span className="text-xs font-bold text-white">Validation</span>
        </div>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
          validation.status === "passed" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" :
          validation.status === "warnings" ? "text-amber-400 border-amber-500/30 bg-amber-500/10" :
          "text-rose-400 border-rose-500/30 bg-rose-500/10"
        }`}>
          {validation.status === "passed" ? "✅ Passed" : validation.status === "warnings" ? "⚠️ Warnings" : "❌ Errors"}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-slate-800 rounded-full overflow-hidden flex">
        {validation.passed > 0 && (
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${passedWidth}%` }} />
        )}
        {validation.warnings > 0 && (
          <div className="h-full bg-amber-500 transition-all" style={{ width: `${warningWidth}%` }} />
        )}
        {validation.errors > 0 && (
          <div className="h-full bg-rose-500 transition-all" style={{ width: `${errorWidth}%` }} />
        )}
      </div>

      <div className="flex items-center gap-4 mt-2 text-[10px]">
        <span className="flex items-center gap-1 text-emerald-400"><Check className="w-2.5 h-2.5" /> {validation.passed} valid</span>
        {validation.warnings > 0 && <span className="flex items-center gap-1 text-amber-400"><AlertTriangle className="w-2.5 h-2.5" /> {validation.warnings} warnings</span>}
        {validation.errors > 0 && <span className="flex items-center gap-1 text-rose-400"><X className="w-2.5 h-2.5" /> {validation.errors} errors</span>}
      </div>
    </div>
  );
}

/** Single field row with edit capability */
function FieldRow({
  field,
  onEdit,
  onSkip,
  onRegenerate,
}: {
  field: ReviewField;
  onEdit: (name: string, value: string) => void;
  onSkip: (name: string, skip: boolean) => void;
  onRegenerate?: (name: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(field.value);
  const [expanded, setExpanded] = useState(false);

  const handleSave = () => {
    onEdit(field.name, editValue);
    setIsEditing(false);
  };

  const isFilled = field.value.trim().length > 0;
  const isAI = field.method === "ai";

  // Determine border/background styling
  let borderClass = "border-slate-800/60";
  let indicatorClass = "";

  if (field.validationStatus === "error") {
    borderClass = "border-rose-800/60";
    indicatorClass = "bg-rose-500/10 border-l-rose-500";
  } else if (field.validationStatus === "warning") {
    borderClass = "border-amber-800/60";
    indicatorClass = "bg-amber-500/10 border-l-amber-500";
  } else if (isAI) {
    indicatorClass = "bg-teal-500/10 border-l-teal-500";
  } else if (isFilled) {
    indicatorClass = "bg-emerald-500/10 border-l-emerald-500";
  }

  if (field.skipped) {
    indicatorClass = "bg-slate-800/40 border-l-slate-600 opacity-50";
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-xl border ${borderClass} ${indicatorClass} bg-navy-900/40 hover:border-slate-700/80 transition-all duration-300`}
    >
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          {/* Field info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-white truncate">{field.label}</span>
              {isAI && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-teal-500/15 text-teal-400 border border-teal-500/30">
                  <Sparkles className="w-2.5 h-2.5" /> AI
                </span>
              )}
              {field.method === "profile" && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <User className="w-2.5 h-2.5" /> Profile
                </span>
              )}
              {field.edited && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  <Edit3 className="w-2.5 h-2.5" /> Edited
                </span>
              )}
              {field.skipped && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-500/15 text-slate-400 border border-slate-500/30">
                  <SkipForward className="w-2.5 h-2.5" /> Skipped
                </span>
              )}
              {field.required && (
                <span className="text-[9px] text-rose-400 font-bold">*Required</span>
              )}
            </div>
            <p className="text-[10px] text-slate-600 mt-0.5 font-mono">{field.name}</p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 shrink-0">
            {!field.skipped && (
              <>
                <button
                  type="button"
                  onClick={() => { setIsEditing(!isEditing); setEditValue(field.value); }}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-400 hover:bg-slate-800 transition-all"
                  title="Edit field"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                {isAI && onRegenerate && (
                  <button
                    type="button"
                    onClick={() => onRegenerate(field.name)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 hover:text-purple-400 hover:bg-slate-800 transition-all"
                    title="Regenerate AI answer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={() => onSkip(field.name, !field.skipped)}
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
                field.skipped ? "text-amber-400 bg-slate-800" : "text-slate-500 hover:text-amber-400 hover:bg-slate-800"
              }`}
              title={field.skipped ? "Un-skip field" : "Skip field"}
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Field value */}
        {!field.skipped && (
          <div className="mt-2">
            {isEditing ? (
              <div className="space-y-2">
                {field.type === "textarea" || field.value.length > 80 ? (
                  <textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="w-full bg-slate-900/80 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono resize-y min-h-[60px] focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30 transition-all"
                    autoFocus
                  />
                ) : (
                  <input
                    type={field.type === "email" ? "email" : field.type === "tel" ? "tel" : field.type === "number" ? "number" : "text"}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="w-full bg-slate-900/80 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30 transition-all"
                    autoFocus
                  />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSave}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-[10px] font-bold text-white hover:bg-teal-500 transition-all"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:bg-slate-800 transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`text-xs font-mono ${field.value ? "text-slate-200" : "text-slate-500 italic"} truncate`}
                title={field.value}
              >
                {field.value || (field.required ? "⚠️ Required — empty" : "— Empty (optional)")}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Validation message */}
      {field.validationMessage && field.validationMessage !== "Valid" && (
        <div className={`px-4 py-1.5 border-t border-slate-800/60 text-[10px] flex items-center gap-1.5 ${
          field.validationStatus === "error" ? "text-rose-400 bg-rose-500/5" : "text-amber-400 bg-amber-500/5"
        }`}>
          {field.validationStatus === "error" ? <AlertCircle className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
          {field.validationMessage}
        </div>
      )}
    </motion.div>
  );
}

/** AI-generated answers section */
function AIAnswersSection({
  answers,
  onRegenerate,
  onEditField,
}: {
  answers: ReviewAIGeneratedAnswer[];
  onRegenerate: (fieldName: string) => void;
  onEditField: (fieldName: string, value: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  if (answers.length === 0) return null;

  const handleRegenerate = async (fieldName: string) => {
    setLoadingId(fieldName);
    await onRegenerate(fieldName);
    setLoadingId(null);
  };

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="w-4 h-4 text-purple-400" />
        <h3 className="text-sm font-bold text-white">AI-Generated Answers</h3>
        <span className="text-[10px] text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded-full">{answers.length}</span>
      </div>

      <div className="space-y-2">
        {answers.map((answer) => (
          <motion.div
            key={answer.fieldName}
            layout
            className="rounded-xl border border-slate-800/60 bg-navy-900/40 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setExpandedId(expandedId === answer.fieldName ? null : answer.fieldName)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800/30 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                <span className="text-sm font-bold text-white">{answer.fieldName}</span>
                {answer.regenerated && (
                  <span className="text-[9px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                    Regenerated ({answer.regenerationCount})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  answer.confidence >= 0.8 ? "text-emerald-400 bg-emerald-500/10" :
                  answer.confidence >= 0.6 ? "text-teal-400 bg-teal-500/10" :
                  "text-amber-400 bg-amber-500/10"
                }`}>
                  {Math.round(answer.confidence * 100)}%
                </span>
                {expandedId === answer.fieldName ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
              </div>
            </button>

            <AnimatePresence>
              {expandedId === answer.fieldName && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-3 space-y-2">
                    <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-800/60">
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{answer.content}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRegenerate(answer.fieldName)}
                        disabled={loadingId === answer.fieldName}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 border border-purple-500/30 text-[10px] font-bold text-purple-400 hover:bg-purple-600/30 transition-all disabled:opacity-50"
                      >
                    {loadingId === answer.fieldName ? (
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}>
                        <RefreshCw className="w-3 h-3" />
                      </motion.div>
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    Regenerate
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/** Files section with replace capability */
function FilesSection({
  files,
  onReplaceFile,
}: {
  files: ReviewFile[];
  onReplaceFile: (fieldName: string, filePath: string, fileName: string) => void;
}) {
  const [replacingField, setReplacingField] = useState<string | null>(null);

  if (files.length === 0) return null;

  const handleFilePick = (fieldName: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Create an object URL for the file path
      const objectUrl = URL.createObjectURL(file);
      onReplaceFile(fieldName, objectUrl, file.name);
    }
    setReplacingField(null);
    // Reset the input so the same file can be picked again
    e.target.value = "";
  };

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <FileUp className="w-4 h-4 text-teal-400" />
        <h3 className="text-sm font-bold text-white">Uploaded Documents</h3>
        <span className="text-[10px] text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded-full">{files.filter((f) => f.success).length}/{files.length}</span>
      </div>

      {/* Hidden file inputs */}
      {files.map((file) => (
        <input
          key={`input-${file.fieldName}`}
          type="file"
          id={`file-replace-${file.fieldName}`}
          className="hidden"
          onChange={(e) => handleFilePick(file.fieldName, e)}
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
        />
      ))}

      <div className="space-y-2">
        {files.map((file) => (
          <div
            key={file.fieldName}
            className={`flex items-center gap-3 rounded-xl border p-3 ${
              file.success ? "border-emerald-800/40 bg-emerald-950/20" : "border-rose-800/40 bg-rose-950/20"
            }`}
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              file.success ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
            }`}>
              <FileText className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {file.replaced ? file.newFileName : file.originalName}
              </p>
              <p className="text-[10px] text-slate-500">
                {file.fieldName} {file.replaced && <span className="text-amber-400">(replaced)</span>}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => document.getElementById(`file-replace-${file.fieldName}`)?.click()}
                className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-teal-400 hover:border-teal-600/50 hover:bg-slate-800 transition-all"
                title="Replace file"
              >
                <Upload className="w-3 h-3" />
              </button>
              {file.success ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <X className="w-4 h-4 text-rose-400" />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Timeline section */
function TimelineSection({ auditLog }: { auditLog: AuditLogEntry[] }) {
  if (auditLog.length === 0) return null;

  const getActionColor = (action: string) => {
    if (action === "approve" || action === "submit") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
    if (action === "reject" || action === "field_skip") return "border-rose-500/30 bg-rose-500/10 text-rose-400";
    if (action === "field_edit") return "border-amber-500/30 bg-amber-500/10 text-amber-400";
    if (action === "ai_regenerate") return "border-purple-500/30 bg-purple-500/10 text-purple-400";
    if (action === "file_replace") return "border-teal-500/30 bg-teal-500/10 text-teal-400";
    if (action === "save_draft") return "border-blue-500/30 bg-blue-500/10 text-blue-400";
    return "border-slate-500/30 bg-slate-500/10 text-slate-400";
  };

  const getActionIcon = (action: string) => {
    if (action === "approve" || action === "submit") return Check;
    if (action === "reject") return X;
    if (action === "field_edit") return Edit3;
    if (action === "ai_regenerate") return RefreshCw;
    if (action === "file_replace") return Upload;
    if (action === "save_draft") return Save;
    if (action === "field_skip") return SkipForward;
    return Eye;
  };

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="w-4 h-4 text-teal-400" />
        <h3 className="text-sm font-bold text-white">Activity Timeline</h3>
        <span className="text-[10px] text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded-full">{auditLog.length}</span>
      </div>

      <div className="relative">
        {auditLog.slice(-10).reverse().map((entry, idx) => {
          const Icon = getActionIcon(entry.action);
          const isLast = idx === Math.min(auditLog.length - 1, 9);
          return (
            <div key={entry.id} className="relative flex gap-3 pb-4 last:pb-0">
              {!isLast && <div className="absolute left-[13px] top-6 bottom-0 w-px bg-slate-800" />}
              <div className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${getActionColor(entry.action)}`}>
                <Icon className="w-3 h-3" />
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-xs text-slate-300">{entry.details}</p>
                <p className="text-[9px] text-slate-600 mt-0.5">
                  {new Date(entry.timestamp).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Screenshot section */
function ScreenshotSection({ screenshots }: { screenshots: string[] }) {
  const [loaded, setLoaded] = useState<Record<number, boolean>>({});
  const [errors, setErrors] = useState<Record<number, boolean>>({});

  if (screenshots.length === 0) return null;

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <ImageIcon className="w-4 h-4 text-teal-400" />
        <h3 className="text-sm font-bold text-white">Screenshots</h3>
        <span className="text-[10px] text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded-full">{screenshots.length}</span>
      </div>

      <div className="space-y-3">
        {screenshots.map((path, i) => (
          <div key={i} className="rounded-xl overflow-hidden border border-slate-800 bg-navy-900">
            {errors[i] ? (
              <div className="flex flex-col items-center justify-center h-40 bg-navy-900 text-slate-500 gap-2">
                <ImageIcon className="w-8 h-8 text-slate-600" />
                <span className="text-xs">Screenshot unavailable</span>
              </div>
            ) : (
              <div className="relative">
                {!loaded[i] && (
                  <ImageSkeleton aspectRatio="4/3" label="Loading screenshot..." />
                )}
                <img
                  src={`/api/screenshots?path=${encodeURIComponent(path)}`}
                  alt={`Screenshot ${i + 1}`}
                  className={`w-full object-contain max-h-64 bg-navy-900 ${loaded[i] ? "block" : "hidden"}`}
                  onLoad={() => setLoaded((p) => ({ ...p, [i]: true }))}
                  onError={() => setErrors((p) => ({ ...p, [i]: true }))}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** User profile preview */
function ProfilePreview({ profile }: { profile: ReviewSession["userProfile"] }) {
  const keys = Object.entries(profile).filter(([, v]) => v);
  if (keys.length === 0) return null;

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <User className="w-4 h-4 text-teal-400" />
        <h3 className="text-sm font-bold text-white">User Profile Used</h3>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {keys.map(([key, value]) => (
          <div key={key} className="flex items-center gap-2 rounded-lg bg-slate-800/40 px-3 py-2 border border-slate-700/50">
            <span className="text-[10px] font-semibold text-slate-500 capitalize">{key}</span>
            <span className="text-xs text-slate-200 truncate font-mono">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Final summary display */
function FinalSummary({ summary }: { summary: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-emerald-800/40 bg-gradient-to-br from-emerald-950/40 to-navy-900/40 p-5 sm:p-6 shadow-lg shadow-emerald-600/10"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">Final Summary</h3>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-teal-400 hover:border-teal-600/50 transition-all"
        >
          {copied ? (
            <><Check className="w-3 h-3" /> Copied</>
          ) : (
            <><FileText className="w-3 h-3" /> Copy</>
          )}
        </button>
      </div>
      <pre className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap font-mono bg-navy-900/60 rounded-xl p-4 border border-slate-800/60 max-h-[400px] overflow-y-auto">
        {summary}
      </pre>
    </motion.div>
  );
}

/** Bottom action bar */
function ActionBar({
  session,
  onApprove,
  onSaveDraft,
  onCancel,
  onGoBack,
  isProcessing,
}: {
  session: ReviewSession;
  onApprove: () => void;
  onSaveDraft: () => void;
  onCancel: () => void;
  onGoBack?: () => void;
  isProcessing: boolean;
}) {
  const canApprove = session.status === "pending" || session.status === "draft";
  const canGoBack = session.status !== "pending" && session.status !== "draft";

  return (
    <div className="sticky bottom-0 z-20 mt-6 rounded-2xl border border-slate-800/80 bg-navy-950/90 backdrop-blur-xl p-4 shadow-2xl">
      <div className="flex items-center flex-wrap gap-3">
        {/* Left side actions */}
        <div className="flex items-center gap-2">
          {canGoBack && onGoBack && (
            <button
              type="button"
              onClick={onGoBack}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-800 transition-all active:scale-95 disabled:opacity-30"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Go Back
            </button>
          )}
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Right side actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-rose-400 transition-all active:scale-95 disabled:opacity-30"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>

          {canApprove && (
            <>
              <button
                type="button"
                onClick={onSaveDraft}
                disabled={isProcessing}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-amber-400 transition-all active:scale-95 disabled:opacity-30"
              >
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </button>

              <button
                type="button"
                onClick={onApprove}
                disabled={isProcessing}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-xs font-bold text-white hover:from-emerald-500 hover:to-teal-500 transition-all active:scale-95 disabled:opacity-50 shadow-lg shadow-emerald-600/25"
              >
                {isProcessing ? (
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}>
                    <Check className="w-3.5 h-3.5" />
                  </motion.div>
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Approve &amp; Submit
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN REVIEW SCREEN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function ReviewScreen({
  session,
  onApprove,
  onSaveDraft,
  onCancel,
  onGoBack,
  onEditField,
  onSkipField,
  onRegenerate,
  onReplaceFile,
  isProcessing = false,
  standalone = true,
}: ReviewScreenProps) {
  const [activeTab, setActiveTab] = useState<"fields" | "ai" | "files" | "activity">("fields");

  // Count by category
  const filledCount = session.fields.filter((f) => f.value.trim().length > 0 && !f.skipped).length;
  const aiCount = session.aiAnswers.length;
  const missingCount = session.fields.filter((f) => f.value.trim().length === 0 && !f.skipped).length;
  const errorCount = session.validation.errors;
  const warningCount = session.validation.warnings;

  const content = (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <ReviewHeader session={session} />

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-800/80 bg-navy-900/40 p-3 text-center">
          <p className="text-lg font-extrabold text-emerald-400">{filledCount}</p>
          <p className="text-[10px] text-slate-500 font-medium">Filled ✅</p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-navy-900/40 p-3 text-center">
          <p className="text-lg font-extrabold text-purple-400">{aiCount}</p>
          <p className="text-[10px] text-slate-500 font-medium">AI Generated 🟡</p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-navy-900/40 p-3 text-center">
          <p className="text-lg font-extrabold text-amber-400">{missingCount}</p>
          <p className="text-[10px] text-slate-500 font-medium">Missing ❌</p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-navy-900/40 p-3 text-center">
          <p className="text-lg font-extrabold text-rose-400">{errorCount + warningCount}</p>
          <p className="text-[10px] text-slate-500 font-medium">Warnings ⚠️</p>
        </div>
      </div>

      {/* Confidence + Validation */}
      <div className="grid sm:grid-cols-2 gap-3">
        <ConfidenceGauge confidence={session.confidence} />
        <ValidationBar validation={session.validation} />
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1.5 border border-slate-800/80 rounded-xl p-1 bg-navy-900/60 overflow-x-auto scrollbar-none">
        {[
          { id: "fields" as const, label: "Fields", icon: Layers, count: session.fields.length },
          { id: "ai" as const, label: "AI Answers", icon: Sparkles, count: aiCount },
          { id: "files" as const, label: "Files", icon: FileText, count: session.files.length },
          { id: "activity" as const, label: "Activity", icon: Terminal, count: session.auditLog.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? "bg-teal-600 text-white shadow-lg shadow-teal-600/25"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${
                isActive ? "bg-white/15" : "bg-slate-800"
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <AnimatePresence mode="wait">
        {activeTab === "fields" && (
          <motion.div
            key="fields"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            {session.fields.length === 0 ? (
              <div className="rounded-xl border border-slate-800/60 bg-navy-900/40 p-8 text-center">
                <Layers className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-500">No fields to review</p>
              </div>
            ) : (
              session.fields.map((field) => (
                <FieldRow
                  key={field.name}
                  field={field}
                  onEdit={onEditField}
                  onSkip={onSkipField}
                  onRegenerate={field.method === "ai" ? onRegenerate : undefined}
                />
              ))
            )}
          </motion.div>
        )}

        {activeTab === "ai" && (
          <motion.div
            key="ai"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <AIAnswersSection
              answers={session.aiAnswers}
              onRegenerate={onRegenerate}
              onEditField={onEditField}
            />
          </motion.div>
        )}

        {activeTab === "files" && (
          <motion.div
            key="files"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <FilesSection files={session.files} onReplaceFile={onReplaceFile} />
            <ScreenshotSection screenshots={session.screenshots} />
            <ProfilePreview profile={session.userProfile} />
          </motion.div>
        )}

        {activeTab === "activity" && (
          <motion.div
            key="activity"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <TimelineSection auditLog={session.auditLog} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Final summary (shown after approval) */}
      {session.finalSummary && (
        <FinalSummary summary={session.finalSummary} />
      )}

      {/* Action bar */}
      <ActionBar
        session={session}
        onApprove={() => onApprove(session)}
        onSaveDraft={() => onSaveDraft(session)}
        onCancel={() => onCancel(session)}
        onGoBack={onGoBack ? () => onGoBack(session) : undefined}
        isProcessing={isProcessing}
      />
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-dvh bg-navy-950 py-6 px-4 sm:px-6 lg:px-8">
        {content}
      </div>
    );
  }

  return content;
}
