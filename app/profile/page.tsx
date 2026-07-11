"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pencil, Save, X, FileText, Bookmark, Briefcase, Sparkles,
  ExternalLink, Trash2, Mail, Phone, MapPin, BadgeCheck, Zap,
  GraduationCap, Globe, Languages, TrendingUp,
  CheckCircle2, Plus, Loader2, Camera, ChevronRight, Upload, FolderOpen,
  Award, Trophy, Code,
} from "lucide-react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { logger } from "@/lib/logger";
import { DataTable, StatusBadge, EmptyState, PageLoader } from "@/components/ui";
import AnimatedAvatar from "@/components/profile/AnimatedAvatar";
import Timeline, { type TimelineEntry } from "@/components/profile/Timeline";
import SkillBars from "@/components/profile/SkillBars";
import AchievementBadges, { DEFAULT_ACHIEVEMENTS, type Achievement } from "@/components/profile/AchievementBadges";
import CertificateCard, { type Certificate } from "@/components/profile/CertificateCard";
import PortfolioCard, { type PortfolioItem } from "@/components/profile/PortfolioCard";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface ProfileInfo {
  name: string;
  email: string;
  phone: string;
  city: string;
  profession: string;
  bio: string;
  linkedin: string;
  website: string;
  photo: string;
}

interface Skill {
  name: string;
  level: number;
  category: string;
}

type ApplicationStatus = "Applied" | "Interview" | "Rejected" | "Hired";

interface Application {
  id: string;
  title: string;
  company: string;
  status: ApplicationStatus;
  appliedDate: string;
}

interface SavedJob {
  id: string;
  title: string;
  company: string;
  url: string;
}

interface SavedDocument {
  id: string;
  type: string;
  date: string;
  status: "Ready" | "Partial" | "Submitted";
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const LS_KEYS = {
  profile: "pakhelper:profile",
  documents: "pakhelper:documents",
  savedJobs: "pakhelper:savedJobs",
  applications: "pakhelper:applications",
};
const PROFILE_API = "/api/profile";

const DEFAULT_PROFILE: ProfileInfo = {
  name: "", email: "", phone: "", city: "", profession: "",
  bio: "", linkedin: "", website: "", photo: "",
};

const APPLICATION_STATUSES: ApplicationStatus[] = ["Applied", "Interview", "Rejected", "Hired"];

const STATUS_EMOJIS: Record<ApplicationStatus, string> = {
  Applied: "✅",
  Interview: "📞",
  Rejected: "❌",
  Hired: "🎉",
};

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    logger.error(`[localStorage] failed to save ${key}:`, err);
  }
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

function ResumeScoreRing({ score }: { score: number }) {
  const [animatedScore, setAnimatedScore] = useState(0);
  const circ = 2 * Math.PI * 54;
  const offset = circ - (animatedScore / 100) * circ;

  useEffect(() => {
    let s = 0;
    const dur = 1500;
    const step = Math.max(1, Math.floor(score / 75));
    const t = setInterval(() => {
      s += step;
      if (s >= score) {
        setAnimatedScore(score);
        clearInterval(t);
      } else {
        setAnimatedScore(s);
      }
    }, dur / 75);
    return () => clearInterval(t);
  }, [score]);

  const color = score >= 80 ? "#2DD4BF" : score >= 60 ? "#FBBF24" : score >= 40 ? "#F97316" : "#F87171";
  const label = score >= 80 ? "Excellent! 🚀" : score >= 60 ? "Good! Keep going" : score >= 40 ? "Needs work" : "Start building";

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="8" />
          <motion.circle
            cx="60" cy="60" r="54"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            style={{ filter: `drop-shadow(0 0 8px ${color}40)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className="text-3xl font-black text-white"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.8, type: "spring", stiffness: 200 }}
          >
            {animatedScore}
          </motion.span>
          <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-wider">Score</span>
        </div>
      </div>
      <div className="rounded-xl bg-white/[0.03] border border-glass-border px-3 py-1.5">
        <p className="text-xs font-bold" style={{ color }}>
          {label}
        </p>
      </div>
    </div>
  );
}

function StatBlock({ icon: Icon, label, value, color }: {
  icon: React.ElementType; label: string; value: number; color: string;
}) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let s = 0;
    const dur = 1000;
    const step = Math.max(1, Math.floor(value / 50));
    const t = setInterval(() => {
      s += step;
      if (s >= value) { setDisplay(value); clearInterval(t); } else setDisplay(s);
    }, dur / 50);
    return () => clearInterval(t);
  }, [value]);

  return (
    <div className="rounded-xl bg-white/[0.03] border border-glass-border p-3.5 text-center group hover:bg-primary/[0.02] hover:border-primary/20 transition-all">
      <div className="flex justify-center mb-1.5">
        <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-glass-border flex items-center justify-center group-hover:bg-primary/10 group-hover:border-primary/20 transition-all">
          <Icon className={`w-4 h-4 ${color}`} />
        </div>
      </div>
      <p className="text-xl font-black text-white tabular-nums">{display}</p>
      <p className="text-[10px] text-text-tertiary font-semibold uppercase tracking-wider">{label}</p>
    </div>
  );
}

function SectionToggle({ icon: Icon, label, color, count }: {
  icon: React.ElementType; label: string; color: string; count?: number;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-xl bg-white/[0.04] border border-glass-border flex items-center justify-center">
        <Icon className={`w-4 h-4 ${color}`} />
      </div>
      <span className="text-sm font-bold text-white">{label}</span>
      {count !== undefined && (
        <span className="text-[10px] text-text-tertiary bg-white/[0.04] px-2 py-0.5 rounded-full">
          {count}
        </span>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function ProfilePage() {
  const { isChecking } = useAuthGuard();
  const [hydrated, setHydrated] = useState(false);
  const [profile, setProfile] = useState<ProfileInfo>(DEFAULT_PROFILE);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileInfo>(DEFAULT_PROFILE);

  const [education, setEducation] = useState<TimelineEntry[]>([]);
  const [experience, setExperience] = useState<TimelineEntry[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>(DEFAULT_ACHIEVEMENTS);

  const [documents, setDocuments] = useState<SavedDocument[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  // ── Computed scores ──────────────────────────────────────────────────

  const completionScore = useMemo(() => {
    let s = 0;
    if (profile.name) s++; if (profile.email) s++; if (profile.phone) s++;
    if (profile.city) s++; if (profile.profession) s++; if (profile.bio) s++;
    if (education.some((e) => e.title)) s++;
    if (experience.some((e) => e.title)) s++;
    if (skills.length > 0) s++;
    if (languages.length > 0) s++;
    return Math.round((s / 10) * 100);
  }, [profile, education, experience, skills, languages]);

  const resumeScore = useMemo(() => {
    let s = 0;
    if (profile.name) s += 10; if (profile.email) s += 5; if (profile.phone) s += 5;
    if (profile.city) s += 5; if (profile.profession) s += 5; if (profile.linkedin) s += 5;
    if (profile.bio && profile.bio.length > 50) s += 10;
    if (education.some((e) => e.title && e.subtitle))
      s += Math.min(education.filter((e) => e.title && e.subtitle).length * 8, 20);
    if (experience.some((e) => e.title && e.subtitle))
      s += Math.min(experience.filter((e) => e.title && e.subtitle).length * 10, 20);
    s += Math.min(skills.length * 3, 15);
    s += Math.min(certificates.length * 5, 15);
    return Math.min(s, 100);
  }, [profile, education, experience, skills, certificates]);

  // ── Sync achievements with profile state ─────────────────────────────

  useEffect(() => {
    if (!hydrated) return;
    const updated = achievements.map((a) => {
      const earned = (() => {
        switch (a.id) {
          case "profile-complete": {
            const fields = [profile.name, profile.email, profile.phone, profile.bio].filter(Boolean).length;
            return fields >= 4;
          }
          case "photo-uploaded": return !!profile.photo;
          case "skills-master": return skills.length >= 10;
          case "first-experience": return experience.length >= 1;
          case "experience-3": return experience.length >= 3;
          case "first-education": return education.length >= 1;
          case "education-2": return education.length >= 2;
          case "first-certificate": return certificates.length >= 1;
          case "certificates-3": return certificates.length >= 3;
          case "first-portfolio": return portfolio.length >= 1;
          case "resume-80": return resumeScore >= 80;
          case "resume-100": return resumeScore >= 100;
          case "profile-100": return completionScore >= 100;
          case "social-links": return !!(profile.linkedin && profile.website);
          default: return a.earned;
        }
      })();
      return {
        ...a,
        earned,
        earnedAt: earned && !a.earned ? new Date().toISOString() : a.earnedAt,
        progress: a.progress
          ? {
              current: (() => {
                switch (a.id) {
                  case "profile-complete": return [profile.name, profile.email, profile.phone, profile.bio].filter(Boolean).length;
                  case "skills-master": return skills.length;
                  case "experience-3": return experience.length;
                  case "education-2": return education.length;
                  case "certificates-3": return certificates.length;
                  case "resume-80":
                  case "resume-100": return resumeScore;
                  case "profile-100": return completionScore;
                  case "social-links": return [profile.linkedin, profile.website].filter(Boolean).length;
                  default: return a.progress?.current ?? 0;
                }
              })(),
              max: a.progress?.max ?? 100,
            }
          : undefined,
      };
    });
    setAchievements(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, education.length, experience.length, skills.length, certificates.length, portfolio.length, resumeScore, completionScore, hydrated]);

  // ── Data loading ─────────────────────────────────────────────────────

  async function fetchProfileFromApi(): Promise<ProfileInfo | null> {
    try {
      const res = await fetch(PROFILE_API, { method: "GET", credentials: "include" });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.success || !data.profile) return null;
      return {
        name: data.profile.name || "",
        email: data.profile.email || "",
        phone: data.profile.phone || "",
        city: data.profile.city || "",
        profession: data.profile.profession || "",
        bio: data.profile.bio || "",
        linkedin: data.profile.linkedin || "",
        website: data.profile.website || "",
        photo: data.profile.photo || "",
      };
    } catch {
      return null;
    }
  }

  async function saveProfileToApi(p: ProfileInfo): Promise<boolean> {
    try {
      const res = await fetch(PROFILE_API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: p.name || undefined,
          email: p.email || undefined,
          phone: p.phone || undefined,
          city: p.city || undefined,
          profession: p.profession || undefined,
          bio: p.bio || undefined,
          linkedin: p.linkedin || undefined,
          website: p.website || undefined,
          photo: p.photo || undefined,
        }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      return data.success === true;
    } catch {
      return false;
    }
  }

  useEffect(() => {
    async function loadAll() {
      const sp = await fetchProfileFromApi();
      if (sp) {
        setProfile(sp);
        setDraft(sp);
        saveToStorage(LS_KEYS.profile, sp);
      } else {
        const c = loadFromStorage(LS_KEYS.profile, DEFAULT_PROFILE);
        setProfile(c);
        setDraft(c);
      }
      // ── Migrate old localStorage formats ──────────────────────────
      const rawEducation = loadFromStorage("pakhelper:education", []);
      setEducation(
        rawEducation.map((e: Record<string, string>) => ({
          id: e.id || uid(),
          title: e.degree || e.title || "",
          subtitle: e.institution || e.subtitle || "",
          date: e.year || e.date || "",
          description: e.description || "",
          location: e.location || "",
          type: "education" as const,
        }))
      );

      const rawExperience = loadFromStorage("pakhelper:experience", []);
      setExperience(
        rawExperience.map((e: Record<string, string>) => ({
          id: e.id || uid(),
          title: e.role || e.title || "",
          subtitle: e.company || e.subtitle || "",
          date: e.duration || e.date || "",
          description: e.description || "",
          location: e.location || "",
          type: "experience" as const,
        }))
      );

      const rawSkills = loadFromStorage("pakhelper:skills", []);
      setSkills(
        Array.isArray(rawSkills)
          ? rawSkills.map((s: string | { name?: string; level?: number; category?: string }) =>
              typeof s === "string"
                ? { name: s, level: 70, category: "Tools" }
                : { name: s.name || "", level: s.level || 70, category: s.category || "Tools" }
            )
          : []
      );
      setLanguages(loadFromStorage("pakhelper:languages", []));
      setCertificates(loadFromStorage("pakhelper:certificates", []));
      setPortfolio(loadFromStorage("pakhelper:portfolio", []));
      setDocuments(loadFromStorage(LS_KEYS.documents, []));
      setSavedJobs(loadFromStorage(LS_KEYS.savedJobs, []));
      setApplications(loadFromStorage(LS_KEYS.applications, []));
      setHydrated(true);
    }
    loadAll();
  }, []);

  // ── Auto-save to localStorage ────────────────────────────────────────

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      saveToStorage("pakhelper:education", education);
      saveToStorage("pakhelper:experience", experience);
      saveToStorage("pakhelper:skills", skills);
      saveToStorage("pakhelper:languages", languages);
      saveToStorage("pakhelper:certificates", certificates);
      saveToStorage("pakhelper:portfolio", portfolio);
    }, 1000);
    return () => clearTimeout(t);
  }, [education, experience, skills, languages, certificates, portfolio, hydrated]);

  // ── Actions ──────────────────────────────────────────────────────────

  const startEdit = () => {
    setDraft(profile);
    setIsEditing(true);
  };
  const cancelEdit = () => {
    setDraft(profile);
    setIsEditing(false);
  };
  const saveProfile = async () => {
    setProfile(draft);
    saveToStorage(LS_KEYS.profile, draft);
    await saveProfileToApi(draft);
    setIsEditing(false);
  };

  const removeDocument = useCallback(
    (id: string) => {
      const u = documents.filter((d) => d.id !== id);
      setDocuments(u);
      saveToStorage(LS_KEYS.documents, u);
    },
    [documents]
  );

  const handleUploadDoc = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      setUploadError("File 10MB se chhoti honi chahiye");
      return;
    }
    setUploadError("");
    const doc: SavedDocument = {
      id: uid(),
      type: f.name,
      date: new Date().toISOString(),
      status: "Ready",
    };
    const u = [...documents, doc];
    setDocuments(u);
    saveToStorage(LS_KEYS.documents, u);
    setUploadOpen(false);
  };

  const removeSavedJob = useCallback(
    (id: string) => {
      const u = savedJobs.filter((j) => j.id !== id);
      setSavedJobs(u);
      saveToStorage(LS_KEYS.savedJobs, u);
    },
    [savedJobs]
  );

  const enhanceWithAI = async (section: string, content: string, onResult: (v: string) => void) => {
    setAiLoading(section);
    try {
      const res = await fetch("/api/ai-improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, content }),
      });
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      if (data.enhanced) onResult(data.enhanced);
    } catch (err) {
      logger.error("AI enhance error:", err);
    } finally {
      setAiLoading(null);
    }
  };

  const inputClass =
    "w-full px-3 py-2.5 rounded-lg border border-glass-border bg-surface text-sm text-white placeholder:text-text-quaternary outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20 transition-all";
  const labelClass = "block text-[10px] font-bold uppercase tracking-wide text-text-tertiary mb-1.5";

  const glassCard =
    "rounded-2xl border border-glass-border bg-gradient-to-br from-surface/80 to-surface/40 backdrop-blur-sm p-5 sm:p-6";
  const sectionTitle =
    "flex items-center gap-2 text-base font-bold text-white mb-4 border-b border-glass-border pb-3";

  // ── Loading state ────────────────────────────────────────────────────

  if (isChecking || !hydrated) return <PageLoader title="Loading profile..." />;

  return (
    <div className="min-h-dvh bg-background pb-20">
      {/* ── Header ────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-glass-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <motion.h1
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2"
          >
            <BadgeCheck className="w-5 h-5 text-primary" /> Premium Profile
          </motion.h1>
          {!isEditing ? (
            <motion.button
              onClick={startEdit}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-primary/20 transition-all"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Profile
            </motion.button>
          ) : (
            <motion.button
              onClick={saveProfile}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 transition-all"
            >
              <Save className="w-3.5 h-3.5" /> Save Changes
            </motion.button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* ═══ LEFT COLUMN ════════════════════════════════════════════ */}
          <div className="space-y-6">
            {/* ── Hero Profile Card ──────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className={`${glassCard} overflow-hidden relative`}
            >
              {/* Background gradients */}
              <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-16 -left-16 w-40 h-40 bg-accent/5 rounded-full blur-3xl pointer-events-none" />

              {!isEditing ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                    <AnimatedAvatar
                      photo={profile.photo}
                      name={profile.name || "?"}
                      size="lg"
                      status={profile.photo ? "verified" : "online"}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                          {profile.name || "Add Your Name"}
                        </h2>
                        {resumeScore >= 80 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Top Profile
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-text-secondary mt-0.5">
                        {profile.profession || "Add your profession"}
                      </p>
                      <div className="flex flex-wrap gap-3 mt-3 text-xs text-text-tertiary">
                        {profile.email && (
                          <span className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-text-quaternary" />
                            {profile.email}
                          </span>
                        )}
                        {profile.phone && (
                          <span className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-text-quaternary" />
                            {profile.phone}
                          </span>
                        )}
                        {profile.city && (
                          <span className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-text-quaternary" />
                            {profile.city}
                          </span>
                        )}
                      </div>
                      {profile.bio && (
                        <p className="text-xs text-text-tertiary mt-3 leading-relaxed max-w-lg border-l-2 border-primary/30 pl-3 italic">
                          {profile.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quick stats chips */}
                  <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-glass-border">
                    {[
                      { icon: GraduationCap, label: "Education", count: education.filter((e) => e.title).length },
                      { icon: Briefcase, label: "Experience", count: experience.filter((e) => e.title).length },
                      { icon: Code, label: "Skills", count: skills.length },
                      { icon: Award, label: "Certificates", count: certificates.length },
                      { icon: Trophy, label: "Achievements", count: achievements.filter((a) => a.earned).length },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center gap-2 rounded-lg bg-white/[0.03] border border-glass-border px-3 py-2 group hover:bg-primary/[0.04] hover:border-primary/20 transition-all"
                      >
                        <item.icon className="w-3.5 h-3.5 text-primary" />
                        <span className="text-[10px] font-semibold text-text-secondary group-hover:text-white transition-colors">
                          {item.count} {item.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Profile completion bar */}
                  <div className="mt-5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Profile Completion</span>
                      <motion.span
                        key={completionScore}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`text-xs font-bold tabular-nums ${
                          completionScore >= 80
                            ? "text-emerald-400"
                            : completionScore >= 50
                            ? "text-amber-400"
                            : "text-rose-400"
                        }`}
                      >
                        {completionScore}%
                      </motion.span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/[0.04] overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full bg-gradient-to-r ${
                          completionScore >= 80
                            ? "from-emerald-500 to-teal-400"
                            : completionScore >= 50
                            ? "from-amber-500 to-orange-400"
                            : "from-rose-500 to-pink-400"
                        }`}
                        initial={{ width: 0 }}
                        animate={{ width: `${completionScore}%` }}
                        transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
                      />
                    </div>
                  </div>
                </>
              ) : (
                /* ── Edit Mode ── */
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-primary" /> Edit Profile
                  </h3>

                  {/* Avatar upload */}
                  <div className="flex items-center gap-4">
                    <AnimatedAvatar
                      photo={draft.photo}
                      name={draft.name || "?"}
                      size="lg"
                      editable
                      onPhotoChange={(photo) => setDraft((p) => ({ ...p, photo }))}
                    />
                    <div className="text-xs text-text-tertiary">
                      <p className="font-semibold text-text-secondary">Profile Photo</p>
                      <p>Click to upload. Max 2MB.</p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {([
                      ["name", "Full Name", "Muhammad Ali"],
                      ["email", "Email", "ali@example.pk"],
                      ["phone", "Phone", "+92 300 1234567"],
                      ["city", "City", "Lahore"],
                      ["profession", "Profession", "Software Engineer"],
                      ["linkedin", "LinkedIn URL", "linkedin.com/in/ali"],
                      ["website", "Website", "https://aliportfolio.pk"],
                    ] as const).map(([field, label, placeholder]) => (
                      <div
                        key={field}
                        className={
                          field === "email" || field === "linkedin" || field === "website"
                            ? "sm:col-span-2"
                            : ""
                        }
                      >
                        <label className={labelClass}>{label}</label>
                        <input
                          className={inputClass}
                          value={(draft as unknown as Record<string, string>)[field]}
                          onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                          placeholder={placeholder}
                        />
                      </div>
                    ))}
                    <div className="sm:col-span-2">
                      <label className={labelClass}>Bio / Summary</label>
                      <textarea
                        className={`${inputClass} resize-none h-20`}
                        value={draft.bio}
                        onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                        placeholder="A brief summary about yourself..."
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <motion.button
                      onClick={saveProfile}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition-all"
                    >
                      <Save className="w-4 h-4" /> Save
                    </motion.button>
                    <motion.button
                      onClick={cancelEdit}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-glass-border hover:bg-white/[0.04] px-5 py-2.5 text-sm font-bold text-text-secondary transition-all"
                    >
                      <X className="w-4 h-4" /> Cancel
                    </motion.button>
                  </div>
                </div>
              )}
            </motion.section>

            {/* ── Collapsible Sections ───────────────────────────────── */}
            {[
              {
                id: "achievements",
                icon: Trophy,
                label: "Achievements",
                color: "text-amber-400",
                content: (
                  <AchievementBadges achievements={achievements} />
                ),
              },
              {
                id: "education",
                icon: GraduationCap,
                label: "Education",
                color: "text-violet-400",
                count: education.filter((e) => e.title).length,
                content: (
                  <Timeline
                    entries={education}
                    onChange={setEducation}
                    type="education"
                  />
                ),
              },
              {
                id: "experience",
                icon: Briefcase,
                label: "Experience",
                color: "text-amber-400",
                count: experience.filter((e) => e.title).length,
                content: (
                  <Timeline
                    entries={experience}
                    onChange={setExperience}
                    type="experience"
                  />
                ),
              },
              {
                id: "skills",
                icon: Code,
                label: "Skills",
                color: "text-violet-400",
                count: skills.length,
                content: (
                  <SkillBars
                    skills={skills}
                    onChange={setSkills}
                    aiLoading={aiLoading}
                    enhanceWithAI={enhanceWithAI}
                  />
                ),
              },
              {
                id: "languages",
                icon: Languages,
                label: "Languages",
                color: "text-indigo-400",
                count: languages.length,
                content: (
                  <LanguagesSection
                    languages={languages}
                    setLanguages={setLanguages}
                  />
                ),
              },
              {
                id: "certificates",
                icon: Award,
                label: "Certificates",
                color: "text-amber-400",
                count: certificates.length,
                content: (
                  <CertificateCard
                    certificates={certificates}
                    onChange={setCertificates}
                  />
                ),
              },
              {
                id: "portfolio",
                icon: Globe,
                label: "Portfolio",
                color: "text-emerald-400",
                count: portfolio.length,
                content: (
                  <PortfolioCard
                    items={portfolio}
                    onChange={setPortfolio}
                  />
                ),
              },
            ].map((section) => (
              <motion.section
                key={section.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className={glassCard}
              >
                <button
                  onClick={() =>
                    setExpandedSection((p) => (p === section.id ? null : section.id))
                  }
                  className="w-full flex items-center justify-between text-left"
                >
                  <SectionToggle
                    icon={section.icon}
                    label={section.label}
                    color={section.color}
                    count={section.count}
                  />
                  <motion.div
                    animate={{
                      rotate: expandedSection === section.id ? 180 : 0,
                    }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronRight className="w-4 h-4 text-text-quaternary" />
                  </motion.div>
                </button>
                <AnimatePresence>
                  {expandedSection === section.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="pt-4 border-t border-glass-border mt-3">
                        {section.content}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            ))}

            {/* ── Documents ──────────────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
              className={glassCard}
            >
              <div className={sectionTitle}>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-amber-400" />
                </div>
                <span className="text-white">Documents</span>
              </div>

              <DataTable
                data={documents}
                columns={[
                  {
                    key: "type",
                    header: "Name",
                    render: (doc) => (
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                          <FileText className="w-3.5 h-3.5 text-amber-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{doc.type}</p>
                          <p className="text-[10px] text-text-tertiary">{formatDate(doc.date)}</p>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    width: "w-24",
                    render: (doc) => <StatusBadge status={doc.status} />,
                  },
                  {
                    key: "actions",
                    header: "",
                    width: "w-12",
                    align: "right",
                    render: (doc) => (
                      <button
                        onClick={() => removeDocument(doc.id)}
                        className="text-text-quaternary hover:text-danger transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ),
                  },
                ]}
                keyExtractor={(doc) => doc.id}
                compact
                emptyState={
                  <EmptyState
                    variant="documents"
                    title="No documents uploaded yet"
                    description="Upload your resume, certificates, or other documents."
                    size="sm"
                    className="!p-6"
                  />
                }
              />

              <div className="mt-4">
                {uploadOpen ? (
                  <div className="rounded-xl border-2 border-dashed border-glass-border bg-surface/30 p-6 text-center">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={handleUploadDoc}
                    />
                    <Upload className="w-8 h-8 text-text-quaternary mx-auto mb-2" />
                    <p className="text-xs text-text-tertiary mb-3">Drop your file here or click to browse</p>
                    {uploadError && <p className="text-xs text-danger mb-2">{uploadError}</p>}
                    <div className="flex items-center justify-center gap-2">
                      <motion.button
                        onClick={() => fileInputRef.current?.click()}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-4 py-2 text-xs font-bold text-white transition-all"
                      >
                        <FolderOpen className="w-3.5 h-3.5" /> Browse Files
                      </motion.button>
                      <button
                        onClick={() => { setUploadOpen(false); setUploadError(""); }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-glass-border hover:bg-white/[0.04] px-4 py-2 text-xs font-bold text-text-secondary transition-all"
                      >
                        <X className="w-3.5 h-3.5" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <motion.button
                    onClick={() => setUploadOpen(true)}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-glass-border hover:border-primary/40 bg-surface/30 hover:bg-primary/5 px-4 py-3 text-xs font-semibold text-text-tertiary hover:text-primary transition-all"
                  >
                    <Upload className="w-4 h-4" /> Upload Document
                  </motion.button>
                )}
              </div>
            </motion.section>

            {/* ── Applications ────────────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.3 }}
              className={glassCard}
            >
              <div className={sectionTitle}>
                <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                  <Briefcase className="w-4 h-4 text-primary" />
                </div>
                <span className="text-white">Applications</span>
              </div>

              {applications.length === 0 ? (
                <EmptyState
                  variant="applications"
                  title="No applications tracked yet"
                  description="Start applying to jobs and they'll appear here."
                  action={{ label: "Find Jobs", href: "/jobs", icon: Briefcase }}
                  size="sm"
                  className="!p-6"
                />
              ) : (
                <DataTable
                  data={applications}
                  columns={[
                    {
                      key: "title",
                      header: "Position",
                      render: (app) => (
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{app.title}</p>
                          <p className="text-[10px] text-text-tertiary">
                            {app.company} • Applied {formatDate(app.appliedDate)}
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: "status",
                      header: "Status",
                      width: "w-20",
                      render: (app) => <StatusBadge status={app.status} />,
                    },
                    {
                      key: "actions",
                      header: "",
                      width: "w-36",
                      render: (app) => (
                        <div className="flex items-center gap-1">
                          {APPLICATION_STATUSES.map((s) => (
                            <button
                              key={s}
                              onClick={() => {
                                const updated = applications.map((a) =>
                                  a.id === app.id ? { ...a, status: s } : a
                                );
                                setApplications(updated);
                                saveToStorage(LS_KEYS.applications, updated);
                              }}
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border transition-all ${
                                app.status === s
                                  ? "bg-primary border-primary text-white"
                                  : "border-glass-border text-text-quaternary hover:border-primary/60 hover:text-white"
                              }`}
                            >
                              {STATUS_EMOJIS[s]}
                            </button>
                          ))}
                          <button
                            onClick={() => {
                              const updated = applications.filter((a) => a.id !== app.id);
                              setApplications(updated);
                              saveToStorage(LS_KEYS.applications, updated);
                            }}
                            className="ml-1 text-text-quaternary hover:text-danger"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ),
                    },
                  ]}
                  keyExtractor={(app) => app.id}
                  compact
                />
              )}
            </motion.section>

            {/* ── Saved Jobs ──────────────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.35 }}
              className={glassCard}
            >
              <div className={sectionTitle}>
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                  <Bookmark className="w-4 h-4 text-rose-400" />
                </div>
                <span className="text-white">Saved Jobs</span>
              </div>

              {savedJobs.length === 0 ? (
                <EmptyState
                  variant="bookmark"
                  title="No saved jobs"
                  description="Save jobs you're interested in and come back later."
                  action={{ label: "Browse Jobs", href: "/jobs", icon: Briefcase }}
                  size="sm"
                  className="!p-6"
                />
              ) : (
                <DataTable
                  data={savedJobs}
                  columns={[
                    {
                      key: "title",
                      header: "Job",
                      render: (job) => (
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{job.title}</p>
                          <p className="text-[10px] text-text-tertiary truncate">{job.company}</p>
                        </div>
                      ),
                    },
                    {
                      key: "actions",
                      header: "",
                      width: "w-28",
                      align: "right",
                      render: (job) => (
                        <div className="flex items-center gap-2">
                          <a
                            href={job.url || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white text-[10px] font-bold transition-all"
                          >
                            Apply <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            onClick={() => removeSavedJob(job.id)}
                            className="text-text-quaternary hover:text-danger transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ),
                    },
                  ]}
                  keyExtractor={(job) => job.id}
                  compact
                />
              )}
            </motion.section>

            {/* ── CV CTA ──────────────────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.4 }}
              className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-accent/5 to-surface/60 p-5 sm:p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center shrink-0">
                    <BadgeCheck className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Build Your Resume</h3>
                    <p className="text-xs text-text-tertiary">Create a professional CV in 4 steps with AI assistance.</p>
                  </div>
                </div>
                <Link
                  href="/cv"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary/25 shrink-0 transition-all"
                >
                  <Sparkles className="w-4 h-4" /> Build CV
                </Link>
              </div>
            </motion.section>
          </div>

          {/* ═══ RIGHT SIDEBAR ═══════════════════════════════════════════ */}
          <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            {/* ── AI Resume Score ─────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className={glassCard}
            >
              <div className={sectionTitle}>
                <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
                <span className="text-white">AI Resume Score</span>
              </div>

              <ResumeScoreRing score={resumeScore} />

              <p className="text-[10px] text-text-tertiary mt-3 leading-relaxed text-center">
                Based on completeness of your profile, education, experience, skills, and certificates.
              </p>

              <div className="mt-4 space-y-1.5 text-left">
                {[
                  { label: "Profile", filled: !!(profile.name && profile.email && profile.phone), max: 30 },
                  { label: "Education", filled: education.some((e) => e.title && e.subtitle), max: 20 },
                  { label: "Experience", filled: experience.some((e) => e.title && e.subtitle), max: 20 },
                  { label: "Skills", filled: skills.length >= 3, max: 15 },
                  { label: "Certificates", filled: certificates.length > 0, max: 15 },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5">
                      {item.filled ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <div className="w-3 h-3 rounded-full border border-text-quaternary" />
                      )}
                      <span className={item.filled ? "text-text-secondary" : "text-text-tertiary"}>
                        {item.label}
                      </span>
                    </span>
                    <span className="text-text-tertiary">
                      {item.filled ? item.max : 0}/{item.max}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* ── Stats ───────────────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className={glassCard}
            >
              <div className={sectionTitle}>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
                <span className="text-white">Stats</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <StatBlock icon={FileText} label="Documents" value={documents.length} color="text-amber-400" />
                <StatBlock icon={Bookmark} label="Saved Jobs" value={savedJobs.length} color="text-rose-400" />
                <StatBlock icon={Briefcase} label="Applications" value={applications.length} color="text-primary" />
                <StatBlock icon={Award} label="Certificates" value={certificates.length} color="text-violet-400" />
              </div>
            </motion.div>

            {/* ── Quick Actions ───────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className={glassCard}
            >
              <div className={sectionTitle}>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-amber-400" />
                </div>
                <span className="text-white">Quick Actions</span>
              </div>
              <div className="space-y-2">
                <Link
                  href="/chat"
                  className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 px-4 py-3 hover:from-primary/20 hover:to-accent/20 transition-all group"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white group-hover:text-primary transition-colors">AI Assistant</p>
                    <p className="text-[10px] text-text-tertiary">Chat to fill forms, find jobs</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-text-quaternary group-hover:text-primary" />
                </Link>
                <Link
                  href="/jobs"
                  className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 px-4 py-3 hover:from-amber-500/20 hover:to-orange-500/20 transition-all group"
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Briefcase className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white group-hover:text-amber-300">Find Jobs</p>
                    <p className="text-[10px] text-text-tertiary">Search & apply with AI</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-text-quaternary group-hover:text-amber-400" />
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
}

// ─── Languages Section ──────────────────────────────────────────────────────

function LanguagesSection({
  languages,
  setLanguages,
}: {
  languages: string[];
  setLanguages: React.Dispatch<React.SetStateAction<string[]>>;
}) {
  const [inp, setInp] = useState("");
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = inp.trim();
    if (v && !languages.includes(v)) setLanguages((p) => [...p, v]);
    setInp("");
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-glass-border bg-surface text-sm text-white placeholder:text-text-quaternary outline-none focus:border-primary/40 transition-all";

  return (
    <div>
      <form onSubmit={add} className="flex gap-2 mb-3">
        <input
          className={inputClass}
          value={inp}
          onChange={(e) => setInp(e.target.value)}
          placeholder="e.g. Urdu, English, Punjabi"
        />
        <button
          type="submit"
          className="shrink-0 w-9 h-9 rounded-lg bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white flex items-center justify-center"
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {languages.length === 0 && (
          <div className="flex flex-col items-center justify-center w-full py-6 text-center">
            <Languages className="w-6 h-6 text-indigo-400/50 mb-2" />
            <p className="text-xs text-text-tertiary">No languages added yet</p>
          </div>
        )}
        <AnimatePresence>
          {languages.map((l) => (
            <motion.span
              key={l}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="inline-flex items-center gap-1.5 bg-indigo-500/10 text-indigo-300 text-xs font-medium px-3 py-1.5 rounded-full border border-indigo-500/20"
            >
              {l}
              <button
                onClick={() => setLanguages((p) => p.filter((x) => x !== l))}
                className="text-indigo-400/60 hover:text-danger"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
