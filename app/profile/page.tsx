"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuthGuard } from "@/lib/use-auth-guard";
import {
  Pencil,
  Save,
  X,
  FileText,
  Bookmark,
  Briefcase,
  Sparkles,
  ExternalLink,
  Trash2,
  Mail,
  Phone,
  MapPin,
  BadgeCheck,
  Zap,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────
interface ProfileInfo {
  name: string;
  email: string;
  phone: string;
  city: string;
  profession: string;
}

interface SavedDocument {
  id: string;
  type: string; // e.g. "NADRA", "Passport", "FBR"
  date: string; // ISO date string
  status: "Ready" | "Partial" | "Submitted";
}

interface SavedJob {
  id: string;
  title: string;
  company: string;
  url: string;
}

type ApplicationStatus = "Applied" | "Interview" | "Rejected" | "Hired";

interface Application {
  id: string;
  title: string;
  company: string;
  status: ApplicationStatus;
  appliedDate: string;
}

// ─── localStorage keys ───────────────────────────────────────────────────────
const LS_KEYS = {
  profile: "pakhelper:profile",
  documents: "pakhelper:documents",
  savedJobs: "pakhelper:savedJobs",
  applications: "pakhelper:applications",
};

// ─── API helpers with localStorage fallback ───────────────────────────────────

const PROFILE_API = "/api/profile";

async function fetchProfileFromApi(): Promise<ProfileInfo | null> {
  try {
    const res = await fetch(PROFILE_API, {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.success || !data.profile) return null;
    return {
      name: data.profile.name || "",
      email: data.profile.email || "",
      phone: data.profile.phone || "",
      city: data.profile.city || "",
      profession: data.profile.profession || "",
    };
  } catch {
    return null; // Offline or network error — fall back to localStorage
  }
}

async function saveProfileToApi(profile: ProfileInfo): Promise<boolean> {
  try {
    const res = await fetch(PROFILE_API, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: profile.name || undefined,
        email: profile.email || undefined,
        phone: profile.phone || undefined,
        city: profile.city || undefined,
        profession: profile.profession || undefined,
      }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}

// ─── Auto-fill mapping (profile field → form fields it fills) ──────────────
const AUTO_FILL_MAP: Record<string, { label: string; forms: string }> = {
  name: { label: "Naam", forms: "NADRA, Passport, FBR, Job, University forms" },
  email: { label: "Email", forms: "Job, University, HEC Scholarship forms" },
  phone: { label: "Phone", forms: "Job, Passport, University, FBR forms" },
  city: { label: "Shehar", forms: "NADRA, Job, Driving License, Domicile forms" },
  profession: { label: "Profession", forms: "Job forms (experience, skills)" },
};

// ─── Defaults / seed data (used only if nothing in localStorage yet) ────────
const DEFAULT_PROFILE: ProfileInfo = {
  name: "",
  email: "",
  phone: "",
  city: "",
  profession: "",
};

const STATUS_OPTIONS: ApplicationStatus[] = ["Applied", "Interview", "Rejected", "Hired"];

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  Applied: "bg-slate-700/60 text-slate-200 border-slate-600",
  Interview: "bg-amber-500/15 text-amber-400 border-amber-500/40",
  Rejected: "bg-rose-500/15 text-rose-400 border-rose-500/40",
  Hired: "bg-emerald-500/15 text-emerald-400 border-emerald-500/40",
};

const DOC_STATUS_STYLES: Record<string, string> = {
  Ready: "bg-emerald-500/15 text-emerald-400 border-emerald-500/40",
  Partial: "bg-amber-500/15 text-amber-400 border-amber-500/40",
  Submitted: "bg-teal-500/15 text-teal-400 border-teal-500/40",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`[localStorage] failed to save ${key}:`, err);
  }
}

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "??"
  );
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

export default function ProfilePage() {
  const { isChecking } = useAuthGuard();
  const [hydrated, setHydrated] = useState(false);

  const [profile, setProfile] = useState<ProfileInfo>(DEFAULT_PROFILE);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileInfo>(DEFAULT_PROFILE);

  const [documents, setDocuments] = useState<SavedDocument[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);

  // ── Load everything: try API first, fall back to localStorage ──
  useEffect(() => {
    async function loadProfile() {
      // Try fetching from server first
      const serverProfile = await fetchProfileFromApi();

      if (serverProfile) {
        setProfile(serverProfile);
        setDraft(serverProfile);
        // Also update localStorage as cache for offline use
        saveToStorage(LS_KEYS.profile, serverProfile);
      } else {
        // Offline or no auth — fall back to localStorage
        const cached = loadFromStorage(LS_KEYS.profile, DEFAULT_PROFILE);
        setProfile(cached);
        setDraft(cached);
      }

      setDocuments(loadFromStorage(LS_KEYS.documents, []));
      setSavedJobs(loadFromStorage(LS_KEYS.savedJobs, []));
      setApplications(loadFromStorage(LS_KEYS.applications, []));
      setHydrated(true);
    }

    loadProfile();
  }, []);

  // ── Profile edit handlers ──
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

    // Always save to localStorage (offline-first cache)
    saveToStorage(LS_KEYS.profile, draft);

    // Try API in the background; silently fall back if offline
    await saveProfileToApi(draft);

    setIsEditing(false);
  };

  // ── Document handlers ──
  const removeDocument = useCallback(
    (id: string) => {
      const updated = documents.filter((d) => d.id !== id);
      setDocuments(updated);
      saveToStorage(LS_KEYS.documents, updated);
    },
    [documents]
  );

  // ── Saved job handlers ──
  const removeSavedJob = useCallback(
    (id: string) => {
      const updated = savedJobs.filter((j) => j.id !== id);
      setSavedJobs(updated);
      saveToStorage(LS_KEYS.savedJobs, updated);
    },
    [savedJobs]
  );

  // ── Application tracker handlers ──
  const updateApplicationStatus = useCallback(
    (id: string, status: ApplicationStatus) => {
      const updated = applications.map((a) => (a.id === id ? { ...a, status } : a));
      setApplications(updated);
      saveToStorage(LS_KEYS.applications, updated);
    },
    [applications]
  );

  const removeApplication = useCallback(
    (id: string) => {
      const updated = applications.filter((a) => a.id !== id);
      setApplications(updated);
      saveToStorage(LS_KEYS.applications, updated);
    },
    [applications]
  );

  if (isChecking) {
    return (
      <div className="min-h-dvh bg-navy-950 bg-[#0a1022] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="min-h-dvh bg-navy-950 bg-[#0a1022] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-navy-950 bg-[#0a1022] pb-16">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-10 border-b border-slate-800/70 bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-16 flex items-center">
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            Mera Profile <span aria-hidden>👤</span>
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* ── 1. Auto-fill info banner ─────────────────────────────────── */}
        <div className="rounded-2xl border border-teal-700/30 bg-gradient-to-br from-teal-600/8 to-emerald-600/5 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-teal-500/15 border border-teal-500/30 flex items-center justify-center shrink-0 mt-0.5">
              <Zap className="w-4 h-4 text-teal-400" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-white">Auto-Fill Forms 🤖</h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Aapki saved profile info automatically NADRA, Passport, FBR, Job, University aur dosray forms mein fill ho jayegi.
                Chat mein ja kar "CNIC renew karni hai" ya "Job apply karna hai" bolein — form pehle se filled hoga! 🚀
              </p>
              <Link
                href="/chat"
                className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-semibold transition-all active:scale-95"
              >
                <Zap className="w-3 h-3" />
                Try Karein
              </Link>
            </div>
          </div>
        </div>

        {/* ── 2. Profile header / edit form ────────────────────────────── */}
        <section className="rounded-2xl border border-slate-800 bg-navy-900/60 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-full bg-teal-600/20 border border-teal-600/40 text-teal-400 font-extrabold text-xl sm:text-2xl flex items-center justify-center">
              {initials(profile.name || "Aap")}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-bold text-white truncate flex items-center gap-2">
                {profile.name || "Apna Naam Add Karo"}
                {profile.name && (
                  <span
                    title={AUTO_FILL_MAP.name?.forms}
                    className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 whitespace-nowrap"
                  >
                    Auto-fill
                  </span>
                )}
              </h2>
              <p className="text-sm text-slate-400 truncate">
                {profile.email || "Email add karein"}
              </p>
              {profile.profession && (
                <p className="text-xs text-teal-400 font-semibold mt-1 flex items-center gap-1.5">
                  {profile.profession}
                  <span
                    title={AUTO_FILL_MAP.profession?.forms}
                    className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 whitespace-nowrap"
                  >
                    Auto-fill
                  </span>
                </p>
              )}
            </div>
            {!isEditing && (
              <button
                onClick={startEdit}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-700 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Karo
              </button>
            )}
          </div>

          {isEditing && (
            <div className="mt-5 pt-5 border-t border-slate-800 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                    Naam
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-700 bg-navy-950 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Muhammad Ali"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                    Phone
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-700 bg-navy-950 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    placeholder="+92 300 1234567"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                    City
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-700 bg-navy-950 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    value={draft.city}
                    onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                    placeholder="Lahore"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                    Profession
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-700 bg-navy-950 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    value={draft.profession}
                    onChange={(e) => setDraft({ ...draft, profession: e.target.value })}
                    placeholder="Software Engineer"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                    Email
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-700 bg-navy-950 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                    placeholder="ali@example.pk"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={saveProfile}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 px-5 py-2.5 text-sm font-bold text-white transition-colors active:scale-95"
                >
                  <Save className="w-4 h-4" />
                  Save Karo
                </button>
                <button
                  onClick={cancelEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 hover:bg-slate-800 px-5 py-2.5 text-sm font-bold text-slate-200 transition-colors active:scale-95"
                >
                  <X className="w-4 h-4" />
                  Cancel
                </button>
              </div>
            </div>
          )}

          {!isEditing && (profile.phone || profile.city) && (
            <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4 pt-4 border-t border-slate-800 text-xs text-slate-400">
              {profile.email && (
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  {profile.email}
                  <span
                    title={AUTO_FILL_MAP.email?.forms}
                    className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 whitespace-nowrap"
                  >
                    Auto-fill
                  </span>
                </span>
              )}
              {profile.phone && (
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  {profile.phone}
                  <span
                    title={AUTO_FILL_MAP.phone?.forms}
                    className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 whitespace-nowrap"
                  >
                    Auto-fill
                  </span>
                </span>
              )}
              {profile.city && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.city}
                  <span
                    title={AUTO_FILL_MAP.city?.forms}
                    className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 whitespace-nowrap"
                  >
                    Auto-fill
                  </span>
                </span>
              )}
            </div>
          )}
        </section>

        {/* ── 2. Saved Documents ───────────────────────────────────────── */}
        <section className="rounded-2xl border border-slate-800 bg-navy-900/60 p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-white mb-4">
            <FileText className="w-4 h-4 text-teal-400" />
            Saved Documents
          </h3>

          {documents.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              Abhi tak koi saved form nahi hai.
            </p>
          ) : (
            <div className="space-y-2.5">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{doc.type}</p>
                    <p className="text-xs text-slate-500">{formatDate(doc.date)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        DOC_STATUS_STYLES[doc.status] ?? DOC_STATUS_STYLES.Ready
                      }`}
                    >
                      {doc.status}
                    </span>
                    <button className="text-xs font-bold text-teal-400 hover:text-teal-300 px-2 py-1">
                      Open
                    </button>
                    <button
                      onClick={() => removeDocument(doc.id)}
                      aria-label="Delete document"
                      className="text-slate-600 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── 3. Saved Jobs ────────────────────────────────────────────── */}
        <section className="rounded-2xl border border-slate-800 bg-navy-900/60 p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-white mb-4">
            <Bookmark className="w-4 h-4 text-teal-400" />
            Saved Jobs
          </h3>

          {savedJobs.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              Koi job bookmark nahi ki gayi.{" "}
              <Link href="/jobs" className="text-teal-400 hover:underline">
                Jobs dhundo
              </Link>
            </p>
          ) : (
            <div className="space-y-2.5">
              {savedJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{job.title}</p>
                    <p className="text-xs text-slate-500 truncate">{job.company}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={job.url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold rounded-lg bg-teal-600 hover:bg-teal-500 text-white px-3 py-1.5 transition-colors"
                    >
                      Apply
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      onClick={() => removeSavedJob(job.id)}
                      aria-label="Remove saved job"
                      className="text-slate-600 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── 4. Application Tracker ───────────────────────────────────── */}
        <section className="rounded-2xl border border-slate-800 bg-navy-900/60 p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-white mb-4">
            <Briefcase className="w-4 h-4 text-teal-400" />
            Application Tracker
          </h3>

          {applications.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              Abhi tak koi job apply track nahi ki gayi.
            </p>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => (
                <div key={app.id} className="rounded-xl border border-slate-800 px-4 py-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{app.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {app.company} • Applied {formatDate(app.appliedDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full border whitespace-nowrap ${STATUS_STYLES[app.status]}`}
                      >
                        {app.status}
                      </span>
                      <button
                        onClick={() => removeApplication(app.id)}
                        aria-label="Remove application"
                        className="text-slate-600 hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_OPTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => updateApplicationStatus(app.id, s)}
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-colors ${
                          app.status === s
                            ? "bg-teal-600 border-teal-600 text-white"
                            : "border-slate-700 text-slate-400 hover:border-teal-600/60 hover:text-white"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── 5. CV Section ────────────────────────────────────────────── */}
        <section className="rounded-2xl border border-teal-700/40 bg-gradient-to-br from-teal-600/10 to-navy-900/60 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-teal-600/20 border border-teal-600/40 flex items-center justify-center shrink-0">
              <BadgeCheck className="w-5 h-5 text-teal-400" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">CV Banana Hai?</h3>
              <p className="text-xs text-slate-400">
                4 steps mein professional CV banao aur PDF download karo.
              </p>
            </div>
          </div>
          <Link
            href="/cv"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 px-5 py-2.5 text-sm font-bold text-white transition-colors active:scale-95 shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            CV Banao
          </Link>
        </section>
      </main>
    </div>
  );
}
