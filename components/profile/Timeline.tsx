"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, GraduationCap, Briefcase, Calendar, MapPin, ChevronDown, Sparkles } from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface TimelineEntry {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  description: string;
  location?: string;
  highlights?: string[];
  type: "education" | "experience";
}

interface TimelineProps {
  entries: TimelineEntry[];
  onChange: (entries: TimelineEntry[]) => void;
  type: "education" | "experience";
}

// ─── Add Entry Form ──────────────────────────────────────────────────────────

function AddEntryForm({
  type,
  onAdd,
}: {
  type: "education" | "experience";
  onAdd: (entry: TimelineEntry) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    subtitle: "",
    date: "",
    description: "",
    location: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onAdd({
      id: Math.random().toString(36).slice(2, 9),
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      date: form.date.trim(),
      description: form.description.trim(),
      location: form.location.trim() || undefined,
      type,
    });
    setForm({ title: "", subtitle: "", date: "", description: "", location: "" });
    setIsOpen(false);
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-glass-border bg-surface text-sm text-white placeholder:text-text-quaternary outline-none focus:border-primary/40 transition-all";
  const labelClass = "block text-[10px] font-bold uppercase tracking-wide text-text-tertiary mb-1";

  return (
    <div className="mt-4">
      {!isOpen ? (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setIsOpen(true)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-glass-border hover:border-primary/40 bg-surface/50 hover:bg-primary/5 px-4 py-3 text-xs font-semibold text-text-tertiary hover:text-primary transition-all"
        >
          <Plus className="w-4 h-4" /> Add {type === "education" ? "Education" : "Experience"}
        </motion.button>
      ) : (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          onSubmit={handleSubmit}
          className="rounded-xl border border-glass-border bg-surface p-4 space-y-3"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelClass}>
                {type === "education" ? "Degree" : "Job Title"} *
              </label>
              <input
                className={inputClass}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={type === "education" ? "BS Computer Science" : "Software Engineer"}
              />
            </div>
            <div>
              <label className={labelClass}>
                {type === "education" ? "Institution" : "Company"}
              </label>
              <input
                className={inputClass}
                value={form.subtitle}
                onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                placeholder={type === "education" ? "FAST-NUCES" : "TechPak Solutions"}
              />
            </div>
            <div>
              <label className={labelClass}>Duration</label>
              <input
                className={inputClass}
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                placeholder="Jan 2023 — Present"
              />
            </div>
            <div>
              <label className={labelClass}>Location (optional)</label>
              <input
                className={inputClass}
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="Lahore, Pakistan"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Description</label>
              <textarea
                className={`${inputClass} resize-none h-20`}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder={type === "education" ? "Relevant coursework, achievements..." : "Key responsibilities and achievements..."}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-4 py-2 text-xs font-bold text-white transition-all active:scale-[0.97]"
            >
              <Sparkles className="w-3.5 h-3.5" /> Add Entry
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-glass-border hover:bg-white/[0.04] px-4 py-2 text-xs font-bold text-text-secondary transition-all"
            >
              Cancel
            </button>
          </div>
        </motion.form>
      )}
    </div>
  );
}

// ─── Timeline Entry Card ─────────────────────────────────────────────────────

function TimelineEntryCard({
  entry,
  index,
  isLast,
  onDelete,
}: {
  entry: TimelineEntry;
  index: number;
  isLast: boolean;
  onDelete: (id: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const isEducation = entry.type === "education";

  // Color based on type
  const colors = isEducation
    ? {
        dot: "bg-violet-500",
        dotRing: "ring-violet-500/30",
        gradient: "from-violet-500/10 to-indigo-500/5",
        border: "border-violet-500/20",
        icon: "text-violet-400",
      }
    : {
        dot: "bg-amber-500",
        dotRing: "ring-amber-500/30",
        gradient: "from-amber-500/10 to-orange-500/5",
        border: "border-amber-500/20",
        icon: "text-amber-400",
      };

  const Icon = isEducation ? GraduationCap : Briefcase;

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="relative pl-10"
    >
      {/* Vertical line */}
      {!isLast && (
        <div className={`absolute left-[15px] top-10 bottom-0 w-px bg-gradient-to-b ${isEducation ? "from-violet-500/30 to-indigo-500/10" : "from-amber-500/30 to-orange-500/10"}`} />
      )}

      {/* Dot */}
      <div className="absolute left-[9px] top-2">
        <div className={`w-[14px] h-[14px] rounded-full ${colors.dot} ring-4 ${colors.dotRing} shadow-lg ${colors.dot === "bg-violet-500" ? "shadow-violet-500/20" : "shadow-amber-500/20"}`} />
      </div>

      {/* Card */}
      <div
        className={`rounded-xl border ${colors.border} bg-gradient-to-br ${colors.gradient} p-4 hover:brightness-110 transition-all cursor-pointer group`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-lg ${isEducation ? "bg-violet-500/20" : "bg-amber-500/20"} flex items-center justify-center shrink-0`}>
              <Icon className={`w-4 h-4 ${colors.icon}`} />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-white truncate">{entry.title}</h4>
              <p className="text-xs text-text-secondary mt-0.5">{entry.subtitle}</p>
              <div className="flex items-center gap-3 mt-1.5">
                <span className="flex items-center gap-1 text-[10px] text-text-tertiary">
                  <Calendar className="w-3 h-3" /> {entry.date}
                </span>
                {entry.location && (
                  <span className="flex items-center gap-1 text-[10px] text-text-tertiary">
                    <MapPin className="w-3 h-3" /> {entry.location}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(entry.id);
              }}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-text-quaternary hover:text-danger hover:bg-danger/10 transition-all opacity-0 group-hover:opacity-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <motion.div
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              className="text-text-quaternary"
            >
              <ChevronDown className="w-4 h-4" />
            </motion.div>
          </div>
        </div>

        {/* Expanded description */}
        <AnimatePresence>
          {isExpanded && entry.description && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className={`mt-3 pt-3 border-t ${colors.border}`}>
                <p className="text-xs text-text-secondary leading-relaxed whitespace-pre-wrap">
                  {entry.description}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ─── Empty State ─────────────────────────────────────────────────────────────

function EmptyTimeline({ type }: { type: "education" | "experience" }) {
  const isEducation = type === "education";
  const Icon = isEducation ? GraduationCap : Briefcase;
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className={`w-14 h-14 rounded-2xl ${isEducation ? "bg-violet-500/10" : "bg-amber-500/10"} border ${isEducation ? "border-violet-500/20" : "border-amber-500/20"} flex items-center justify-center mb-4`}>
        <Icon className={`w-7 h-7 ${isEducation ? "text-violet-400" : "text-amber-400"}`} />
      </div>
      <p className="text-sm font-bold text-white mb-1">
        No {type === "education" ? "education" : "experience"} added yet
      </p>
      <p className="text-xs text-text-tertiary max-w-xs">
        {type === "education"
          ? "Add your degrees, certifications, and academic achievements."
          : "Showcase your work history, internships, and professional roles."}
      </p>
    </div>
  );
}

// ─── Main Timeline Component ─────────────────────────────────────────────────

export default function Timeline({ entries, onChange, type }: TimelineProps) {
  const handleAdd = (entry: TimelineEntry) => {
    onChange([...entries, entry]);
  };

  const handleDelete = (id: string) => {
    onChange(entries.filter((e) => e.id !== id));
  };

  // Sort by date (recent first)
  const sorted = [...entries].sort((a, b) => {
    const aYear = parseInt(a.date.match(/\d{4}/)?.[0] || "0");
    const bYear = parseInt(b.date.match(/\d{4}/)?.[0] || "0");
    return bYear - aYear;
  });

  return (
    <div>
      {sorted.length === 0 ? (
        <EmptyTimeline type={type} />
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {sorted.map((entry, i) => (
              <TimelineEntryCard
                key={entry.id}
                entry={entry}
                index={i}
                isLast={i === sorted.length - 1}
                onDelete={handleDelete}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      <AddEntryForm type={type} onAdd={handleAdd} />
    </div>
  );
}
