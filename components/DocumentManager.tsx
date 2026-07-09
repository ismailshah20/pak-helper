"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload, FileText, Image, X, Check, AlertCircle,
  Loader2, Briefcase, Camera, GraduationCap, BookOpen, File,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface UploadedDocuments {
  resume?: File;
  photo?: File;
  certificates?: File[];
  transcript?: File;
  coverLetter?: File;
}

export interface DocumentManagerProps {
  /** Current documents */
  documents: UploadedDocuments;
  /** Called when documents change */
  onChange: (docs: UploadedDocuments) => void;
  /** Whether the manager is disabled */
  disabled?: boolean;
}

// ─── Document Type Config ─────────────────────────────────────────────────────

interface DocTypeConfig {
  key: keyof UploadedDocuments;
  label: string;
  description: string;
  icon: typeof FileText;
  accept: string;
  multiple: boolean;
  color: string;
}

const DOC_TYPES: DocTypeConfig[] = [
  {
    key: "resume",
    label: "Resume / CV",
    description: "PDF, DOC, DOCX",
    icon: Briefcase,
    accept: ".pdf,.doc,.docx",
    multiple: false,
    color: "emerald",
  },
  {
    key: "photo",
    label: "Photo",
    description: "JPG, PNG",
    icon: Camera,
    accept: "image/*",
    multiple: false,
    color: "blue",
  },
  {
    key: "coverLetter",
    label: "Cover Letter",
    description: "PDF, DOC, DOCX",
    icon: BookOpen,
    accept: ".pdf,.doc,.docx",
    multiple: false,
    color: "purple",
  },
  {
    key: "transcript",
    label: "Transcript / Marksheet",
    description: "PDF, JPG, PNG",
    icon: GraduationCap,
    accept: ".pdf,.jpg,.jpeg,.png",
    multiple: false,
    color: "amber",
  },
  {
    key: "certificates",
    label: "Certificates",
    description: "Multiple files allowed",
    icon: File,
    accept: ".pdf,.jpg,.jpeg,.png,.doc,.docx",
    multiple: true,
    color: "teal",
  },
];

// ─── File Size Limit ──────────────────────────────────────────────────────────

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// ═══════════════════════════════════════════════════════════════════════════════
// DOCUMENT MANAGER COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function DocumentManager({
  documents,
  onChange,
  disabled = false,
}: DocumentManagerProps) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Cleanup preview URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(previews).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  const getFileName = (key: keyof UploadedDocuments, file: File): string => {
    if (key === "certificates") return `Certificate - ${file.name}`;
    return file.name;
  };

  const handleFileSelect = useCallback(
    (key: keyof UploadedDocuments, multiple: boolean, fileList: FileList | null) => {
      setError(null);
      if (!fileList || fileList.length === 0) return;

      const validFiles: File[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        if (file.size > MAX_FILE_SIZE) {
          setError(`"${file.name}" is too large (max 10MB)`);
          continue;
        }
        validFiles.push(file);
      }

      if (validFiles.length === 0) return;

      // Create preview URLs for display
      const newPreviews = { ...previews };
      if (multiple) {
        // For certificates, store the actual File objects
        const existing = documents.certificates || [];
        const updated = [...existing, ...validFiles];
        onChange({ ...documents, certificates: updated });
        // Create preview for the last file
        const lastFile = validFiles[validFiles.length - 1];
        const previewKey = `certificates-${updated.length - 1}`;
        newPreviews[previewKey] = URL.createObjectURL(lastFile);
      } else {
        // For single files, replace and create preview
        const file = validFiles[0];
        const prevKey = key;
        if (previews[prevKey]) URL.revokeObjectURL(previews[prevKey]);
        newPreviews[prevKey] = URL.createObjectURL(file);
        onChange({ ...documents, [key]: file });
      }
      setPreviews(newPreviews);
    },
    [documents, onChange, previews],
  );

  const handleRemove = useCallback(
    (key: keyof UploadedDocuments, index?: number) => {
      if (key === "certificates" && index !== undefined) {
        const updated = [...(documents.certificates || [])];
        updated.splice(index, 1);
        onChange({ ...documents, certificates: updated });
      } else {
        const updated = { ...documents };
        delete updated[key];
        onChange(updated);
        // Cleanup preview
        if (previews[key]) {
          URL.revokeObjectURL(previews[key]);
          setPreviews((p) => {
            const next = { ...p };
            delete next[key];
            return next;
          });
        }
      }
    },
    [documents, onChange, previews],
  );

  // Drag event handlers
  const handleDragOver = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    setDraggingKey(key);
  };

  const handleDragLeave = () => setDraggingKey(null);

  const handleDrop = (e: React.DragEvent, key: keyof UploadedDocuments, multiple: boolean) => {
    e.preventDefault();
    setDraggingKey(null);
    handleFileSelect(key, multiple, e.dataTransfer.files);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <Upload className="w-4 h-4 text-teal-400" />
        <h3 className="text-sm font-bold text-white">Documents</h3>
      </div>

      <p className="text-[10px] text-slate-500 mb-2">
        Upload your documents — they will be automatically uploaded to the job site
      </p>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-900/60 bg-rose-950/30 px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span className="text-xs text-rose-400">{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {DOC_TYPES.map((docType) => {
          const Icon = docType.icon;
          const hasFile =
            docType.key === "certificates"
              ? (documents.certificates?.length || 0) > 0
              : !!documents[docType.key];
          const fileCount =
            docType.key === "certificates" ? documents.certificates?.length || 0 : hasFile ? 1 : 0;

          return (
            <div key={docType.key}>
              <input
                ref={(el) => { fileInputRefs.current[docType.key] = el; }}
                type="file"
                accept={docType.accept}
                multiple={docType.multiple}
                className="hidden"
                onChange={(e) => handleFileSelect(docType.key, docType.multiple, e.target.files)}
              />

              <button
                type="button"
                onClick={() => fileInputRefs.current[docType.key]?.click()}
                onDragOver={(e) => handleDragOver(e, docType.key)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, docType.key, docType.multiple)}
                disabled={disabled}
                className={`w-full text-left rounded-xl border-2 border-dashed p-3 transition-all ${
                  draggingKey === docType.key
                    ? "border-teal-500/60 bg-teal-500/10"
                    : hasFile
                    ? "border-emerald-500/40 bg-emerald-500/5"
                    : "border-slate-700 hover:border-slate-600 bg-navy-900/40"
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    hasFile
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-slate-800 text-slate-500"
                  }`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{docType.label}</p>
                    <p className="text-[9px] text-slate-500 truncate">
                      {hasFile
                        ? fileCount > 1
                          ? `${fileCount} files selected`
                          : "File selected"
                        : docType.description}
                    </p>
                  </div>
                  {hasFile ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  )}
                </div>
              </button>

              {/* Show file names when selected */}
              <AnimatePresence>
                {hasFile && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-1 space-y-1">
                      {docType.key === "certificates"
                        ? documents.certificates?.map((file, idx) => (
                            <div key={idx} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/50 border border-slate-700/50">
                              <FileText className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="text-[10px] text-slate-400 truncate flex-1">
                                {getFileName("certificates", file)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemove("certificates", idx)}
                                className="text-slate-600 hover:text-rose-400 transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))
                        : documents[docType.key] && (
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/50 border border-slate-700/50">
                              <FileText className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="text-[10px] text-slate-400 truncate flex-1">
                                {getFileName(docType.key, documents[docType.key]!)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemove(docType.key)}
                                className="text-slate-600 hover:text-rose-400 transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// FILE CONVERSION UTILITIES (exported for use in other components)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Convert a File to a base64 data URL string.
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert all files in UploadedDocuments to a serializable map keyed by field name.
 * Each value is a base64 data URL string (for single files) or array of strings (for certificates).
 */
export async function convertDocumentsToBase64(
  docs: UploadedDocuments,
): Promise<Record<string, string | string[]>> {
  const result: Record<string, string | string[]> = {};

  if (docs.resume) {
    result.resume = await fileToBase64(docs.resume);
  }
  if (docs.photo) {
    result.photo = await fileToBase64(docs.photo);
  }
  if (docs.transcript) {
    result.transcript = await fileToBase64(docs.transcript);
  }
  if (docs.coverLetter) {
    result.coverLetter = await fileToBase64(docs.coverLetter);
  }
  if (docs.certificates && docs.certificates.length > 0) {
    result.certificates = await Promise.all(docs.certificates.map(fileToBase64));
  }

  return result;
}

/**
 * Get a human-readable summary of what files are uploaded.
 */
export function getDocumentSummary(docs: UploadedDocuments): string[] {
  const parts: string[] = [];
  if (docs.resume) parts.push(`Resume: ${docs.resume.name}`);
  if (docs.photo) parts.push(`Photo: ${docs.photo.name}`);
  if (docs.coverLetter) parts.push(`Cover Letter: ${docs.coverLetter.name}`);
  if (docs.transcript) parts.push(`Transcript: ${docs.transcript.name}`);
  if (docs.certificates?.length) parts.push(`${docs.certificates.length} Certificate(s)`);
  return parts;
}

/**
 * Count total files.
 */
export function getDocumentCount(docs: UploadedDocuments): number {
  let count = 0;
  if (docs.resume) count++;
  if (docs.photo) count++;
  if (docs.transcript) count++;
  if (docs.coverLetter) count++;
  if (docs.certificates) count += docs.certificates.length;
  return count;
}
