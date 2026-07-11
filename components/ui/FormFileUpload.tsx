"use client";

import { useState, useId, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle, CheckCircle2, Upload, X, File, FileText,
  Image, Trash2, Loader2,
} from "lucide-react";
import { FormField } from "./FormField";

interface UploadedFile {
  file: File;
  id: string;
  preview?: string;
  progress: number;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}

interface FormFileUploadProps {
  label: string;
  value: UploadedFile[];
  onChange: (files: UploadedFile[]) => void;
  accept?: string;
  multiple?: boolean;
  maxSize?: number; // in MB
  maxFiles?: number;
  required?: boolean;
  error?: string;
  success?: string;
  hint?: string;
  icon?: typeof Upload;
  disabled?: boolean;
  showPreview?: boolean;
  className?: string;
  /** Enables floating-label animation (default: true) */
  floatLabel?: boolean;
  /** Simulate upload progress for demo purposes */
  simulateUpload?: boolean;
}

const FILE_ICONS: Record<string, typeof FileText> = {
  "application/pdf": FileText,
  "image/": Image,
  "text/": FileText,
};

const FILE_COLORS: Record<string, string> = {
  "application/pdf": "text-rose-400 bg-rose-500/10",
  "image/": "text-sky-400 bg-sky-500/10",
  "application/vnd.openxmlformats-officedocument": "text-blue-400 bg-blue-500/10",
  "application/msword": "text-blue-400 bg-blue-500/10",
  "text/": "text-slate-400 bg-slate-500/10",
};

function getFileIcon(file: File) {
  for (const [key, Icon] of Object.entries(FILE_ICONS)) {
    if (file.type.startsWith(key)) return Icon;
  }
  return File;
}

function getFileColor(file: File): string {
  for (const [key, cls] of Object.entries(FILE_COLORS)) {
    if (file.type.startsWith(key)) return cls;
  }
  return "text-teal-400 bg-teal-500/10";
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FormFileUpload({
  label, value, onChange, accept, multiple = true,
  maxSize = 10, maxFiles = 5, required, error: externalError,
  success, hint, icon: Icon, disabled, showPreview = true,
  className = "", floatLabel = true, simulateUpload = false,
}: FormFileUploadProps) {
  const [dragOver, setDragOver] = useState(false);
  const [focused, setFocused] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const hasError = !!externalError || !!fileError;
  const hasValue = value.length > 0;
  const isFloating = floatLabel && (focused || hasValue);

  const totalSize = useMemo(
    () => value.reduce((acc, f) => acc + f.file.size, 0),
    [value],
  );

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFileError(null);

    const newFiles: UploadedFile[] = [];
    const remaining = maxFiles - value.length;

    for (let i = 0; i < Math.min(files.length, remaining); i++) {
      const file = files[i];

      // Validate size
      if (file.size > maxSize * 1024 * 1024) {
        setFileError(`"${file.name}" exceeds ${maxSize}MB limit`);
        continue;
      }

      // Validate accept
      if (accept) {
        const acceptTypes = accept.split(",");
        const matches = acceptTypes.some((t) => {
          const trimmed = t.trim();
          if (trimmed.startsWith(".")) {
            return file.name.toLowerCase().endsWith(trimmed.toLowerCase());
          }
          if (trimmed.endsWith("/*")) {
            return file.type.startsWith(trimmed.replace("/*", "/"));
          }
          return file.type.match(new RegExp(trimmed.replace("*", ".*")));
        });
        if (!matches) {
          setFileError(`"${file.name}" type not accepted`);
          continue;
        }
      }

      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const preview =
        file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : undefined;

      newFiles.push({ file, id, preview, progress: 0, status: "pending" });
    }

    if (newFiles.length === 0 && fileError) return;

    // Add files and simulate upload progress
    const allFiles = [...value, ...newFiles];
    onChange(allFiles);

    if (simulateUpload) {
      newFiles.forEach((nf) => {
        simulateProgress(nf.id);
      });
    } else {
      // Mark as done immediately
      onChange(
        allFiles.map((f) =>
          newFiles.find((nf) => nf.id === f.id)
            ? { ...f, progress: 100, status: "done" as const }
            : f,
        ),
      );
    }

    if (inputRef.current) inputRef.current.value = "";
  };

  const fileMapRef = useRef(value);
  fileMapRef.current = value;

  const simulateProgress = (fileId: string) => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 25 + 5;
      const current = fileMapRef.current;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        onChange(
          current.map((f) =>
            f.id === fileId
              ? { ...f, progress: 100, status: "done" as const }
              : f,
          ),
        );
      } else {
        onChange(
          current.map((f) =>
            f.id === fileId
              ? { ...f, progress: Math.round(progress), status: "uploading" as const }
              : f,
          ),
        );
      }
    }, 200 + Math.random() * 300);
  };

  const removeFile = (id: string) => {
    const file = value.find((f) => f.id === id);
    if (file?.preview) URL.revokeObjectURL(file.preview);
    onChange(value.filter((f) => f.id !== id));
  };

  const clearAll = () => {
    value.forEach((f) => {
      if (f.preview) URL.revokeObjectURL(f.preview);
    });
    onChange([]);
  };

  return (
    <FormField
      label={label}
      error={externalError || (fileError || undefined)}
      success={success}
      hint={hint}
      required={required}
      className={className}
      floatLabel={floatLabel && !hasValue}
      childFocused={focused}
      childHasValue={hasValue}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!disabled) inputRef.current?.click();
          }
        }}
        className={`relative rounded-xl border-2 border-dashed cursor-pointer transition-all duration-300 ${
          dragOver
            ? "border-teal-500/60 bg-teal-500/8"
            : hasError
              ? "border-rose-500/40 bg-rose-500/5"
              : hasValue && !isFloating
                ? "border-slate-700/40 bg-transparent hover:border-slate-600/50"
                : "border-slate-700/50 bg-transparent hover:border-slate-600/70 hover:bg-white/[0.02]"
        } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
        onClick={() => {
          if (!disabled && !hasValue) inputRef.current?.click();
        }}
      >
        {/* ── Hidden file input ── */}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
          id={`${inputId}-file`}
          disabled={disabled}
        />

        {/* ── Floating label ── */}
        {floatLabel && !hasValue && (
          <motion.label
            htmlFor={`${inputId}-file`}
            className={`absolute left-0 pointer-events-none z-10 transition-all duration-200 select-none ${
              Icon ? "left-10" : "left-3.5"
            }`}
            animate={{
              top: isFloating ? "0.375rem" : "50%",
              y: isFloating ? 0 : "-50%",
              fontSize: isFloating ? "0.625rem" : "0.8125rem",
              color: hasError
                ? "#fb7185"
                : isFloating
                  ? "#14b8a6"
                  : focused
                    ? "#94a3b8"
                    : "#64748b",
              opacity: focused && !hasValue ? 1 : 0.7,
            }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {label}
            {required && <span className="text-rose-400 ml-0.5">*</span>}
          </motion.label>
        )}

        {/* ── Empty state drop zone ── */}
        {!hasValue && (
          <div className="flex flex-col items-center justify-center gap-2 p-6">
            <motion.div
              animate={{
                scale: dragOver ? 1.12 : 1,
                color: dragOver
                  ? "#14b8a6"
                  : hasError
                    ? "#fb7185"
                    : "#475569",
              }}
              transition={{ duration: 0.2 }}
            >
              {Icon ? (
                <Icon className="w-8 h-8" />
              ) : (
                <Upload className="w-8 h-8" />
              )}
            </motion.div>

            <div className="text-center">
              <p className="text-sm font-medium text-slate-300">
                {dragOver ? "Drop files here" : "Drag & drop or click to browse"}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {accept ? `Accepted: ${accept}` : "All files accepted"}
                {` • Max ${maxSize}MB`}
                {multiple ? ` • Up to ${maxFiles} files` : ""}
              </p>
            </div>
          </div>
        )}

        {/* ── Animated inner glow ── */}
        <motion.div
          className="absolute inset-0 rounded-xl pointer-events-none"
          animate={{
            boxShadow: dragOver
              ? "inset 0 0 0 2px rgba(20, 184, 166, 0.2), 0 0 30px rgba(20, 184, 166, 0.06)"
              : "inset 0 0 0 0px rgba(20, 184, 166, 0)",
          }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* ── File list ── */}
      {value.length > 0 && (
        <div className="mt-3 space-y-2">
          {/* Header */}
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1.5">
              <FileText className="w-3 h-3" />
              {value.length} file{value.length > 1 ? "s" : ""}
              {value.length > 1 && ` • ${formatFileSize(totalSize)}`}
            </span>
            {multiple && value.length > 1 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-[10px] font-semibold text-rose-400 hover:text-rose-300 transition-colors flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Clear all
              </button>
            )}
          </div>

          {/* File items */}
          <AnimatePresence>
            {value.map((file) => {
              const fileColor = getFileColor(file.file);
              const isUploading = file.status === "uploading";
              const isError = file.status === "error";
              const isDone = file.status === "done";
              const showProgress = isUploading || file.progress > 0;

              return (
                <motion.div
                  key={file.id}
                  initial={{ opacity: 0, y: -8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.95 }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-slate-700/30 group overflow-hidden relative"
                >
                  {/* Progress bar background */}
                  {showProgress && (
                    <motion.div
                      className="absolute inset-0 rounded-xl pointer-events-none"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: file.progress / 100 }}
                      style={{
                        transformOrigin: "left",
                        backgroundColor:
                          isError
                            ? "rgba(244, 63, 94, 0.08)"
                            : "rgba(20, 184, 166, 0.08)",
                      }}
                      transition={{ duration: 0.3 }}
                    />
                  )}

                  {/* File icon / preview */}
                  {showPreview && file.preview ? (
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-800 ring-1 ring-slate-700/50">
                      <img
                        src={file.preview}
                        alt={file.file.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      className={`w-10 h-10 rounded-lg ${fileColor} flex items-center justify-center shrink-0 ring-1 ring-slate-700/30`}
                    >
                      {(() => {
                        const IconComponent = getFileIcon(file.file);
                        return <IconComponent className="w-5 h-5" />;
                      })()}
                    </div>
                  )}

                  {/* File info */}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-xs font-medium text-slate-200 truncate flex items-center gap-1.5">
                      {file.file.name}
                      {isDone && (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      )}
                      {isError && (
                        <AlertCircle className="w-3 h-3 text-rose-400 shrink-0" />
                      )}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500">
                        {formatFileSize(file.file.size)}
                      </span>
                      {isUploading && (
                        <span className="text-[10px] font-medium text-teal-400">
                          {file.progress}%
                        </span>
                      )}
                      {isError && file.error && (
                        <span className="text-[10px] text-rose-400">
                          {file.error}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Uploading spinner */}
                  {isUploading && (
                    <Loader2 className="w-4 h-4 text-teal-400 animate-spin shrink-0" />
                  )}

                  {/* Remove button */}
                  <button
                    type="button"
                    onClick={() => removeFile(file.id)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all opacity-0 group-hover:opacity-100 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* Add more button */}
          {multiple && value.length < maxFiles && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed border-slate-700/50 text-xs text-slate-500 hover:text-slate-300 hover:border-slate-600/70 transition-all mt-2"
            >
              <Upload className="w-3.5 h-3.5" />
              Add more files
            </button>
          )}
        </div>
      )}
    </FormField>
  );
}
