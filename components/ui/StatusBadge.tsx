"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2, XCircle, AlertCircle, Clock, Loader2,
  type LucideIcon,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export type StatusType =
  | "ready"
  | "applied"
  | "interview"
  | "rejected"
  | "hired"
  | "pending"
  | "approved"
  | "draft"
  | "submitted"
  | "active"
  | "completed"
  | "failed"
  | "running"
  | "passed"
  | "warning"
  | "error"
  | "info"
  | string;

export interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

// ─── Config ──────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; icon: LucideIcon }
> = {
  ready: {
    label: "Ready",
    color: "bg-slate-500/15 text-slate-400 border-slate-500/30",
    icon: Clock,
  },
  applied: {
    label: "Applied",
    color: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    icon: CheckCircle2,
  },
  interview: {
    label: "Interview",
    color: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: AlertCircle,
  },
  rejected: {
    label: "Rejected",
    color: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    icon: XCircle,
  },
  hired: {
    label: "Hired! 🎉",
    color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: CheckCircle2,
  },
  pending: {
    label: "Pending",
    color: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: Clock,
  },
  approved: {
    label: "Approved",
    color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: CheckCircle2,
  },
  draft: {
    label: "Draft",
    color: "bg-slate-500/15 text-slate-400 border-slate-500/30",
    icon: Clock,
  },
  submitted: {
    label: "Submitted",
    color: "bg-teal-500/15 text-teal-400 border-teal-500/30",
    icon: CheckCircle2,
  },
  active: {
    label: "Active",
    color: "bg-teal-500/15 text-teal-400 border-teal-500/30",
    icon: AlertCircle,
  },
  completed: {
    label: "Completed",
    color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    color: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    icon: XCircle,
  },
  running: {
    label: "Running",
    color: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    icon: Loader2,
  },
  passed: {
    label: "Passed",
    color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: CheckCircle2,
  },
  warning: {
    label: "Warning",
    color: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: AlertCircle,
  },
  error: {
    label: "Error",
    color: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    icon: XCircle,
  },
  info: {
    label: "Info",
    color: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    icon: AlertCircle,
  },
};

// ─── Component ───────────────────────────────────────────────────────────────

export function StatusBadge({
  status,
  label,
  size = "md",
  showIcon = true,
  className = "",
}: StatusBadgeProps) {
  const config = STATUS_CONFIG[status.toLowerCase()] || {
    label: status,
    color:
      "bg-slate-500/15 text-slate-400 border-slate-500/30",
    icon: AlertCircle,
  };

  const Icon = config.icon;
  const isRunning = status.toLowerCase() === "running";

  const sizeClasses = {
    sm: "text-[9px] px-1.5 py-0.5 gap-1",
    md: "text-[10px] px-2 py-0.5 gap-1",
    lg: "text-xs px-2.5 py-1 gap-1.5",
  };

  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`inline-flex items-center font-bold border rounded-full transition-all ${sizeClasses[size]} ${config.color} ${className}`}
    >
      {showIcon && (
        <Icon
          className={`${size === "sm" ? "w-2 h-2" : size === "md" ? "w-2.5 h-2.5" : "w-3 h-3"} ${
            isRunning ? "animate-spin" : ""
          }`}
        />
      )}
      {label || config.label}
    </motion.span>
  );
}

// ─── Dot Badge (small indicator) ─────────────────────────────────────────────

export function DotBadge({
  status,
  className = "",
}: {
  status: StatusType;
  className?: string;
}) {
  const colorMap: Record<string, string> = {
    ready: "bg-slate-400",
    applied: "bg-blue-400",
    interview: "bg-amber-400",
    rejected: "bg-rose-400",
    hired: "bg-emerald-400",
    pending: "bg-amber-400",
    approved: "bg-emerald-400",
    draft: "bg-slate-400",
    submitted: "bg-teal-400",
    active: "bg-teal-400",
    completed: "bg-emerald-400",
    failed: "bg-rose-400",
    running: "bg-blue-400",
    passed: "bg-emerald-400",
    warning: "bg-amber-400",
    error: "bg-rose-400",
    info: "bg-blue-400",
  };

  const color = colorMap[status.toLowerCase()] || "bg-slate-400";

  return (
    <span
      className={`inline-block w-1.5 h-1.5 rounded-full ${color} ${className}`}
    />
  );
}
