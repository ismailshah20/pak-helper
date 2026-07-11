"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, ChevronRight, Plus, Trash2, Download, Sparkles,
  User, GraduationCap, Briefcase, Wrench, CheckCircle2,
  Save, Undo2, Paintbrush, Eye, GripVertical, Wand2,
  Target, FileText, Loader2, Clock,
  X, Lightbulb,
} from "lucide-react";
import { Skeleton, PulseDot, SkeletonCard, SkeletonList } from "@/components/ui";
import { localGet, localSet } from "@/lib/utils";
import { logger } from "@/lib/logger";

// ──────── TYPES ──────────────────────────────────────────────────────────────
interface PersonalInfo {
  name: string; email: string; phone: string; city: string;
  linkedin: string; summary: string; photo?: string;
}
interface EducationEntry { id: string; degree: string; institution: string; year: string; gpa: string; }
interface ExperienceEntry { id: string; company: string; role: string; duration: string; description: string; }
type CvTemplate = "modern" | "classic" | "creative";
interface CvData { template: CvTemplate; personal: PersonalInfo; education: EducationEntry[]; experience: ExperienceEntry[]; skills: string[]; languages: string[]; }

const STORAGE_KEY = "pakhelper_cv_draft";
const RESUME_API = "/api/resume";

function uid() { return Math.random().toString(36).slice(2, 9); }
function emptyEd(): EducationEntry { return { id: uid(), degree: "", institution: "", year: "", gpa: "" }; }
function emptyEx(): ExperienceEntry { return { id: uid(), company: "", role: "", duration: "", description: "" }; }
function defaultCv(): CvData {
  return { template: "modern", personal: { name: "", email: "", phone: "", city: "", linkedin: "", summary: "", photo: "" }, education: [emptyEd()], experience: [emptyEx()], skills: [], languages: [] };
}

const STEPS = [
  { label: "Personal Info", icon: User, color: "from-violet-500 to-purple-500", desc: "Your basic details & summary" },
  { label: "Education", icon: GraduationCap, color: "from-emerald-500 to-teal-500", desc: "Degrees & institutions" },
  { label: "Experience", icon: Briefcase, color: "from-amber-500 to-orange-500", desc: "Work history & achievements" },
  { label: "Skills", icon: Wrench, color: "from-rose-500 to-pink-500", desc: "Skills & languages" },
] as const;

const TEMPLATES: { id: CvTemplate; label: string; desc: string; gradient: string; accent: string }[] = [
  { id: "modern", label: "Modern", desc: "Clean & minimal with gradient header", gradient: "from-primary via-primary/80 to-accent", accent: "bg-gradient-to-r from-primary to-accent" },
  { id: "classic", label: "Classic", desc: "Traditional serif with elegant details", gradient: "from-blue-600 to-indigo-600", accent: "bg-blue-600" },
  { id: "creative", label: "Creative", desc: "Bold colors with unique layout", gradient: "from-violet-600 via-pink-500 to-rose-500", accent: "bg-gradient-to-r from-violet-600 to-pink-500" },
];

// ──────── ATS SCORING ENGINE ─────────────────────────────────────────────────
function calculateATSScore(data: CvData): { score: number; breakdown: { label: string; score: number; max: number; tip: string }[] } {
  const { personal, education, experience, skills, languages } = data;
  const sections: { label: string; score: number; max: number; tip: string }[] = [];
  let contactScore = 0;
  if (personal.name) contactScore += 5;
  if (personal.email) contactScore += 5;
  if (personal.phone) contactScore += 5;
  if (personal.city) contactScore += 3;
  if (personal.linkedin) contactScore += 2;
  sections.push({ label: "Contact Info", score: contactScore, max: 20, tip: contactScore < 20 ? "Add phone, city, and LinkedIn for higher ATS compatibility" : "Perfect!" });
  const summaryScore = personal.summary ? Math.min(15, Math.floor(personal.summary.length / 20) * 3) : 0;
  sections.push({ label: "Summary", score: Math.min(summaryScore, 15), max: 15, tip: summaryScore < 10 ? "Write a 2-3 sentence professional summary" : "Great summary length" });
  const validEd = education.filter(e => e.degree && e.institution);
  const edScore = Math.min(20, validEd.length * 8 + (education.some(e => e.gpa) ? 4 : 0));
  sections.push({ label: "Education", score: edScore, max: 20, tip: edScore < 15 ? "Add GPA details for stronger education section" : "Well documented" });
  const validEx = experience.filter(e => e.company && e.role);
  let exScore = Math.min(25, validEx.length * 8);
  if (experience.some(e => e.description && e.description.length > 50)) exScore += 5;
  if (experience.some(e => /\d+/.test(e.description))) exScore += 4;
  sections.push({ label: "Experience", score: Math.min(exScore, 25), max: 25, tip: exScore < 18 ? "Add quantified achievements with numbers" : "Strong experience section" });
  const skillScore = Math.min(15, skills.length * 2);
  sections.push({ label: "Skills", score: skillScore, max: 15, tip: skillScore < 10 ? "Add 5-8 relevant skills for better ATS matching" : "Good skill coverage" });
  const langScore = Math.min(5, languages.length * 2);
  sections.push({ label: "Languages", score: langScore, max: 5, tip: langScore < 3 ? "Add languages you speak" : "Complete" });
  return { score: sections.reduce((a, s) => a + s.score, 0), breakdown: sections };
}

// ──────── DRAG & DROP ────────────────────────────────────────────────────────
function useDragReorder<T extends { id: string }>(items: T[], onChange: (items: T[]) => void) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  return {
    onDragStart: (idx: number) => () => { setDragIdx(idx); },
    onDragOver: (idx: number) => (e: React.DragEvent) => { e.preventDefault(); setOverIdx(idx); },
    onDragEnd: () => {
      if (dragIdx !== null && overIdx !== null && dragIdx !== overIdx) {
        const reordered = [...items];
        const [moved] = reordered.splice(dragIdx, 1);
        reordered.splice(overIdx, 0, moved);
        onChange(reordered);
      }
      setDragIdx(null); setOverIdx(null);
    },
    isDragging: (idx: number) => dragIdx === idx,
    isOver: (idx: number) => overIdx === idx,
  };
}

// ──────── STAGGER VARIANTS ───────────────────────────────────────────────────
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
};
const itemVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: {
    opacity: 1, y: 0, scale: 1,
    transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
  },
};

// ─── ANIMATED PROGRESS RING ──────────────────────────────────────────────────

function ProgressRing({ value, size = 48, strokeWidth = 4, color = "#7C3AED" }: {
  value: number; size?: number; strokeWidth?: number; color?: string;
}) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const [animVal, setAnimVal] = useState(0);
  useEffect(() => {
    let s = 0; const t = setInterval(() => {
      s += 1; if (s >= value) { setAnimVal(value); clearInterval(t); } else setAnimVal(s);
    }, 20);
    return () => clearInterval(t);
  }, [value]);
  const offset = circ - (animVal / 100) * circ;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={strokeWidth} />
      <motion.circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color}
        strokeWidth={strokeWidth} strokeLinecap="round"
        strokeDasharray={circ}
        initial={{ strokeDashoffset: circ }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        style={{ filter: `drop-shadow(0 0 6px ${color}40)` }}
      />
    </svg>
  );
}

// ─── ATS SCORE RING ──────────────────────────────────────────────────────────

function ATSScoreRing({ score }: { score: number }) {
  const [as, setAs] = useState(0);
  const circ = 2 * Math.PI * 54;
  const offset = circ - (as / 100) * circ;
  useEffect(() => {
    let s = 0; const dur = 1500; const step = Math.max(1, Math.floor(score / 75));
    const t = setInterval(() => { s += step; if (s >= score) { setAs(score); clearInterval(t); } else setAs(s); }, dur / 75);
    return () => clearInterval(t);
  }, [score]);
  const color = score >= 80 ? "#2DD4BF" : score >= 60 ? "#FBBF24" : score >= 40 ? "#F97316" : "#F87171";
  return (
    <div className="relative w-20 h-20 shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
        <motion.circle cx="60" cy="60" r="54" fill="none" stroke={color} strokeWidth="8"
          strokeLinecap="round" strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }} animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 8px ${color}40)` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span className="text-lg font-black text-white" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.6, type: "spring", stiffness: 200 }}>{as}</motion.span>
      </div>
    </div>
  );
}

// ─── MAGNETIC BUTTON ─────────────────────────────────────────────────────────

function MagneticButton({ children, className = "", onClick, disabled, type = "button" as const, style }: {
  children: React.ReactNode; className?: string; onClick?: () => void; disabled?: boolean; type?: "button" | "submit"; style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const handleMouse = (e: React.MouseEvent) => {
    const el = ref.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos({ x: (e.clientX - rect.left - rect.width / 2) * 0.3, y: (e.clientY - rect.top - rect.height / 2) * 0.3 });
  };
  const handleLeave = () => setPos({ x: 0, y: 0 });
  return (
    <motion.button
      ref={ref} type={type} onClick={onClick} disabled={disabled}
      onMouseMove={handleMouse} onMouseLeave={handleLeave}
      animate={{ x: pos.x, y: pos.y }}
      transition={{ type: "spring", stiffness: 150, damping: 15 }}
      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
      className={`relative overflow-hidden ${className}`}
      style={style}
    >
      {/* Ripple background */}
      <motion.div
        className="absolute inset-0 bg-white/[0.03] opacity-0"
        whileHover={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      />
      {children}
    </motion.button>
  );
}

// ─── FLOATING AI SUGGESTION ─────────────────────────────────────────────────

function AISuggestion({ onDismiss }: { onDismiss: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      className="relative rounded-xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] to-accent/[0.04] p-3.5"
    >
      <button onClick={onDismiss} className="absolute top-2 right-2 text-white/20 hover:text-white/60 transition-colors">
        <X className="w-3 h-3" />
      </button>
      <div className="flex items-start gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
          <Lightbulb className="w-3.5 h-3.5 text-primary" />
        </div>
        <div className="min-w-0 flex-1 pr-4">
          <p className="text-[11px] font-semibold text-white/80">AI Suggestion</p>
          <p className="text-[10px] text-white/40 mt-0.5 leading-relaxed">
            Try adding quantified achievements with specific numbers to boost your ATS score.
          </p>
        </div>
      </div>
    </motion.div>
  );
}

// ─── PREMIUM INPUT ───────────────────────────────────────────────────────────

function PremiumInput({ label, value, onChange, placeholder, multiline, className = "" }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; multiline?: boolean; className?: string;
}) {
  const [focused, setFocused] = useState(false);
  const hasValue = value.trim().length > 0;

  const Tag = multiline ? "textarea" : "input";

  return (
    <div className={`relative group ${className}`}>
      <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1.5 transition-colors duration-200 ${
        focused ? "text-primary" : hasValue ? "text-white/50" : "text-white/30"
      }`}>
        {label}
      </label>
      <Tag
        value={value}
        onChange={(e: any) => onChange(e.target.value)}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`w-full bg-white/[0.03] border text-sm text-white placeholder:text-white/15 outline-none transition-all duration-200 ${
          multiline ? "resize-none h-24 pt-3" : "h-10"
        } ${
          focused
            ? "border-primary/40 shadow-[0_0_0_1px_rgba(124,58,237,0.15),0_0_20px_rgba(124,58,237,0.05)]"
            : "border-white/[0.06] hover:border-white/[0.12]"
        } ${multiline ? "px-3.5 py-2.5 rounded-xl" : "px-3.5 rounded-xl"}`}
      />
      {/* Bottom accent line */}
      <motion.div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[1px] bg-gradient-to-r from-primary/0 via-primary/50 to-primary/0"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={focused ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
        transition={{ duration: 0.3 }}
        style={{ width: "80%" }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN CV BUILDER
// ═══════════════════════════════════════════════════════════════════════════════
export default function CVBuilder() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [template, setTemplate] = useState<CvTemplate>("modern");
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [showATSPanel, setShowATSPanel] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved">("saved");
  const [exportProgress, setExportProgress] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [dismissedSuggestion, setDismissedSuggestion] = useState(false);

  const [personal, setPersonal] = useState<PersonalInfo>({ name: "", email: "", phone: "", city: "", linkedin: "", summary: "", photo: "" });
  const [education, setEducation] = useState<EducationEntry[]>([emptyEd()]);
  const [experience, setExperience] = useState<ExperienceEntry[]>([emptyEx()]);
  const [skills, setSkills] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [langInput, setLangInput] = useState("");

  const resumeIdRef = useRef<string | null>(null);
  const isInitialMount = useRef(true);

  const edDrag = useDragReorder(education, setEducation);
  const exDrag = useDragReorder(experience, setExperience);

  const cvData: CvData = { template, personal, education, experience, skills, languages };
  const atsResult = useMemo(() => calculateATSScore(cvData), [personal, education, experience, skills, languages]);

  // ── Completion percentage ──────────────────────────────────────────────────
  const completionPercent = useMemo(() => {
    let pct = 0;
    if (personal.name) pct += 8;
    if (personal.email) pct += 8;
    if (personal.phone) pct += 8;
    if (personal.city) pct += 5;
    if (personal.linkedin) pct += 3;
    if (personal.summary && personal.summary.length > 20) pct += 8;
    const validEd = education.filter(e => e.degree && e.institution);
    pct += Math.min(15, validEd.length * 5);
    const validEx = experience.filter(e => e.company && e.role);
    pct += Math.min(20, validEx.length * 7);
    pct += Math.min(15, skills.length * 3);
    pct += Math.min(10, languages.length * 3);
    return Math.min(100, pct);
  }, [personal, education, experience, skills, languages]);

  // ── Hydrate ───────────────────────────────────────────────────────────────
  useEffect(() => {
    async function loadResume() {
      try {
        const res = await fetch(RESUME_API, { method: "GET", credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.resumes?.length > 0) {
            const latest = data.resumes[0];
            resumeIdRef.current = latest.id;
            const cv = latest.content as CvData | null;
            if (cv) {
              setTemplate(cv.template || "modern");
              setPersonal(cv.personal || defaultCv().personal);
              setEducation(cv.education?.length ? cv.education : [emptyEd()]);
              setExperience(cv.experience?.length ? cv.experience : [emptyEx()]);
              setSkills(cv.skills || []);
              setLanguages(cv.languages || []);
              localSet(STORAGE_KEY, cv);
              setHydrated(true); return;
            }
          }
        }
      } catch {}
      const saved = localGet<CvData | null>(STORAGE_KEY, null);
      if (saved) {
        setTemplate(saved.template); setPersonal(saved.personal);
        setEducation(saved.education.length ? saved.education : [emptyEd()]);
        setExperience(saved.experience.length ? saved.experience : [emptyEx()]);
        setSkills(saved.skills); setLanguages(saved.languages);
      }
      setHydrated(true);
    }
    loadResume();
  }, []);

  // ── Auto-save ─────────────────────────────────────────────────────────────
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveDraft = useCallback(() => {
    const data: CvData = { template, personal, education, experience, skills, languages };
    localSet(STORAGE_KEY, data);
    setSaveStatus("saving");
    (async () => {
      try {
        const body = { title: personal.name?.trim() ? `${personal.name.trim()} — CV` : "Untitled CV", content: data as unknown as Record<string, unknown> };
        let res: Response;
        if (resumeIdRef.current) {
          res = await fetch(`${RESUME_API}?id=${resumeIdRef.current}`, { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
        } else {
          res = await fetch(RESUME_API, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
        }
        if (res.ok) { const result = await res.json(); if (result.success && result.resume?.id) resumeIdRef.current = result.resume.id; }
        setSaveStatus("saved");
      } catch { setSaveStatus("unsaved"); }
    })();
  }, [template, personal, education, experience, skills, languages]);

  useEffect(() => {
    if (!hydrated || isInitialMount.current) { isInitialMount.current = false; return; }
    setSaveStatus("unsaved");
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(saveDraft, 2000);
    return () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); };
  }, [template, personal, education, experience, skills, languages, hydrated, saveDraft]);

  const progress = useMemo(() => ((step + 1) / STEPS.length) * 100, [step]);
  const goNext = () => setStep(s => Math.min(STEPS.length - 1, s + 1));
  const goBack = () => setStep(s => Math.max(0, s - 1));

  const updateEdu = (id: string, k: keyof EducationEntry, v: string) => setEducation(p => p.map(e => e.id === id ? { ...e, [k]: v } : e));
  const addEdu = () => setEducation(p => [...p, emptyEd()]);
  const removeEdu = (id: string) => setEducation(p => p.length > 1 ? p.filter(e => e.id !== id) : p);

  const updateExp = (id: string, k: keyof ExperienceEntry, v: string) => setExperience(p => p.map(e => e.id === id ? { ...e, [k]: v } : e));
  const addExp = () => setExperience(p => [...p, emptyEx()]);
  const removeExp = (id: string) => setExperience(p => p.length > 1 ? p.filter(e => e.id !== id) : p);

  const enhanceWithAI = async (section: string, content: string, onResult: (v: string) => void) => {
    setAiLoading(section);
    try {
      const res = await fetch("/api/ai-improve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section, content }) });
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      if (data.enhanced) onResult(data.enhanced);
    } catch (err) { logger.error("AI enhance error:", err); }
    finally { setAiLoading(null); }
  };

  const exportTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const exportTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleExport = () => {
    setIsExporting(true); setExportProgress(0);
    exportTimerRef.current = setInterval(() => { setExportProgress(prev => prev >= 100 ? 100 : prev + Math.random() * 15 + 5); }, 200);
    exportTimeoutRef.current = setTimeout(() => {
      if (exportTimerRef.current) clearInterval(exportTimerRef.current);
      setExportProgress(100);
      setTimeout(() => {
        window.print();
        setTimeout(() => { setIsExporting(false); setExportProgress(0); }, 500);
      }, 300);
    }, 2000);
  };

  useEffect(() => { return () => { if (exportTimerRef.current) clearInterval(exportTimerRef.current); if (exportTimeoutRef.current) clearTimeout(exportTimeoutRef.current); }; }, []);

  const handleReset = () => {
    const fresh = defaultCv();
    setTemplate(fresh.template); setPersonal(fresh.personal);
    setEducation(fresh.education); setExperience(fresh.experience);
    setSkills(fresh.skills); setLanguages(fresh.languages);
    localSet(STORAGE_KEY, null);
    if (resumeIdRef.current) { const id = resumeIdRef.current; resumeIdRef.current = null; fetch(`${RESUME_API}?id=${id}`, { method: "DELETE", credentials: "include" }).catch(() => {}); }
  };

  const handleAiImproveFull = () => {
    const summary = `Mera CV improve karne mein madad karo.\n\nNaam: ${personal.name || "—"}\nEmail: ${personal.email || "—"}\nPhone: ${personal.phone || "—"}\nCity: ${personal.city || "—"}\nLinkedIn: ${personal.linkedin || "—"}\n\nSummary: ${personal.summary || "—"}\n\nEducation:\n${education.map(e => `- ${e.degree || "—"} from ${e.institution || "—"} (${e.year || "—"}), GPA: ${e.gpa || "—"}`).join("\n")}\n\nExperience:\n${experience.map(e => `- ${e.role || "—"} at ${e.company || "—"} (${e.duration || "—"}): ${e.description || "—"}`).join("\n")}\n\nSkills: ${skills.join(", ") || "—"}\nLanguages: ${languages.join(", ") || "—"}`;
    router.push(`/chat?context=${encodeURIComponent(summary)}`);
  };

  // ── Loading State ─────────────────────────────────────────────────────────
  if (!hydrated) {
    return (
      <div className="space-y-6 py-12">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                <Sparkles className="w-6 h-6 text-white" />
              </motion.div>
            </div>
            <PulseDot className="absolute -top-1 -right-1" />
          </div>
          <div className="space-y-1.5">
            <Skeleton shape="text" width={160} height={14} delay={0.1} />
            <Skeleton shape="text" width={100} height={10} delay={0.2} />
          </div>
        </div>
        <SkeletonCard lines={4} hasIcon />
        <SkeletonCard lines={3} hasIcon />
        <SkeletonList rows={3} columns={2} />
      </div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* ═══ PREMIUM ACTION BAR ═══ */}
      <motion.div variants={itemVariants} className="relative group">
        <div className="relative rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-3 sm:p-4">
          {/* Animated gradient border */}
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-primary/0 via-primary/[0.04] to-accent/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            {/* Left controls */}
            <div className="flex items-center gap-2">
              <MagneticButton onClick={() => setShowTemplatePicker(!showTemplatePicker)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.06] px-3 py-2 text-xs font-semibold text-white/50 hover:text-white hover:bg-white/[0.04] transition-all">
                <Paintbrush className="w-3.5 h-3.5 text-primary" />
                {TEMPLATES.find(t => t.id === template)?.label}
              </MagneticButton>

              <MagneticButton onClick={() => setShowATSPanel(!showATSPanel)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${showATSPanel ? "border-primary/30 bg-primary/10 text-primary" : "border-white/[0.06] text-white/50 hover:text-white hover:bg-white/[0.04]"}`}>
                <Target className="w-3.5 h-3.5" /> ATS
                <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${atsResult.score >= 80 ? "bg-emerald-500/15 text-emerald-400" : atsResult.score >= 60 ? "bg-amber-500/15 text-amber-400" : "bg-rose-500/15 text-rose-400"}`}>{atsResult.score}</span>
              </MagneticButton>

              <MagneticButton onClick={() => setShowPreview(!showPreview)}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-white/[0.06] px-3 py-2 text-xs font-semibold text-white/50 hover:text-white hover:bg-white/[0.04] transition-all">
                <Eye className="w-3.5 h-3.5" /> {showPreview ? "Hide" : "Show"}
              </MagneticButton>
            </div>

            {/* Completion + Save */}
            <div className="flex items-center gap-3">
              {/* Completion ring */}
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                <ProgressRing value={completionPercent} size={24} strokeWidth={3} color={completionPercent >= 80 ? "#2DD4BF" : completionPercent >= 50 ? "#7C3AED" : "#FBBF24"} />
                <span className="text-[10px] font-semibold text-white/60">{completionPercent}%</span>
              </div>

              {/* Save status */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                {saveStatus === "saving" ? (
                  <Loader2 className="w-3 h-3 text-primary animate-spin" />
                ) : saveStatus === "saved" ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Clock className="w-3 h-3 text-amber-400" />
                )}
                <span className={`text-[10px] font-medium ${saveStatus === "saved" ? "text-emerald-400" : saveStatus === "saving" ? "text-primary" : "text-amber-400"}`}>
                  {saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving..." : "Unsaved"}
                </span>
              </div>

              <MagneticButton onClick={saveDraft} className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/[0.06] text-white/40 hover:text-white hover:bg-white/[0.04] transition-all">
                <Save className="w-3.5 h-3.5" />
              </MagneticButton>
              <MagneticButton onClick={handleReset} className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/[0.06] text-white/40 hover:text-danger hover:border-danger/30 hover:bg-danger/5 transition-all">
                <Undo2 className="w-3.5 h-3.5" />
              </MagneticButton>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ═══ TEMPLATE PICKER ═══ */}
      <AnimatePresence>
        {showTemplatePicker && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}>
            <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl">
              {TEMPLATES.map(t => {
                const sel = template === t.id;
                return (
                  <motion.button key={t.id} whileHover={{ scale: 1.02, y: -2 }} whileTap={{ scale: 0.98 }}
                    onClick={() => { setTemplate(t.id); setShowTemplatePicker(false); }}
                    className={`relative rounded-xl border-2 p-4 text-left transition-all ${sel ? "border-primary bg-primary/[0.08] shadow-lg shadow-primary/10" : "border-white/[0.06] hover:border-white/20 bg-white/[0.02]"}`}>
                    <div className={`w-full h-16 rounded-lg bg-gradient-to-br ${t.gradient} mb-3 opacity-80`} />
                    <p className={`text-sm font-bold ${sel ? "text-primary" : "text-white"}`}>{t.label}</p>
                    <p className="text-[10px] text-white/40 mt-0.5">{t.desc}</p>
                    {sel && <CheckCircle2 className="absolute top-2 right-2 w-4 h-4 text-primary" />}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ ATS PANEL ═══ */}
      <AnimatePresence>
        {showATSPanel && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className="relative rounded-2xl border border-white/[0.06] bg-gradient-to-br from-white/[0.03] to-white/[0.01] backdrop-blur-xl p-5 overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
            <div className="flex items-start gap-5 relative z-10">
              <ATSScoreRing score={atsResult.score} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-bold text-white">ATS Compatibility Score</h3>
                  <span className={`text-xs font-bold ${atsResult.score >= 80 ? "text-emerald-400" : atsResult.score >= 60 ? "text-amber-400" : "text-rose-400"}`}>
                    {atsResult.score >= 80 ? "🏆 Excellent" : atsResult.score >= 60 ? "👍 Good" : "💪 Needs Work"}
                  </span>
                </div>
                <p className="text-[10px] text-white/40 mb-3">How well your resume performs with Applicant Tracking Systems</p>
                <div className="space-y-2">
                  {atsResult.breakdown.map((item, i) => (
                    <motion.div key={item.label} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 * i }}>
                      <div className="flex items-center justify-between text-[11px] mb-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${item.score >= item.max * 0.7 ? "bg-emerald-400" : item.score >= item.max * 0.4 ? "bg-amber-400" : "bg-rose-400"}`} />
                          <span className="text-white/60">{item.label}</span>
                        </div>
                        <span className="text-white/30">{item.score}/{item.max}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                        <motion.div className={`h-full rounded-full ${item.score >= item.max * 0.7 ? "bg-gradient-to-r from-emerald-500 to-teal-400" : item.score >= item.max * 0.4 ? "bg-gradient-to-r from-amber-500 to-orange-400" : "bg-gradient-to-r from-rose-500 to-pink-400"}`}
                          initial={{ width: 0 }} animate={{ width: `${(item.score / item.max) * 100}%` }} transition={{ duration: 0.8, delay: 0.2 }} />
                      </div>
                      {item.score < item.max * 0.7 && (
                        <p className="text-[9px] text-white/30 mt-0.5 flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 text-primary" /> {item.tip}
                        </p>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ MAIN GRID ═══ */}
      <div className={`grid gap-6 ${showPreview ? "lg:grid-cols-[1fr_1.1fr]" : "lg:grid-cols-[1fr]"}`}>
        {/* ═══ LEFT: WIZARD ═══ */}
        <div className="space-y-5">
          {/* Step Timeline */}
          <motion.div variants={itemVariants} className="relative">
            <div className="flex items-center justify-between mb-3">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const active = i === step;
                const done = i < step;
                return (
                  <div key={s.label} className="flex-1 flex flex-col items-center gap-1.5">
                    <motion.button type="button" onClick={() => setStep(i)}
                      whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                      className={`relative w-10 h-10 rounded-xl flex items-center justify-center border-2 transition-all ${
                        done ? "bg-gradient-to-br from-primary to-accent border-primary text-white shadow-lg shadow-primary/20 cursor-pointer"
                          : active ? "border-primary text-primary bg-primary/10 cursor-pointer shadow-sm shadow-primary/10"
                            : "border-white/[0.06] text-white/20 cursor-default"
                      }`}>
                      {done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                      {/* Active pulse ring */}
                      {active && (
                        <motion.span
                          animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0, 0.3] }}
                          transition={{ duration: 2, repeat: Infinity }}
                          className="absolute inset-0 rounded-xl border-2 border-primary"
                        />
                      )}
                    </motion.button>
                    <span className={`text-[9px] font-bold text-center leading-tight hidden sm:block transition-colors ${active ? "text-primary" : done ? "text-white/50" : "text-white/20"}`}>{s.label}</span>
                    <span className="hidden lg:block text-[8px] text-white/20 text-center">{s.desc}</span>
                  </div>
                );
              })}
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <motion.div className="h-full bg-gradient-to-r from-primary to-accent rounded-full" animate={{ width: `${progress}%` }} transition={{ duration: 0.4, ease: "easeOut" }} />
            </div>
          </motion.div>

          {/* Step Card */}
          <motion.div variants={itemVariants} className="relative group">
            <div className="relative rounded-2xl border border-white/[0.06] bg-gradient-to-br from-white/[0.03] to-white/[0.01] backdrop-blur-xl p-5 sm:p-6 min-h-[420px] overflow-hidden">
              {/* Corner glow */}
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary/[0.03] rounded-full blur-3xl pointer-events-none" />

              <AnimatePresence mode="wait">
                <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }} className="space-y-4 relative z-10">

                  {/* STEP 0: Personal Info */}
                  {step === 0 && (
                    <motion.div variants={containerVariants} initial="hidden" animate="visible">
                      <div className="flex items-center justify-between mb-5">
                        <div>
                          <h3 className="text-base font-bold text-white flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-violet-500/20 flex items-center justify-center"><User className="w-3.5 h-3.5 text-violet-400" /></div>
                            Personal Info
                          </h3>
                          <p className="text-[10px] text-white/30 mt-0.5">Your basic contact details</p>
                        </div>
                        <MagneticButton onClick={() => enhanceWithAI("personal", `Name: ${personal.name}\nEmail: ${personal.email}\nPhone: ${personal.phone}\nCity: ${personal.city}\nLinkedIn: ${personal.linkedin}\nSummary: ${personal.summary}`, r => setPersonal(p => ({ ...p, summary: r })))}
                          disabled={aiLoading === "personal"}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-primary/20 to-accent/10 text-primary text-[10px] font-bold hover:from-primary/30 hover:to-accent/20 disabled:opacity-50 transition-all border border-primary/20">
                          {aiLoading === "personal" ? (
                            <><motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}><Loader2 className="w-3 h-3" /></motion.div> Enhancing...</>
                          ) : (
                            <><Wand2 className="w-3 h-3" /> AI Improve</>
                          )}
                        </MagneticButton>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2 flex items-center gap-4">
                          <div className="relative group/photo">
                            <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-white/[0.06] bg-white/[0.03] flex items-center justify-center transition-all duration-300 group-hover/photo:border-primary/30">
                              {personal.photo ? <img src={personal.photo} alt="" className="w-full h-full object-cover" /> : <User className="w-8 h-8 text-white/20" />}
                            </div>
                            <input type="file" accept="image/*" className="hidden" id="cv-photo" onChange={e => {
                              const f = e.target.files?.[0]; if (!f) return;
                              if (f.size > 2 * 1024 * 1024) return;
                              const r = new FileReader(); r.onload = ev => { if (ev.target?.result && typeof ev.target.result === "string") setPersonal(p => ({ ...p, photo: ev.target!.result as string })); }; r.readAsDataURL(f);
                            }} />
                            <label htmlFor="cv-photo" className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-gradient-to-r from-primary to-accent text-white flex items-center justify-center cursor-pointer shadow-lg border-2 border-background hover:scale-110 transition-transform">
                              <Plus className="w-3 h-3" />
                            </label>
                          </div>
                          <div className="text-xs text-white/30"><p className="font-semibold text-white/50">Profile Photo</p><p>Optional. Max 2MB.</p></div>
                        </div>
                        {([["name", "Full Name", "Muhammad Ali"], ["email", "Email", "ali@example.pk"], ["phone", "Phone", "+92 300 1234567"], ["city", "City", "Lahore"]] as const).map(([field, label, placeholder]) => (
                          <PremiumInput key={field} label={label} value={(personal as any)[field]} onChange={v => setPersonal({ ...personal, [field]: v })} placeholder={placeholder} />
                        ))}
                        <div className="sm:col-span-2">
                          <PremiumInput label="LinkedIn" value={personal.linkedin} onChange={v => setPersonal({ ...personal, linkedin: v })} placeholder="linkedin.com/in/muhammadali" />
                        </div>
                        <div className="sm:col-span-2">
                          <PremiumInput label="Professional Summary" value={personal.summary} onChange={v => setPersonal({ ...personal, summary: v })} placeholder="Brief summary about your career goals and key strengths..." multiline />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 1: Education */}
                  {step === 1 && (
                    <motion.div variants={containerVariants} initial="hidden" animate="visible">
                      <div className="mb-4">
                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/20 flex items-center justify-center"><GraduationCap className="w-3.5 h-3.5 text-emerald-400" /></div>
                          Education <span className="text-[10px] text-white/30 font-normal">({education.length})</span>
                        </h3>
                        <p className="text-[10px] text-white/30 mt-0.5">Your academic background</p>
                      </div>
                      <div className="space-y-3">
                        <AnimatePresence mode="popLayout">
                          {education.map((edu, idx) => (
                            <motion.div key={edu.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: "hidden" }}
                              draggable onDragStart={edDrag.onDragStart(idx)} onDragOver={edDrag.onDragOver(idx)} onDragEnd={edDrag.onDragEnd}
                              className={`relative rounded-xl border p-4 space-y-3 transition-all ${
                                edDrag.isOver(idx) ? "border-primary bg-primary/[0.05] shadow-lg shadow-primary/10"
                                  : edDrag.isDragging(idx) ? "border-primary/50 bg-primary/[0.05] opacity-70"
                                    : "border-white/[0.06] bg-white/[0.02]"
                              }`}>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <div className="cursor-grab active:cursor-grabbing text-white/20 hover:text-white/60 transition-colors"><GripVertical className="w-3.5 h-3.5" /></div>
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-400/80">#{idx + 1}</span>
                                </div>
                                {education.length > 1 && (
                                  <button onClick={() => removeEdu(edu.id)} className="text-white/20 hover:text-danger transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                                )}
                              </div>
                              <div className="grid sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                  <PremiumInput label="Degree" value={edu.degree} onChange={v => updateEdu(edu.id, "degree", v)} placeholder="BS Computer Science" />
                                </div>
                                <PremiumInput label="Institution" value={edu.institution} onChange={v => updateEdu(edu.id, "institution", v)} placeholder="FAST-NUCES" />
                                <div className="grid grid-cols-2 gap-3">
                                  <PremiumInput label="Year" value={edu.year} onChange={v => updateEdu(edu.id, "year", v)} placeholder="2024" />
                                  <PremiumInput label="GPA" value={edu.gpa} onChange={v => updateEdu(edu.id, "gpa", v)} placeholder="3.7 / 4.0" />
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                        <motion.button whileHover={{ x: 4 }} onClick={addEdu} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors">
                          <Plus className="w-3.5 h-3.5" /> Add Education
                        </motion.button>
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 2: Experience */}
                  {step === 2 && (
                    <motion.div variants={containerVariants} initial="hidden" animate="visible">
                      <div className="mb-4">
                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/20 flex items-center justify-center"><Briefcase className="w-3.5 h-3.5 text-amber-400" /></div>
                          Experience <span className="text-[10px] text-white/30 font-normal">({experience.length})</span>
                        </h3>
                        <p className="text-[10px] text-white/30 mt-0.5">Your work history</p>
                      </div>
                      <div className="space-y-3">
                        <AnimatePresence mode="popLayout">
                          {experience.map((exp, idx) => (
                            <motion.div key={exp.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: "hidden" }}
                              draggable onDragStart={exDrag.onDragStart(idx)} onDragOver={exDrag.onDragOver(idx)} onDragEnd={exDrag.onDragEnd}
                              className={`relative rounded-xl border p-4 space-y-3 transition-all ${
                                exDrag.isOver(idx) ? "border-primary bg-primary/[0.05] shadow-lg shadow-primary/10"
                                  : exDrag.isDragging(idx) ? "border-primary/50 bg-primary/[0.05] opacity-70"
                                    : "border-white/[0.06] bg-white/[0.02]"
                              }`}>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <div className="cursor-grab active:cursor-grabbing text-white/20 hover:text-white/60 transition-colors"><GripVertical className="w-3.5 h-3.5" /></div>
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-amber-400/80">#{idx + 1}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <MagneticButton onClick={() => enhanceWithAI("experience", `Company: ${exp.company}\nRole: ${exp.role}\nDuration: ${exp.duration}\nDescription: ${exp.description}`, r => updateExp(exp.id, "description", r))}
                                    disabled={aiLoading === `exp-${exp.id}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[9px] font-bold hover:bg-amber-500/20 disabled:opacity-50 transition-all">
                                    {aiLoading === `exp-${exp.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />} AI
                                  </MagneticButton>
                                  {experience.length > 1 && (
                                    <button onClick={() => removeExp(exp.id)} className="text-white/20 hover:text-danger transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                                  )}
                                </div>
                              </div>
                              <div className="grid sm:grid-cols-2 gap-3">
                                <PremiumInput label="Company" value={exp.company} onChange={v => updateExp(exp.id, "company", v)} placeholder="TechPak Solutions" />
                                <PremiumInput label="Role" value={exp.role} onChange={v => updateExp(exp.id, "role", v)} placeholder="Software Engineer" />
                                <div className="sm:col-span-2">
                                  <PremiumInput label="Duration" value={exp.duration} onChange={v => updateExp(exp.id, "duration", v)} placeholder="Jan 2023 — Present" />
                                </div>
                                <div className="sm:col-span-2">
                                  <PremiumInput label="Description" value={exp.description} onChange={v => updateExp(exp.id, "description", v)} placeholder="Built and shipped key features... Use numbers to boost ATS score" multiline />
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                        <motion.button whileHover={{ x: 4 }} onClick={addExp} className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors">
                          <Plus className="w-3.5 h-3.5" /> Add Experience
                        </motion.button>
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 3: Skills + Languages */}
                  {step === 3 && (
                    <motion.div variants={containerVariants} initial="hidden" animate="visible">
                      <div className="mb-4">
                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-rose-500/20 to-pink-500/20 border border-rose-500/20 flex items-center justify-center"><Wrench className="w-3.5 h-3.5 text-rose-400" /></div>
                          Skills & Languages
                        </h3>
                        <p className="text-[10px] text-white/30 mt-0.5">Technical skills and spoken languages</p>
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-white/40">Skills <span className="text-white/20 font-normal">({skills.length})</span></label>
                          <MagneticButton onClick={() => enhanceWithAI("skill", skills.join(", "), r => setSkills(r.split(",").map(s => s.trim()).filter(Boolean)))}
                            disabled={aiLoading === "skill"}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary/10 text-primary text-[9px] font-bold hover:bg-primary/20 disabled:opacity-50 transition-all border border-primary/20">
                            {aiLoading === "skill" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />} AI Suggest
                          </MagneticButton>
                        </div>
                        <form onSubmit={e => { e.preventDefault(); const v = skillInput.trim(); if (v && !skills.includes(v)) setSkills(p => [...p, v]); setSkillInput(""); }}
                          className="flex gap-2">
                          <input className="w-full bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.12] focus:border-primary/40 focus:shadow-[0_0_0_1px_rgba(124,58,237,0.15)] text-sm text-white placeholder:text-white/15 outline-none px-3.5 h-10 rounded-xl transition-all" value={skillInput} onChange={e => setSkillInput(e.target.value)} placeholder="e.g. React, Excel, Communication" />
                          <motion.button type="submit" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                            className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white transition-all shadow-lg shadow-primary/20">
                            <Plus className="w-4 h-4" />
                          </motion.button>
                        </form>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <AnimatePresence>
                            {skills.map(s => (
                              <motion.span key={s} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}
                                className="inline-flex items-center gap-1.5 bg-primary/[0.08] text-primary text-xs font-medium px-2.5 py-1 rounded-full border border-primary/20 hover:bg-primary/[0.12] transition-colors">
                                <Sparkles className="w-2.5 h-2.5 text-primary/60" />
                                {s}
                                <button onClick={() => setSkills(p => p.filter(x => x !== s))} className="text-primary/40 hover:text-danger ml-0.5"><X className="w-3 h-3" /></button>
                              </motion.span>
                            ))}
                          </AnimatePresence>
                          {skills.length === 0 && <p className="text-xs text-white/20">No skills added yet</p>}
                        </div>
                      </div>
                      <div className="pt-4 border-t border-white/[0.06] mt-4">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-white/40 mb-2">Languages</label>
                        <form onSubmit={e => { e.preventDefault(); const v = langInput.trim(); if (v && !languages.includes(v)) setLanguages(p => [...p, v]); setLangInput(""); }}
                          className="flex gap-2">
                          <input className="w-full bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.12] focus:border-primary/40 focus:shadow-[0_0_0_1px_rgba(124,58,237,0.15)] text-sm text-white placeholder:text-white/15 outline-none px-3.5 h-10 rounded-xl transition-all" value={langInput} onChange={e => setLangInput(e.target.value)} placeholder="e.g. Urdu, English, Punjabi" />
                          <motion.button type="submit" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                            className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white transition-all shadow-lg shadow-primary/20">
                            <Plus className="w-4 h-4" />
                          </motion.button>
                        </form>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <AnimatePresence>
                            {languages.map(l => (
                              <motion.span key={l} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}
                                className="inline-flex items-center gap-1.5 bg-indigo-500/10 text-indigo-300 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20 hover:bg-indigo-500/15 transition-colors">
                                {l}
                                <button onClick={() => setLanguages(p => p.filter(x => x !== l))} className="text-indigo-400/60 hover:text-danger ml-0.5"><X className="w-3 h-3" /></button>
                              </motion.span>
                            ))}
                          </AnimatePresence>
                          {languages.length === 0 && <p className="text-xs text-white/20">No languages added yet</p>}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Navigation */}
          <motion.div variants={itemVariants} className="flex items-center justify-between gap-3">
            <MagneticButton onClick={goBack} disabled={step === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white/40 hover:text-white hover:bg-white/[0.04] transition-all disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronLeft className="w-4 h-4" /> Back
            </MagneticButton>

            <div className="flex items-center gap-2">
              {/* AI Suggestion */}
              <AnimatePresence>
                {step > 0 && !dismissedSuggestion && atsResult.score < 70 && (
                  <div className="hidden sm:block">
                    <AISuggestion onDismiss={() => setDismissedSuggestion(true)} />
                  </div>
                )}
              </AnimatePresence>

              {step < STEPS.length - 1 ? (
                <MagneticButton onClick={goNext}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary/20 transition-all">
                  Next <ChevronRight className="w-4 h-4" />
                </MagneticButton>
              ) : (
                <MagneticButton onClick={handleAiImproveFull}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary/20 transition-all">
                  <Wand2 className="w-4 h-4" /> AI Full Review
                </MagneticButton>
              )}
            </div>
          </motion.div>
        </div>

        {/* ═══ RIGHT: PREVIEW ═══ */}
        {showPreview && (
          <motion.div variants={itemVariants} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-white/40">
                <Eye className="w-3.5 h-3.5 text-primary" /> Live Preview
              </div>
              <span className="text-[9px] text-white/30 bg-white/[0.04] px-2 py-0.5 rounded-full">{TEMPLATES.find(t => t.id === template)?.label}</span>
            </div>

            <div id="cv-preview-print" className="rounded-2xl bg-white text-slate-900 shadow-2xl shadow-black/20 p-8 sm:p-10 min-h-[600px] overflow-hidden max-h-[80vh] overflow-y-auto" style={{ boxShadow: "0 24px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05)" }}>
              {template === "modern" && <ModernPreview data={cvData} />}
              {template === "classic" && <ClassicPreview data={cvData} />}
              {template === "creative" && <CreativePreview data={cvData} />}
              <div className="text-center text-[9px] text-slate-400 mt-8 pt-4 border-t border-slate-200 print:hidden">Generated via PakHelper AI CV Builder</div>
            </div>

            <MagneticButton onClick={handleExport} disabled={isExporting}
              className="relative w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white text-sm font-bold py-3 transition-all disabled:opacity-70 shadow-lg shadow-primary/20 overflow-hidden">
              {isExporting ? (
                <>
                  <motion.div className="absolute left-0 top-0 bottom-0 bg-white/20" style={{ width: `${exportProgress}%` }} transition={{ duration: 0.3 }} />
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}><Loader2 className="w-4 h-4" /></motion.div>
                  <span className="relative z-10">Exporting... {Math.min(Math.round(exportProgress), 100)}%</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" /> Download PDF
                  <motion.div className="absolute inset-0 bg-white/5" initial={{ x: "-100%" }} whileHover={{ x: "100%" }} transition={{ duration: 0.6 }} />
                </>
              )}
            </MagneticButton>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEMPLATE PREVIEWS (UNCHANGED)
// ═══════════════════════════════════════════════════════════════════════════════

function ModernPreview({ data }: { data: CvData }) {
  const { personal, education, experience, skills, languages } = data;
  return (
    <div className="font-sans">
      <div className="bg-gradient-to-r from-primary to-accent -mx-8 -mt-8 px-8 pt-8 pb-6 mb-6">
        <div className="flex items-center gap-5 mb-3">
          {personal.photo ? (
            <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white/40 shrink-0 shadow-lg"><img src={personal.photo} alt="" className="w-full h-full object-cover" /></div>
          ) : (
            <div className="w-16 h-16 rounded-full bg-white/15 border-2 border-white/40 flex items-center justify-center text-white text-xl font-bold shrink-0">
              {personal.name ? personal.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase() : "?"}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">{personal.name || "Your Name"}</h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/70 mt-2">
              {personal.email && <span>✉ {personal.email}</span>}
              {personal.phone && <span>📞 {personal.phone}</span>}
              {personal.city && <span>📍 {personal.city}</span>}
              {personal.linkedin && <span>🔗 {personal.linkedin}</span>}
            </div>
            {personal.summary && <p className="text-xs text-white/60 mt-3 leading-relaxed max-w-lg">{personal.summary}</p>}
          </div>
        </div>
      </div>
      {education.some(e => e.degree || e.institution) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-widest text-primary uppercase mb-3 flex items-center gap-2"><span className="w-4 h-px bg-primary" /> Education</h4>
          <div className="space-y-3">
            {education.filter(e => e.degree || e.institution).map(e => (
              <div key={e.id} className="flex justify-between gap-3 text-[11px]">
                <div><p className="font-bold text-slate-800">{e.degree || "—"}</p><p className="text-slate-500">{e.institution || "—"}</p></div>
                <div className="text-right text-slate-400 shrink-0"><p>{e.year}</p>{e.gpa && <p className="font-semibold text-primary">GPA: {e.gpa}</p>}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      {experience.some(e => e.company || e.role) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-widest text-primary uppercase mb-3 flex items-center gap-2"><span className="w-4 h-px bg-primary" /> Experience</h4>
          <div className="space-y-3">
            {experience.filter(e => e.company || e.role).map(e => (
              <div key={e.id} className="text-[11px]">
                <div className="flex justify-between gap-3"><p className="font-bold text-slate-800">{e.role || "—"} <span className="font-normal text-slate-500">@ {e.company || "—"}</span></p><p className="text-slate-400 shrink-0">{e.duration}</p></div>
                {e.description && <p className="text-slate-600 mt-1 leading-relaxed">{e.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
      {skills.length > 0 && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-widest text-primary uppercase mb-3 flex items-center gap-2"><span className="w-4 h-px bg-primary" /> Skills</h4>
          <div className="flex flex-wrap gap-1.5">{skills.map(s => <span key={s} className="px-2.5 py-1 rounded-md bg-primary/5 text-primary text-[10px] font-semibold border border-primary/20">{s}</span>)}</div>
        </section>
      )}
      {languages.length > 0 && (
        <section><h4 className="text-[10px] font-bold tracking-widest text-primary uppercase mb-3 flex items-center gap-2"><span className="w-4 h-px bg-primary" /> Languages</h4><p className="text-[11px] text-slate-700">{languages.join("  •  ")}</p></section>
      )}
    </div>
  );
}

function ClassicPreview({ data }: { data: CvData }) {
  const { personal, education, experience, skills, languages } = data;
  return (
    <div className="font-serif">
      <div className="text-center border-b-2 border-slate-300 pb-4 mb-5 -mx-8 px-8">
        <div className="flex justify-center mb-3">
          {personal.photo ? (
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-slate-300 shadow-md"><img src={personal.photo} alt="" className="w-full h-full object-cover" /></div>
          ) : (
            <div className="w-20 h-20 rounded-full bg-slate-100 border-2 border-slate-300 flex items-center justify-center text-slate-400 text-lg font-bold">
              {personal.name ? personal.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase() : "?"}
            </div>
          )}
        </div>
        <h2 className="text-3xl font-bold text-slate-900 uppercase tracking-widest">{personal.name || "Your Name"}</h2>
        <div className="flex justify-center flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500 mt-2 uppercase tracking-wider">
          {personal.email && <span>{personal.email}</span>}
          {personal.phone && <span>| {personal.phone}</span>}
          {personal.city && <span>| {personal.city}</span>}
          {personal.linkedin && <span>| {personal.linkedin}</span>}
        </div>
      </div>
      {personal.summary && <p className="text-[11px] text-slate-600 italic mb-5 leading-relaxed text-center max-w-md mx-auto">{personal.summary}</p>}
      {education.some(e => e.degree || e.institution) && (
        <section className="mb-5"><h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Education</h4>
          <div className="space-y-3">{education.filter(e => e.degree || e.institution).map(e => (
            <div key={e.id} className="flex justify-between gap-3 text-[11px]">
              <div><p className="font-bold text-slate-800">{e.degree || "—"}</p><p className="text-slate-500 italic">{e.institution || "—"}</p></div>
              <div className="text-right text-slate-400 shrink-0"><p>{e.year}</p>{e.gpa && <p className="font-semibold">GPA: {e.gpa}</p>}</div>
            </div>
          ))}</div>
        </section>
      )}
      {experience.some(e => e.company || e.role) && (
        <section className="mb-5"><h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Experience</h4>
          <div className="space-y-3">{experience.filter(e => e.company || e.role).map(e => (
            <div key={e.id} className="text-[11px]">
              <div className="flex justify-between gap-3"><p className="font-bold text-slate-800">{e.role || "—"} <span className="font-normal italic text-slate-500">— {e.company || "—"}</span></p><p className="text-slate-400 shrink-0">{e.duration}</p></div>
              {e.description && <p className="text-slate-600 mt-1 leading-relaxed">{e.description}</p>}
            </div>
          ))}</div>
        </section>
      )}
      {skills.length > 0 && (
        <section className="mb-5"><h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Skills</h4>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-700">{skills.map(s => <span key={s} className="before:content-['▸'] before:text-slate-400 before:mr-1">{s}</span>)}</div>
        </section>
      )}
      {languages.length > 0 && (
        <section><h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Languages</h4><p className="text-[11px] text-slate-600">{languages.join("  |  ")}</p></section>
      )}
    </div>
  );
}

function CreativePreview({ data }: { data: CvData }) {
  const { personal, education, experience, skills, languages } = data;
  return (
    <div className="font-sans">
      <div className="bg-gradient-to-r from-violet-600 via-pink-500 to-rose-500 -mx-8 -mt-8 px-8 pt-8 pb-5 mb-5">
        <div className="flex items-center gap-4">
          {personal.photo ? (
            <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white/40 shrink-0 shadow-lg"><img src={personal.photo} alt="" className="w-full h-full object-cover" /></div>
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-white text-2xl font-bold backdrop-blur-sm border border-white/30">
              {personal.name ? personal.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase() : "?"}
            </div>
          )}
          <div><h2 className="text-2xl font-black text-white tracking-tight">{personal.name || "Your Name"}</h2>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-pink-100 mt-1">
              {personal.email && <span>{personal.email}</span>}{personal.phone && <span>• {personal.phone}</span>}{personal.city && <span>• {personal.city}</span>}
            </div>
            {personal.linkedin && <p className="text-[10px] text-pink-200 mt-0.5">{personal.linkedin}</p>}
          </div>
        </div>
        {personal.summary && <p className="text-[11px] text-white/80 mt-3 leading-relaxed italic">{personal.summary}</p>}
      </div>
      {education.some(e => e.degree || e.institution) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-black tracking-wider text-violet-600 uppercase mb-3 flex items-center gap-2"><span className="w-5 h-5 rounded bg-violet-600 text-white flex items-center justify-center text-[8px] font-bold">E</span> Education</h4>
          <div className="space-y-2.5">{education.filter(e => e.degree || e.institution).map(e => (
            <div key={e.id} className="flex justify-between gap-3 text-[11px] pl-7 border-l-2 border-violet-200">
              <div><p className="font-bold text-slate-800">{e.degree || "—"}</p><p className="text-slate-500">{e.institution || "—"}</p></div><div className="text-right text-slate-400 shrink-0"><p className="text-violet-600 font-semibold">{e.year}</p>{e.gpa && <p>GPA: {e.gpa}</p>}</div>
            </div>
          ))}</div>
        </section>
      )}
      {experience.some(e => e.company || e.role) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-black tracking-wider text-violet-600 uppercase mb-3 flex items-center gap-2"><span className="w-5 h-5 rounded bg-violet-600 text-white flex items-center justify-center text-[8px] font-bold">W</span> Work Experience</h4>
          <div className="space-y-3">{experience.filter(e => e.company || e.role).map(e => (
            <div key={e.id} className="text-[11px] pl-7 border-l-2 border-violet-200">
              <div className="flex justify-between gap-3"><p className="font-bold text-slate-800">{e.role || "—"} <span className="font-normal text-slate-500">@ {e.company || "—"}</span></p><p className="text-violet-600 font-semibold shrink-0">{e.duration}</p></div>
              {e.description && <p className="text-slate-600 mt-1 leading-relaxed">{e.description}</p>}
            </div>
          ))}</div>
        </section>
      )}
      <div className="grid grid-cols-2 gap-4">
        {skills.length > 0 && (
          <section>
            <h4 className="text-[10px] font-black tracking-wider text-pink-600 uppercase mb-3 flex items-center gap-2"><span className="w-5 h-5 rounded bg-pink-600 text-white flex items-center justify-center text-[8px] font-bold">S</span> Skills</h4>
            <div className="flex flex-wrap gap-1.5">{skills.map(s => <span key={s} className="px-2 py-1 rounded-lg bg-gradient-to-r from-violet-50 to-pink-50 text-violet-700 text-[10px] font-semibold border border-violet-200">{s}</span>)}</div>
          </section>
        )}
        {languages.length > 0 && (
          <section>
            <h4 className="text-[10px] font-black tracking-wider text-pink-600 uppercase mb-3 flex items-center gap-2"><span className="w-5 h-5 rounded bg-pink-600 text-white flex items-center justify-center text-[8px] font-bold">L</span> Languages</h4>
            <div className="space-y-1">{languages.map(l => <p key={l} className="text-[11px] text-slate-700 font-medium flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-pink-400" /> {l}</p>)}</div>
          </section>
        )}
      </div>
    </div>
  );
}
