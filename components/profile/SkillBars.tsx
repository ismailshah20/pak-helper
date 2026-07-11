"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, Sparkles, Loader2 } from "lucide-react";

interface Skill {
  name: string;
  level: number;
  category: string;
}

interface SkillBarsProps {
  skills: Skill[];
  onChange: (skills: Skill[]) => void;
  aiLoading: string | null;
  enhanceWithAI: (section: string, content: string, onResult: (v: string) => void) => Promise<void>;
}

const CATEGORIES = ["Frontend", "Backend", "Design", "DevOps", "Data", "AI/ML", "Tools", "Soft Skills", "Other"];

const CATEGORY_COLORS: Record<string, { color: string; bg: string; border: string }> = {
  Frontend: { color: "text-sky-400", bg: "bg-sky-500/10", border: "border-sky-500/20" },
  Backend: { color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
  Design: { color: "text-violet-400", bg: "bg-violet-500/10", border: "border-violet-500/20" },
  DevOps: { color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20" },
  Data: { color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  "AI/ML": { color: "text-rose-400", bg: "bg-rose-500/10", border: "border-rose-500/20" },
  Tools: { color: "text-teal-400", bg: "bg-teal-500/10", border: "border-teal-500/20" },
  "Soft Skills": { color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
  Other: { color: "text-slate-400", bg: "bg-slate-500/10", border: "border-slate-500/20" },
};

// ─── Skill Bar Component ────────────────────────────────────────────────────

function SkillBarItem({ skill, onDelete }: { skill: Skill; onDelete: () => void }) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.3 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const catColor = CATEGORY_COLORS[skill.category] || CATEGORY_COLORS["Other"];

  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -20, scale: 0.9 }}
      className="group relative"
    >
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-white truncate">{skill.name}</span>
          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${catColor.bg} ${catColor.color} ${catColor.border} border`}>
            {skill.category}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold tabular-nums text-text-secondary">{skill.level}%</span>
          <button
            onClick={onDelete}
            className="w-5 h-5 flex items-center justify-center rounded text-text-quaternary hover:text-danger hover:bg-danger/10 transition-all opacity-0 group-hover:opacity-100"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
      <div className="h-2 w-full rounded-full bg-white/[0.04] overflow-hidden">
        <motion.div
          className={`h-full rounded-full bg-gradient-to-r ${catColor.color.replace("text-", "from-")} to-accent`}
          initial={{ width: 0 }}
          animate={{ width: isVisible ? `${skill.level}%` : "0%" }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
          style={{ boxShadow: `0 0 12px ${catColor.color === "text-sky-400" ? "rgba(56,189,248,0.2)" : "rgba(45,212,191,0.2)"}` }}
        />
      </div>
    </motion.div>
  );
}

// ─── Add Skill Form ─────────────────────────────────────────────────────────

function AddSkillForm({ onAdd }: { onAdd: (skill: Skill) => void }) {
  const [name, setName] = useState("");
  const [level, setLevel] = useState(70);
  const [category, setCategory] = useState("Frontend");
  const [isOpen, setIsOpen] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd({ name: name.trim(), level, category });
    setName("");
    setLevel(70);
    setCategory("Frontend");
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 mt-3 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" /> Add Skill
      </motion.button>
    );
  }

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-glass-border bg-surface text-sm text-white placeholder:text-text-quaternary outline-none focus:border-primary/40 transition-all";
  const labelClass = "block text-[10px] font-bold uppercase tracking-wide text-text-tertiary mb-1";

  return (
    <motion.form
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      onSubmit={handleSubmit}
      className="mt-3 rounded-xl border border-glass-border bg-surface p-4 space-y-3"
    >
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label className={labelClass}>Skill Name</label>
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="React, Python, Leadership..."
          />
        </div>
        <div>
          <label className={labelClass}>Category</label>
          <select
            className={inputClass}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className={labelClass}>
          Proficiency: <span className="text-primary">{level}%</span>
        </label>
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
          className="w-full h-2 rounded-full appearance-none bg-white/[0.06] outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:shadow-primary/40 [&::-webkit-slider-thumb]:cursor-pointer"
        />
        <div className="flex justify-between text-[9px] text-text-quaternary mt-0.5">
          <span>Beginner</span>
          <span>Intermediate</span>
          <span>Expert</span>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-4 py-2 text-xs font-bold text-white transition-all active:scale-[0.97]"
        >
          <Sparkles className="w-3.5 h-3.5" /> Add Skill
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
  );
}

// ─── Skill Bars Section ─────────────────────────────────────────────────────

export default function SkillBars({ skills, onChange, aiLoading, enhanceWithAI }: SkillBarsProps) {
  const handleAdd = (skill: Skill) => {
    onChange([...skills, skill]);
  };

  const handleDelete = (name: string) => {
    onChange(skills.filter((s) => s.name !== name));
  };

  const grouped = CATEGORIES.map((cat) => ({
    category: cat,
    skills: skills.filter((s) => s.category === cat),
    color: CATEGORY_COLORS[cat],
  })).filter((g) => g.skills.length > 0);

  const uncategorized = skills.filter((s) => !CATEGORIES.includes(s.category));

  return (
    <div>
      {/* Header with AI suggest */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] text-text-tertiary">
          {skills.length} skill{skills.length !== 1 ? "s" : ""} added
        </p>
        <button
          onClick={() =>
            enhanceWithAI("skill", skills.map((s) => s.name).join(", "), (result) => {
              onChange(
                result
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((name) => ({ name, level: 70, category: "Tools" }))
              );
            })
          }
          disabled={aiLoading === "skill"}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary/10 text-primary text-[10px] font-bold hover:bg-primary/20 disabled:opacity-50 transition-all"
        >
          {aiLoading === "skill" ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}{" "}
          AI Suggest
        </button>
      </div>

      {/* Skills by category */}
      <div className="space-y-5">
        {grouped.map((group) => (
          <motion.div
            key={group.category}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-2 mb-3">
              <div className={`h-px flex-1 ${group.color.border}`} />
              <span className={`text-[10px] font-bold uppercase tracking-wider ${group.color.color}`}>
                {group.category}
              </span>
              <div className={`h-px flex-1 ${group.color.border}`} />
            </div>
            <AnimatePresence mode="popLayout">
              {group.skills.map((skill) => (
                <div key={skill.name} className="mb-2.5">
                  <SkillBarItem
                    skill={skill}
                    onDelete={() => handleDelete(skill.name)}
                  />
                </div>
              ))}
            </AnimatePresence>
          </motion.div>
        ))}

        {/* Uncategorized skills */}
        {uncategorized.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {uncategorized.map((skill) => (
              <motion.span
                key={skill.name}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-medium px-2.5 py-1.5 rounded-full border border-primary/20"
              >
                {skill.name}
                <button
                  onClick={() => handleDelete(skill.name)}
                  className="text-primary/50 hover:text-danger"
                >
                  <X className="w-3 h-3" />
                </button>
              </motion.span>
            ))}
          </div>
        )}

        {/* Empty state */}
        {skills.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-3">
              <Sparkles className="w-5 h-5 text-primary/50" />
            </div>
            <p className="text-xs font-bold text-white mb-1">No skills added yet</p>
            <p className="text-[10px] text-text-tertiary max-w-xs">
              Add your skills with proficiency levels or use AI to suggest skills based on your experience.
            </p>
          </div>
        )}
      </div>

      <AddSkillForm onAdd={handleAdd} />
    </div>
  );
}
