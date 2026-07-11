"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ExternalLink, Trash2, Plus, Award, Calendar, Link, Sparkles, CheckCircle2 } from "lucide-react";

export interface Certificate {
  id: string;
  name: string;
  issuer: string;
  year: string;
  url: string;
}

interface CertificateCardProps {
  certificates: Certificate[];
  onChange: (certs: Certificate[]) => void;
}

function AddCertificateForm({ onAdd }: { onAdd: (cert: Certificate) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ name: "", issuer: "", year: "", url: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onAdd({
      id: Math.random().toString(36).slice(2, 9),
      name: form.name.trim(),
      issuer: form.issuer.trim(),
      year: form.year.trim(),
      url: form.url.trim(),
    });
    setForm({ name: "", issuer: "", year: "", url: "" });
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
        <Plus className="w-4 h-4" /> Add Certificate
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
          <label className={labelClass}>Certificate Name *</label>
          <input
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="AWS Solutions Architect"
          />
        </div>
        <div>
          <label className={labelClass}>Issuer</label>
          <input
            className={inputClass}
            value={form.issuer}
            onChange={(e) => setForm((f) => ({ ...f, issuer: e.target.value }))}
            placeholder="Amazon Web Services"
          />
        </div>
        <div>
          <label className={labelClass}>Year</label>
          <input
            className={inputClass}
            value={form.year}
            onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
            placeholder="2024"
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Credential URL</label>
          <input
            className={inputClass}
            value={form.url}
            onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
            placeholder="https://credential.example.com/abc123"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-4 py-2 text-xs font-bold text-white transition-all active:scale-[0.97]"
        >
          <Sparkles className="w-3.5 h-3.5" /> Add Certificate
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

export default function CertificateCard({ certificates, onChange }: CertificateCardProps) {
  const handleAdd = (cert: Certificate) => onChange([...certificates, cert]);
  const handleDelete = (id: string) => onChange(certificates.filter((c) => c.id !== id));

  if (certificates.length === 0) {
    return (
      <div>
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-3">
            <Award className="w-7 h-7 text-amber-400" />
          </div>
          <p className="text-xs font-bold text-white mb-1">No certificates yet</p>
          <p className="text-[10px] text-text-tertiary max-w-xs">
            Add your professional certifications and credentials.
          </p>
        </div>
        <AddCertificateForm onAdd={handleAdd} />
      </div>
    );
  }

  return (
    <div>
      <div className="grid sm:grid-cols-2 gap-3">
        <AnimatePresence mode="popLayout">
          {certificates.map((cert, i) => (
            <motion.div
              key={cert.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, x: -20 }}
              transition={{ delay: i * 0.05, type: "spring", stiffness: 200, damping: 20 }}
              className="group relative rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-orange-500/5 p-4 hover:from-amber-500/10 hover:to-orange-500/10 transition-all"
            >
              {/* Delete button */}
              <button
                onClick={() => handleDelete(cert.id)}
                className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-lg text-text-quaternary hover:text-danger hover:bg-danger/10 transition-all opacity-0 group-hover:opacity-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              {/* Icon */}
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center mb-3">
                <Award className="w-5 h-5 text-amber-400" />
              </div>

              {/* Content */}
              <h4 className="text-sm font-bold text-white truncate pr-6">{cert.name}</h4>
              <p className="text-[11px] text-text-secondary mt-0.5">{cert.issuer}</p>

              {/* Footer */}
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-amber-500/10">
                <div className="flex items-center gap-1.5 text-[10px] text-text-tertiary">
                  <Calendar className="w-3 h-3" />
                  {cert.year || "N/A"}
                </div>
                {cert.url && (
                  <a
                    href={cert.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400 hover:text-amber-300 transition-colors"
                  >
                    Verify <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {/* Verified badge */}
              <div className="absolute top-2 left-2">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[8px] font-bold text-emerald-400">
                  <CheckCircle2 className="w-2.5 h-2.5" /> Verified
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AddCertificateForm onAdd={handleAdd} />
    </div>
  );
}
