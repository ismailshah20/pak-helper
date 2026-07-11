"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Check, X, Clock, Save, ExternalLink, ArrowLeft, Search, ChevronRight, Sparkles } from "lucide-react";
import { PageLoader } from "@/components/ui";
import ReviewScreenComponent from "@/components/ReviewScreen";
import { getReviews, approveReview, saveDraft, cancelReview, goBack, editField, skipField, regenerateAIAnswer, replaceFile } from "@/lib/review-engine";
import type { ReviewSession } from "@/lib/review-engine";
import { DataTable, StatusBadge, EmptyState } from "@/components/ui";

function getTimeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hours ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-warning/15 text-warning border-warning/30",
  approved: "bg-success/15 text-success border-success/30",
  draft: "bg-primary/15 text-primary border-primary/30",
  rejected: "bg-danger/15 text-danger border-danger/30",
  submitted: "bg-primary/15 text-primary border-primary/30",
};

const STATUS_ICONS: Record<string, typeof Clock> = { pending: Clock, approved: Check, draft: Save, rejected: X, submitted: ExternalLink };

function ReviewListItem({ session, onClick }: { session: ReviewSession; onClick: () => void }) {
  const StatusIcon = STATUS_ICONS[session.status] || Clock;
  const filled = session.fields.filter((f) => f.value.trim().length > 0 && !f.skipped).length;
  const missing = session.fields.filter((f) => f.value.trim().length === 0 && !f.skipped).length;

  return (
    <motion.button layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} onClick={onClick}
      className="w-full text-left rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/40 backdrop-blur-xl p-5 hover:border-primary/30 transition-all duration-300 group">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <h3 className="text-sm font-bold text-white truncate group-hover:text-primary transition-colors">{session.opportunityTitle}</h3>
            <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${STATUS_STYLES[session.status]}`}>
              <StatusIcon className="w-2.5 h-2.5" />{session.status}
            </span>
          </div>
          <p className="text-[11px] text-[#94A3B8]">{session.organization} · {session.url.replace(/^https?:\/\//, "").slice(0, 40)}</p>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-[10px] text-[#64748B]">{session.fields.length} fields</span>
            <span className="text-[10px] text-success">✅ {filled} filled</span>
            {missing > 0 && <span className="text-[10px] text-warning">❌ {missing} missing</span>}
            <span className="text-[10px] text-[#64748B]">{getTimeSince(session.createdAt)}</span>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#475569] shrink-0 mt-1 group-hover:text-primary transition-colors" />
      </div>
    </motion.button>
  );
}

export default function ReviewPage() {
  const [reviews, setReviews] = useState<ReviewSession[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedReview, setSelectedReview] = useState<ReviewSession | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "draft" | "approved">("all");
  const [search, setSearch] = useState("");

  useEffect(() => { setReviews(getReviews()); setIsLoaded(true); }, []);

  const filtered = reviews.filter((r) => {
    if (filter !== "all" && r.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return r.opportunityTitle.toLowerCase().includes(q) || r.organization.toLowerCase().includes(q) || r.url.toLowerCase().includes(q) || r.pageTitle.toLowerCase().includes(q);
    }
    return true;
  });

  const handleApprove = useCallback((session: ReviewSession) => { const updated = approveReview(session); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, []);
  const handleSaveDraft = useCallback((session: ReviewSession) => { const updated = saveDraft(session); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, []);
  const handleCancel = useCallback((session: ReviewSession) => { const updated = cancelReview(session); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, []);
  const handleGoBack = useCallback((session: ReviewSession) => { const updated = goBack(session); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, []);
  const handleEditField = useCallback((fieldName: string, newValue: string) => { if (!selectedReview) return; const updated = editField(selectedReview, fieldName, newValue); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, [selectedReview]);
  const handleSkipField = useCallback((fieldName: string, skip: boolean) => { if (!selectedReview) return; const updated = skipField(selectedReview, fieldName, skip); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, [selectedReview]);
  const handleRegenerate = useCallback(async (fieldName: string) => { if (!selectedReview) return; const updated = await regenerateAIAnswer(selectedReview, fieldName); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, [selectedReview]);
  const handleReplaceFile = useCallback((fieldName: string, filePath: string, fileName: string) => { if (!selectedReview) return; const updated = replaceFile(selectedReview, fieldName, filePath, fileName); setSelectedReview(updated); setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r))); }, [selectedReview]);

  if (!isLoaded) return <PageLoader title="Loading reviews..." />;

  if (selectedReview) {
    return (
      <div className="min-h-dvh bg-background">
        <div className="sticky top-0 z-30 bg-background/90 backdrop-blur-xl border-b border-[rgba(255,255,255,0.06)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
            <button type="button" onClick={() => setSelectedReview(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#94A3B8] hover:text-white hover:bg-white/5 transition-all">
              <ArrowLeft className="w-3.5 h-3.5" />Back to Reviews
            </button>
          </div>
        </div>
        <ReviewScreenComponent session={selectedReview} onApprove={handleApprove} onSaveDraft={handleSaveDraft} onCancel={handleCancel}
          onGoBack={handleGoBack} onEditField={handleEditField} onSkipField={handleSkipField} onRegenerate={handleRegenerate}
          onReplaceFile={handleReplaceFile} standalone={false} />
      </div>
    );
  }

  const counts = { all: reviews.length, pending: reviews.filter((r) => r.status === "pending").length, draft: reviews.filter((r) => r.status === "draft").length, approved: reviews.filter((r) => r.status === "approved").length };

  return (
    <div className="min-h-dvh bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2"><Sparkles className="w-5 h-5 text-primary" />Review Center</h1>
            <p className="text-xs text-[#94A3B8] mt-1">Review form fills before submission</p>
          </div>
          <div className="flex items-center gap-2">
            {reviews.length > 0 && <span className="text-[10px] text-[#475569] bg-[rgba(255,255,255,0.04)] px-2.5 py-1 rounded-full">{reviews.length} total</span>}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#475569]" />
            <input type="text" placeholder="Search reviews..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-surface border border-[rgba(255,255,255,0.08)] rounded-xl pl-9 pr-4 py-2.5 text-sm text-[#CBD5E1] placeholder-[#475569] focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all" />
          </div>
          <div className="flex items-center gap-1.5 border border-[rgba(255,255,255,0.08)] rounded-xl p-1 bg-surface/60">
            {(["all", "pending", "draft", "approved"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all ${filter === f ? "bg-primary text-white shadow-lg shadow-primary/25" : "text-[#94A3B8] hover:text-white hover:bg-white/5"}`}>
                {f.charAt(0).toUpperCase() + f.slice(1)} ({counts[f]})
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            variant="reviews"
            title={reviews.length === 0 ? "No reviews yet" : "No matching reviews"}
            description={reviews.length === 0 ? "Review sessions appear here after form fills or agent runs." : "Try a different filter or search term."}
            hint={reviews.length > 0 ? `${reviews.length} total reviews` : undefined}
          />
        ) : (
          <DataTable
            data={filtered}
            columns={[
              { key: "title", header: "Review", render: (session) => (
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-bold text-white truncate group-hover:text-teal-300 transition-colors">{session.opportunityTitle}</span>
                    <StatusBadge status={session.status} size="sm" />
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{session.organization} · {session.url.replace(/^https?:\/\//, "").slice(0, 40)}</p>
                </div>
              ), textClass: "py-1" },
              { key: "fields", header: "Fields", width: "w-28", hideOnMobile: true, render: (session) => {
                const filled = session.fields.filter((f) => f.value.trim().length > 0 && !f.skipped).length;
                const missing = session.fields.filter((f) => f.value.trim().length === 0 && !f.skipped).length;
                return (
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="text-emerald-400">✅ {filled}</span>
                    {missing > 0 && <span className="text-amber-400">❌ {missing}</span>}
                  </div>
                );
              }},
              { key: "createdAt", header: "When", width: "w-20", hideOnMobile: true, render: (session) => (
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <Clock className="w-3 h-3" />
                  {getTimeSince(session.createdAt)}
                </div>
              )},
              { key: "actions", header: "", width: "w-8", align: "right", render: () => (
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-teal-400 transition-colors" />
              )},
            ]}
            keyExtractor={(session) => session.id}
            onRowClick={(session) => setSelectedReview(session)}
            className="bg-card/40"
            compact
          />
        )}
      </div>
    </div>
  );
}
