"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ExternalLink, Trash2, Plus, Globe, Github, Sparkles, Image as ImageIcon } from "lucide-react";

export interface PortfolioItem {
  id: string;
  title: string;
  url: string;
  description: string;
  image?: string;
  tags?: string[];
}

interface PortfolioCardProps {
  items: PortfolioItem[];
  onChange: (items: PortfolioItem[]) => void;
}

function AddPortfolioForm({ onAdd }: { onAdd: (item: PortfolioItem) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ title: "", url: "", description: "", tags: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onAdd({
      id: Math.random().toString(36).slice(2, 9),
      title: form.title.trim(),
      url: form.url.trim(),
      description: form.description.trim(),
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    });
    setForm({ title: "", url: "", description: "", tags: "" });
    setIsOpen(false);
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-glass-border bg-surface text-sm text-white placeholder:text-text-quaternary outline-none focus:border-primary/40 transition-all";
  const labelClass = "block text-[10px] font-bold uppercase tracking-wide text-text-tertiary mb-1";

  if (!isOpen) {
    return (
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setIsOpen(true)}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-glass-border hover:border-primary/40 bg-surface/50 hover:bg-primary/5 px-4 py-3 text-xs font-semibold text-text-tertiary hover:text-primary transition-all mt-4"
      >
        <Plus className="w-4 h-4" /> Add Project
      </motion.button>
    );
  }

  return (
    <motion.form
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      onSubmit={handleSubmit}
      className="mt-4 rounded-xl border border-glass-border bg-surface p-4 space-y-3"
    >
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className={labelClass}>Project Title *</label>
          <input
            className={inputClass}
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="E-Commerce Dashboard"
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>URL</label>
          <input
            className={inputClass}
            value={form.url}
            onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
            placeholder="https://github.com/username/project"
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Description</label>
          <textarea
            className={`${inputClass} resize-none h-16`}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Brief description of your project..."
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Tags (comma separated)</label>
          <input
            className={inputClass}
            value={form.tags}
            onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
            placeholder="React, TypeScript, Tailwind"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-4 py-2 text-xs font-bold text-white transition-all active:scale-[0.97]"
        >
          <Sparkles className="w-3.5 h-3.5" /> Add Project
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

export default function PortfolioCard({ items, onChange }: PortfolioCardProps) {
  const handleAdd = (item: PortfolioItem) => onChange([...items, item]);
  const handleDelete = (id: string) => onChange(items.filter((i) => i.id !== id));

  const isGithubUrl = (url: string) => url.toLowerCase().includes("github.com");

  if (items.length === 0) {
    return (
      <div>
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-3">
            <Globe className="w-7 h-7 text-emerald-400" />
          </div>
          <p className="text-xs font-bold text-white mb-1">No projects yet</p>
          <p className="text-[10px] text-text-tertiary max-w-xs">
            Showcase your work with portfolio projects.
          </p>
        </div>
        <AddPortfolioForm onAdd={handleAdd} />
      </div>
    );
  }

  return (
    <div>
      <div className="grid sm:grid-cols-2 gap-3">
        <AnimatePresence mode="popLayout">
          {items.map((item, i) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ delay: i * 0.05, type: "spring", stiffness: 200, damping: 20 }}
              className="group relative rounded-xl border border-glass-border bg-gradient-to-br from-surface/80 to-surface/40 p-4 hover:border-primary/20 hover:shadow-lg hover:shadow-primary/5 transition-all overflow-hidden"
            >
              {/* Hover gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

              {/* Delete */}
              <button
                onClick={() => handleDelete(item.id)}
                className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-lg text-text-quaternary hover:text-danger hover:bg-danger/10 transition-all opacity-0 group-hover:opacity-100 z-10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              {/* Image placeholder */}
              <div className="w-full h-24 rounded-lg bg-gradient-to-br from-primary/10 to-accent/5 border border-glass-border flex items-center justify-center mb-3 overflow-hidden">
                {item.image ? (
                  <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-6 h-6 text-primary/30" />
                )}
              </div>

              {/* Content */}
              <h4 className="text-sm font-bold text-white truncate pr-6 relative z-10">{item.title}</h4>
              {item.description && (
                <p className="text-[11px] text-text-secondary mt-1 leading-relaxed line-clamp-2 relative z-10">
                  {item.description}
                </p>
              )}

              {/* Tags */}
              {item.tags && item.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2 relative z-10">
                  {item.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="px-1.5 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-[9px] font-medium text-primary/80"
                    >
                      {tag}
                    </span>
                  ))}
                  {item.tags.length > 3 && (
                    <span className="text-[9px] text-text-quaternary px-1">+{item.tags.length - 3}</span>
                  )}
                </div>
              )}

              {/* Link */}
              {item.url && (
                <div className="mt-3 pt-3 border-t border-glass-border relative z-10">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-primary hover:text-primary/80 transition-colors"
                  >
                    {isGithubUrl(item.url) ? (
                      <Github className="w-3 h-3" />
                    ) : (
                      <ExternalLink className="w-3 h-3" />
                    )}
                    View Project
                  </a>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AddPortfolioForm onAdd={handleAdd} />
    </div>
  );
}
