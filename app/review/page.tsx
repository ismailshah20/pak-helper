/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * /review — PakHelper Human Approval & Review Center
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Phase 8: Human Approval & Review Center
 *
 * Shows all pending/draft/completed review sessions.
 * Users can click into a review to see full details, edit fields,
 * regenerate AI answers, approve, save draft, or cancel.
 * ═══════════════════════════════════════════════════════════════════════════════
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText, Check, X, Clock, Save, ExternalLink,
  ArrowLeft, Loader2, Search,
  ChevronRight,
} from "lucide-react";
import ReviewScreen from "@/components/ReviewScreen";
import {
  getReviews,
  approveReview,
  saveDraft,
  cancelReview,
  goBack,
  editField,
  skipField,
  regenerateAIAnswer,
  replaceFile,
} from "@/lib/review-engine";
import type { ReviewSession } from "@/lib/review-engine";

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function getTimeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Abhi";
  if (mins < 60) return `${mins} min pehle`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ghante pehle`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} din pehle`;
  return `${Math.floor(days / 30)} mahine pehle`;
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  draft: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  rejected: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  submitted: "bg-teal-500/15 text-teal-400 border-teal-500/30",
};

const STATUS_ICONS: Record<string, typeof Clock> = {
  pending: Clock,
  approved: Check,
  draft: Save,
  rejected: X,
  submitted: ExternalLink,
};

// ═══════════════════════════════════════════════════════════════════════════════
// REVIEW LIST ITEM
// ═══════════════════════════════════════════════════════════════════════════════

function ReviewListItem({
  session,
  onClick,
}: {
  session: ReviewSession;
  onClick: () => void;
}) {
  const StatusIcon = STATUS_ICONS[session.status] || Clock;
  const filled = session.fields.filter((f) => f.value.trim().length > 0 && !f.skipped).length;
  const missing = session.fields.filter((f) => f.value.trim().length === 0 && !f.skipped).length;

  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      className="w-full text-left rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-5 hover:border-teal-600/30 transition-all duration-300 group"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <h3 className="text-sm font-bold text-white truncate group-hover:text-teal-300 transition-colors">
              {session.opportunityTitle}
            </h3>
            <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${STATUS_STYLES[session.status]}`}>
              <StatusIcon className="w-2.5 h-2.5" />
              {session.status}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {session.organization} · {session.url.replace(/^https?:\/\//, "").slice(0, 40)}
          </p>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-[10px] text-slate-500">{session.fields.length} fields</span>
            <span className="text-[10px] text-emerald-400">✅ {filled} filled</span>
            {missing > 0 && <span className="text-[10px] text-amber-400">❌ {missing} missing</span>}
            <span className="text-[10px] text-slate-600">{getTimeSince(session.createdAt)}</span>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-600 shrink-0 mt-1 group-hover:text-teal-400 transition-colors" />
      </div>
    </motion.button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function ReviewPage() {
  const [reviews, setReviews] = useState<ReviewSession[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedReview, setSelectedReview] = useState<ReviewSession | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "draft" | "approved">("all");
  const [search, setSearch] = useState("");

  // Load reviews from localStorage
  useEffect(() => {
    setReviews(getReviews());
    setIsLoaded(true);
  }, []);

  // Filter and search
  const filtered = reviews.filter((r) => {
    if (filter !== "all" && r.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.opportunityTitle.toLowerCase().includes(q) ||
        r.organization.toLowerCase().includes(q) ||
        r.url.toLowerCase().includes(q) ||
        r.pageTitle.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Handlers
  const handleApprove = useCallback((session: ReviewSession) => {
    const updated = approveReview(session);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  const handleSaveDraft = useCallback((session: ReviewSession) => {
    const updated = saveDraft(session);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  const handleCancel = useCallback((session: ReviewSession) => {
    const updated = cancelReview(session);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  const handleGoBack = useCallback((session: ReviewSession) => {
    const updated = goBack(session);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  const handleEditField = useCallback((fieldName: string, newValue: string) => {
    if (!selectedReview) return;
    const updated = editField(selectedReview, fieldName, newValue);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, [selectedReview]);

  const handleSkipField = useCallback((fieldName: string, skip: boolean) => {
    if (!selectedReview) return;
    const updated = skipField(selectedReview, fieldName, skip);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, [selectedReview]);

  const handleRegenerate = useCallback(async (fieldName: string) => {
    if (!selectedReview) return;
    const updated = await regenerateAIAnswer(selectedReview, fieldName);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, [selectedReview]);

  const handleReplaceFile = useCallback((fieldName: string, filePath: string, fileName: string) => {
    if (!selectedReview) return;
    const updated = replaceFile(selectedReview, fieldName, filePath, fileName);
    setSelectedReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, [selectedReview]);

  if (!isLoaded) {
    return (
      <div className="min-h-dvh bg-navy-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-teal-400 animate-spin" />
      </div>
    );
  }

  // If a review is selected, show the full ReviewScreen
  if (selectedReview) {
    return (
      <div className="min-h-dvh bg-navy-950">
        {/* Back button */}
        <div className="sticky top-0 z-30 bg-navy-950/90 backdrop-blur-lg border-b border-slate-800/80">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedReview(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Reviews
            </button>
          </div>
        </div>

        <ReviewScreen
          session={selectedReview}
          onApprove={handleApprove}
          onSaveDraft={handleSaveDraft}
          onCancel={handleCancel}
          onGoBack={handleGoBack}
          onEditField={handleEditField}
          onSkipField={handleSkipField}
          onRegenerate={handleRegenerate}
          onReplaceFile={handleReplaceFile}
          standalone={false}
        />
      </div>
    );
  }

  // ── List view ──────────────────────────────────────────────────────────────
  const counts = {
    all: reviews.length,
    pending: reviews.filter((r) => r.status === "pending").length,
    draft: reviews.filter((r) => r.status === "draft").length,
    approved: reviews.filter((r) => r.status === "approved").length,
  };

  return (
    <div className="min-h-dvh bg-navy-950">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">Review Center</h1>
            <p className="text-xs text-slate-400 mt-1">
              Review form fills before submission
            </p>
          </div>
          <div className="flex items-center gap-2">
            {reviews.length > 0 && (
              <span className="text-[10px] text-slate-500 bg-slate-800/60 px-2.5 py-1 rounded-full">
                {reviews.length} total
              </span>
            )}
          </div>
        </div>

        {/* Search + Filter */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search reviews..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-navy-900/80 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30 transition-all"
            />
          </div>
          <div className="flex items-center gap-1.5 border border-slate-800/80 rounded-xl p-1 bg-navy-900/60">
            {(["all", "pending", "draft", "approved"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all ${
                  filter === f
                    ? "bg-teal-600 text-white shadow-lg shadow-teal-600/25"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)} ({counts[f]})
              </button>
            ))}
          </div>
        </div>

        {/* Review list */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/90 to-navy-900/40 p-12 text-center">
            <FileText className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-bold text-white mb-1">
              {reviews.length === 0 ? "No reviews yet" : "No matching reviews"}
            </p>
            <p className="text-xs text-slate-500">
              {reviews.length === 0
                ? "Review sessions appear here after form fills or agent runs."
                : "Try a different filter or search term."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((session) => (
                <ReviewListItem
                  key={session.id}
                  session={session}
                  onClick={() => setSelectedReview(session)}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
