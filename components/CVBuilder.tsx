"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Download,
  Sparkles,
  User,
  GraduationCap,
  Briefcase,
  Wrench,
  CheckCircle2,
  Save,
  Loader2,
  Undo2,
  Paintbrush,
  Eye,
} from "lucide-react";
import { localGet, localSet } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────
interface PersonalInfo {
  name: string;
  email: string;
  phone: string;
  city: string;
  linkedin: string;
  summary: string;
  photo?: string;
}

interface EducationEntry {
  id: string;
  degree: string;
  institution: string;
  year: string;
  gpa: string;
}

interface ExperienceEntry {
  id: string;
  company: string;
  role: string;
  duration: string;
  description: string;
}

type CvTemplate = "modern" | "classic" | "creative";

interface CvData {
  template: CvTemplate;
  personal: PersonalInfo;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: string[];
  languages: string[];
}

const STEPS = [
  { label: "Personal Info", icon: User },
  { label: "Education", icon: GraduationCap },
  { label: "Experience", icon: Briefcase },
  { label: "Skills + Languages", icon: Wrench },
] as const;

const TEMPLATES = [
  { id: "modern" as CvTemplate, label: "Modern", desc: "Clean & minimal", gradient: "from-teal-600 to-emerald-600" },
  { id: "classic" as CvTemplate, label: "Classic", desc: "Traditional serif", gradient: "from-blue-600 to-indigo-600" },
  { id: "creative" as CvTemplate, label: "Creative", desc: "Bold & vibrant", gradient: "from-violet-600 to-pink-600" },
];

const STORAGE_KEY = "pakhelper_cv_draft";
const RESUME_API = "/api/resume";

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function emptyEducation(): EducationEntry {
  return { id: uid(), degree: "", institution: "", year: "", gpa: "" };
}

function emptyExperience(): ExperienceEntry {
  return { id: uid(), company: "", role: "", duration: "", description: "" };
}

function defaultCvData(): CvData {
  return {
    template: "modern",
    personal: { name: "", email: "", phone: "", city: "", linkedin: "", summary: "", photo: "" },
    education: [emptyEducation()],
    experience: [emptyExperience()],
    skills: [],
    languages: [],
  };
}

// ─── Shared field styles ─────────────────────────────────────────────────────
const inputClass =
  "w-full px-3 py-2.5 rounded-lg border border-slate-700 bg-navy-950 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500 transition-colors";
const labelClass = "block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5";

// ─── AI Enhance Button ───────────────────────────────────────────────────────
function AiEnhanceButton({
  onEnhance,
  loading,
}: {
  onEnhance: () => void;
  loading: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onEnhance}
      disabled={loading}
      whileTap={{ scale: 0.9 }}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-[10px] font-bold hover:from-teal-500 hover:to-emerald-500 transition-all disabled:opacity-50 shadow-sm"
    >
      {loading ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <Sparkles className="w-3 h-3" />
      )}
      Improve with AI
    </motion.button>
  );
}

// ─── Photo Upload Component ──────────────────────────────────────────────────
function PhotoUploader({
  photo,
  onPhotoChange,
}: {
  photo: string | undefined;
  onPhotoChange: (dataUrl: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert("Photo 2MB se chhoti honi chahiye");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) onPhotoChange(ev.target.result as string);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="sm:col-span-2 flex items-center gap-4">
      <div className="relative">
        <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-slate-700 bg-navy-950 flex items-center justify-center">
          {photo ? (
            <img src={photo} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <User className="w-8 h-8 text-slate-500" />
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <motion.button
          type="button"
          onClick={() => inputRef.current?.click()}
          whileTap={{ scale: 0.9 }}
          className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-teal-600 hover:bg-teal-500 text-white flex items-center justify-center shadow-lg border-2 border-navy-950 transition-colors"
          title="Photo lagayein"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
        </motion.button>
        {photo && (
          <motion.button
            type="button"
            onClick={() => onPhotoChange("")}
            whileTap={{ scale: 0.9 }}
            className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg border-2 border-navy-950 transition-colors"
            title="Photo hatao"
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </motion.button>
        )}
      </div>
      <div className="text-xs text-slate-500">
        <p className="font-semibold text-slate-300">Profile Photo</p>
        <p>Click + to upload. Max 2MB.</p>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// TEMPLATE PREVIEWS
// ═════════════════════════════════════════════════════════════════════════════

function ModernPreview({ data }: { data: CvData }) {
  const { personal, education, experience, skills, languages } = data;
  return (
    <div className="font-sans">
      <div className="bg-gradient-to-r from-teal-700 to-emerald-700 -mx-8 -mt-8 px-8 pt-8 pb-6 mb-6">
        <div className="flex items-center gap-5 mb-3">
          {personal.photo ? (
            <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white/40 shrink-0 shadow-lg">
              <img src={personal.photo} alt="Profile" className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full bg-white/15 border-2 border-white/40 flex items-center justify-center text-white text-xl font-bold shrink-0">
              {personal.name
                ? personal.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
                : "?"}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              {personal.name || "Aapka Naam"}
            </h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-teal-100 mt-2">
              {personal.email && <span>✉ {personal.email}</span>}
              {personal.phone && <span>📞 {personal.phone}</span>}
              {personal.city && <span>📍 {personal.city}</span>}
              {personal.linkedin && <span>🔗 {personal.linkedin}</span>}
            </div>
            {personal.summary && (
              <p className="text-xs text-teal-50/80 mt-3 leading-relaxed max-w-lg">{personal.summary}</p>
            )}
          </div>
        </div>
      </div>

      {education.some((e) => e.degree || e.institution) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-widest text-teal-600 uppercase mb-3 flex items-center gap-2">
            <span className="w-4 h-px bg-teal-600" /> Education
          </h4>
          <div className="space-y-3">
            {education.filter((e) => e.degree || e.institution).map((e) => (
              <div key={e.id} className="flex justify-between gap-3 text-[11px]">
                <div>
                  <p className="font-bold text-slate-800">{e.degree || "—"}</p>
                  <p className="text-slate-500">{e.institution || "—"}</p>
                </div>
                <div className="text-right text-slate-400 shrink-0">
                  <p>{e.year}</p>
                  {e.gpa && <p className="font-semibold text-teal-600">GPA: {e.gpa}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {experience.some((e) => e.company || e.role) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-widest text-teal-600 uppercase mb-3 flex items-center gap-2">
            <span className="w-4 h-px bg-teal-600" /> Experience
          </h4>
          <div className="space-y-3">
            {experience.filter((e) => e.company || e.role).map((e) => (
              <div key={e.id} className="text-[11px]">
                <div className="flex justify-between gap-3">
                  <p className="font-bold text-slate-800">
                    {e.role || "—"} <span className="font-normal text-slate-500">@ {e.company || "—"}</span>
                  </p>
                  <p className="text-slate-400 shrink-0">{e.duration}</p>
                </div>
                {e.description && <p className="text-slate-600 mt-1 leading-relaxed">{e.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {skills.length > 0 && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-widest text-teal-600 uppercase mb-3 flex items-center gap-2">
            <span className="w-4 h-px bg-teal-600" /> Skills
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <span key={s} className="px-2.5 py-1 rounded-md bg-teal-50 text-teal-700 text-[10px] font-semibold border border-teal-200">
                {s}
              </span>
            ))}
          </div>
        </section>
      )}

      {languages.length > 0 && (
        <section>
          <h4 className="text-[10px] font-bold tracking-widest text-teal-600 uppercase mb-3 flex items-center gap-2">
            <span className="w-4 h-px bg-teal-600" /> Languages
          </h4>
          <p className="text-[11px] text-slate-700">{languages.join("  •  ")}</p>
        </section>
      )}
    </div>
  );
}

function ClassicPreview({ data }: { data: CvData }) {
  const { personal, education, experience, skills, languages } = data;
  return (
    <div className="font-serif">
      <div className="text-center border-b-2 border-slate-800 pb-4 mb-5 -mx-8 px-8">
        <div className="flex justify-center mb-3">
          {personal.photo ? (
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-slate-300 shadow-md">
              <img src={personal.photo} alt="Profile" className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="w-20 h-20 rounded-full bg-slate-100 border-2 border-slate-300 flex items-center justify-center text-slate-400 text-lg font-bold">
              {personal.name
                ? personal.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
                : "?"}
            </div>
          )}
        </div>
        <h2 className="text-3xl font-bold text-slate-900 uppercase tracking-widest">
          {personal.name || "Aapka Naam"}
        </h2>
        <div className="flex justify-center flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500 mt-2 uppercase tracking-wider">
          {personal.email && <span>{personal.email}</span>}
          {personal.phone && <span>| {personal.phone}</span>}
          {personal.city && <span>| {personal.city}</span>}
          {personal.linkedin && <span>| {personal.linkedin}</span>}
        </div>
      </div>
      {personal.summary && (
        <p className="text-[11px] text-slate-600 italic mb-5 leading-relaxed text-center max-w-md mx-auto">
          {personal.summary}
        </p>
      )}
      {education.some((e) => e.degree || e.institution) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Education</h4>
          <div className="space-y-3">
            {education.filter((e) => e.degree || e.institution).map((e) => (
              <div key={e.id} className="flex justify-between gap-3 text-[11px]">
                <div>
                  <p className="font-bold text-slate-800">{e.degree || "—"}</p>
                  <p className="text-slate-500 italic">{e.institution || "—"}</p>
                </div>
                <div className="text-right text-slate-400 shrink-0">
                  <p>{e.year}</p>
                  {e.gpa && <p className="font-semibold">GPA: {e.gpa}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {experience.some((e) => e.company || e.role) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Experience</h4>
          <div className="space-y-3">
            {experience.filter((e) => e.company || e.role).map((e) => (
              <div key={e.id} className="text-[11px]">
                <div className="flex justify-between gap-3">
                  <p className="font-bold text-slate-800">
                    {e.role || "—"} <span className="font-normal italic text-slate-500">— {e.company || "—"}</span>
                  </p>
                  <p className="text-slate-400 shrink-0">{e.duration}</p>
                </div>
                {e.description && <p className="text-slate-600 mt-1 leading-relaxed">{e.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
      {skills.length > 0 && (
        <section className="mb-5">
          <h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Skills</h4>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-700">
            {skills.map((s) => (
              <span key={s} className="before:content-['▸'] before:text-slate-400 before:mr-1">{s}</span>
            ))}
          </div>
        </section>
      )}
      {languages.length > 0 && (
        <section>
          <h4 className="text-[10px] font-bold tracking-[0.2em] text-slate-800 uppercase mb-3 border-b border-slate-300 pb-1">Languages</h4>
          <p className="text-[11px] text-slate-600">{languages.join("  |  ")}</p>
        </section>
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
            <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white/40 shrink-0 shadow-lg">
              <img src={personal.photo} alt="Profile" className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-white text-2xl font-bold backdrop-blur-sm border border-white/30">
              {personal.name
                ? personal.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
                : "?"}
            </div>
          )}
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">{personal.name || "Aapka Naam"}</h2>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-pink-100 mt-1">
              {personal.email && <span>{personal.email}</span>}
              {personal.phone && <span>• {personal.phone}</span>}
              {personal.city && <span>• {personal.city}</span>}
            </div>
            {personal.linkedin && <p className="text-[10px] text-pink-200 mt-0.5">{personal.linkedin}</p>}
          </div>
        </div>
        {personal.summary && (
          <p className="text-[11px] text-white/80 mt-3 leading-relaxed italic">{personal.summary}</p>
        )}
      </div>
      {education.some((e) => e.degree || e.institution) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-black tracking-wider text-violet-600 uppercase mb-3 flex items-center gap-2">
            <span className="w-5 h-5 rounded bg-violet-600 text-white flex items-center justify-center text-[8px] font-bold">E</span> Education
          </h4>
          <div className="space-y-2.5">
            {education.filter((e) => e.degree || e.institution).map((e) => (
              <div key={e.id} className="flex justify-between gap-3 text-[11px] pl-7 border-l-2 border-violet-200">
                <div>
                  <p className="font-bold text-slate-800">{e.degree || "—"}</p>
                  <p className="text-slate-500">{e.institution || "—"}</p>
                </div>
                <div className="text-right text-slate-400 shrink-0">
                  <p className="text-violet-600 font-semibold">{e.year}</p>
                  {e.gpa && <p>GPA: {e.gpa}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {experience.some((e) => e.company || e.role) && (
        <section className="mb-5">
          <h4 className="text-[10px] font-black tracking-wider text-violet-600 uppercase mb-3 flex items-center gap-2">
            <span className="w-5 h-5 rounded bg-violet-600 text-white flex items-center justify-center text-[8px] font-bold">W</span> Work Experience
          </h4>
          <div className="space-y-3">
            {experience.filter((e) => e.company || e.role).map((e) => (
              <div key={e.id} className="text-[11px] pl-7 border-l-2 border-violet-200">
                <div className="flex justify-between gap-3">
                  <p className="font-bold text-slate-800">
                    {e.role || "—"} <span className="font-normal text-slate-500">@ {e.company || "—"}</span>
                  </p>
                  <p className="text-violet-600 font-semibold shrink-0">{e.duration}</p>
                </div>
                {e.description && <p className="text-slate-600 mt-1 leading-relaxed">{e.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="grid grid-cols-2 gap-4">
        {skills.length > 0 && (
          <section>
            <h4 className="text-[10px] font-black tracking-wider text-pink-600 uppercase mb-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-pink-600 text-white flex items-center justify-center text-[8px] font-bold">S</span> Skills
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s) => (
                <span key={s} className="px-2 py-1 rounded-lg bg-gradient-to-r from-violet-50 to-pink-50 text-violet-700 text-[10px] font-semibold border border-violet-200">{s}</span>
              ))}
            </div>
          </section>
        )}
        {languages.length > 0 && (
          <section>
            <h4 className="text-[10px] font-black tracking-wider text-pink-600 uppercase mb-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-pink-600 text-white flex items-center justify-center text-[8px] font-bold">L</span> Languages
            </h4>
            <div className="space-y-1">
              {languages.map((l) => (
                <p key={l} className="text-[11px] text-slate-700 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-400" /> {l}
                </p>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN CV BUILDER
// ═════════════════════════════════════════════════════════════════════════════
export default function CVBuilder() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [template, setTemplate] = useState<CvTemplate>("modern");
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [personal, setPersonal] = useState<PersonalInfo>({
    name: "", email: "", phone: "", city: "", linkedin: "", summary: "", photo: "",
  });
  const [education, setEducation] = useState<EducationEntry[]>([emptyEducation()]);
  const [experience, setExperience] = useState<ExperienceEntry[]>([emptyExperience()]);
  const [skills, setSkills] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [langInput, setLangInput] = useState("");

  const resumeIdRef = useRef<string | null>(null);
  const isInitialMount = useRef(true);

  // ── Hydrate: try API first, fall back to localStorage ──────────────────────
  useEffect(() => {
    async function loadResume() {
      try {
        const res = await fetch(RESUME_API, {
          method: "GET",
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.resumes && data.resumes.length > 0) {
            // Load the most recent resume
            const latest = data.resumes[0];
            resumeIdRef.current = latest.id;
            const cvData = latest.content as CvData | null;
            if (cvData) {
              setTemplate(cvData.template || "modern");
              setPersonal(cvData.personal || defaultCvData().personal);
              setEducation(cvData.education?.length > 0 ? cvData.education : [emptyEducation()]);
              setExperience(cvData.experience?.length > 0 ? cvData.experience : [emptyExperience()]);
              setSkills(cvData.skills || []);
              setLanguages(cvData.languages || []);
              // Also cache in localStorage for offline fallback
              localSet(STORAGE_KEY, cvData);
              setHydrated(true);
              return;
            }
          }
        }
      } catch {
        // Offline or not authenticated — fall through to localStorage
      }

      // Fall back to localStorage cache
      const saved = localGet<CvData | null>(STORAGE_KEY, null);
      if (saved) {
        setTemplate(saved.template);
        setPersonal(saved.personal);
        setEducation(saved.education.length > 0 ? saved.education : [emptyEducation()]);
        setExperience(saved.experience.length > 0 ? saved.experience : [emptyExperience()]);
        setSkills(saved.skills);
        setLanguages(saved.languages);
      }
      setHydrated(true);
    }

    loadResume();
  }, []);

  // ── Derive resume title from personal name ───────────────────────────────
  const resumeTitle = personal.name.trim()
    ? `${personal.name.trim()} — CV`
    : "Untitled CV";

  // ── Save to API (silent fallback) ─────────────────────────────────────────
  const saveToApi = useCallback(async (data: CvData) => {
    try {
      const body = {
        title: resumeTitle,
        content: data as unknown as Record<string, unknown>,
      };

      let res: Response;
      if (resumeIdRef.current) {
        // Existing resume — update via PUT
        res = await fetch(`${RESUME_API}?id=${resumeIdRef.current}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        });
      } else {
        // New resume — create via POST
        res = await fetch(RESUME_API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        });
      }

      if (res.ok) {
        const result = await res.json();
        if (result.success && result.resume?.id) {
          resumeIdRef.current = result.resume.id;
        }
      }
    } catch {
      // Offline — save to API will retry on next change
    }
  }, [resumeTitle]);

  // ── Auto-save to localStorage + API with debounce ─────────────────────────
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveDraft = useCallback(() => {
    const data: CvData = { template, personal, education, experience, skills, languages };
    // Always save to localStorage first (offline cache)
    localSet(STORAGE_KEY, data);
    // Try API in background
    saveToApi(data);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1500);
  }, [template, personal, education, experience, skills, languages, saveToApi]);

  useEffect(() => {
    if (!hydrated) return;
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(saveDraft, 1500);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [template, personal, education, experience, skills, languages, hydrated, saveDraft]);

  const progress = useMemo(() => ((step + 1) / STEPS.length) * 100, [step]);

  const goNext = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const goBack = () => setStep((s) => Math.max(0, s - 1));

  // ── Education handlers ──
  const updateEducation = (id: string, key: keyof EducationEntry, value: string) => {
    setEducation((prev) => prev.map((e) => (e.id === id ? { ...e, [key]: value } : e)));
  };
  const addEducation = () => setEducation((prev) => [...prev, emptyEducation()]);
  const removeEducation = (id: string) =>
    setEducation((prev) => (prev.length > 1 ? prev.filter((e) => e.id !== id) : prev));

  // ── Experience handlers ──
  const updateExperience = (id: string, key: keyof ExperienceEntry, value: string) => {
    setExperience((prev) => prev.map((e) => (e.id === id ? { ...e, [key]: value } : e)));
  };
  const addExperience = () => setExperience((prev) => [...prev, emptyExperience()]);
  const removeExperience = (id: string) =>
    setExperience((prev) => (prev.length > 1 ? prev.filter((e) => e.id !== id) : prev));

  // ── Skills / languages handlers ──
  const addSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const v = skillInput.trim();
    if (v && !skills.includes(v)) setSkills((prev) => [...prev, v]);
    setSkillInput("");
  };
  const removeSkill = (s: string) => setSkills((prev) => prev.filter((x) => x !== s));

  const addLanguage = (e: React.FormEvent) => {
    e.preventDefault();
    const v = langInput.trim();
    if (v && !languages.includes(v)) setLanguages((prev) => [...prev, v]);
    setLangInput("");
  };
  const removeLanguage = (l: string) => setLanguages((prev) => prev.filter((x) => x !== l));

  // ── AI Enhancement ────────────────────────────────────────────────────────
  const enhanceWithAI = async (section: string, content: string, onResult: (enhanced: string) => void) => {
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
      console.error("AI enhance error:", err);
    } finally {
      setAiLoading(null);
    }
  };

  // ── Actions ──
  const handleDownloadPdf = () => {
    window.print();
  };

  const handleSaveDraft = () => {
    saveDraft();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleReset = () => {
    const fresh = defaultCvData();
    setTemplate(fresh.template);
    setPersonal(fresh.personal);
    setEducation(fresh.education);
    setExperience(fresh.experience);
    setSkills(fresh.skills);
    setLanguages(fresh.languages);
    localSet(STORAGE_KEY, null);
    // Also delete from API if we have a saved resume ID
    if (resumeIdRef.current) {
      const id = resumeIdRef.current;
      resumeIdRef.current = null;
      fetch(`${RESUME_API}?id=${id}`, {
        method: "DELETE",
        credentials: "include",
      }).catch(() => {
        // Silent fallback — will retry on next save
      });
    }
  };

  const handleAiImproveFull = () => {
    const cvSummary =
      `Mera CV improve karne mein madad karo.\n\nNaam: ${personal.name || "—"}\nEmail: ${personal.email || "—"}\nPhone: ${personal.phone || "—"}\nCity: ${personal.city || "—"}\nLinkedIn: ${personal.linkedin || "—"}\n\nSummary: ${personal.summary || "—"}\n\nEducation:\n${education.map((e) => `- ${e.degree || "—"} from ${e.institution || "—"} (${e.year || "—"}), GPA: ${e.gpa || "—"}`).join("\n")}\n\nExperience:\n${experience.map((e) => `- ${e.role || "—"} at ${e.company || "—"} (${e.duration || "—"}): ${e.description || "—"}`).join("\n")}\n\nSkills: ${skills.join(", ") || "—"}\nLanguages: ${languages.join(", ") || "—"}`;
    router.push(`/chat?context=${encodeURIComponent(cvSummary)}`);
  };

  const currentCvData: CvData = { template, personal, education, experience, skills, languages };

  if (!hydrated) {
    return (
      <div className="flex items-center justify-center py-32">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ── Action bar ──────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            onClick={() => setShowTemplatePicker(!showTemplatePicker)}
            whileTap={{ scale: 0.95 }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <Paintbrush className="w-3.5 h-3.5 text-teal-400" />
            {TEMPLATES.find((t) => t.id === template)?.label || "Template"}
          </motion.button>
          <span className="text-[10px] text-slate-500">{TEMPLATES.find((t) => t.id === template)?.desc}</span>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            onClick={handleSaveDraft}
            whileTap={{ scale: 0.95 }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </motion.button>
          <motion.button
            type="button"
            onClick={handleReset}
            whileTap={{ scale: 0.95 }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" /> Reset
          </motion.button>
        </div>
      </div>

      {/* ── Template picker dropdown ────────────────────────────────────── */}
      <AnimatePresence>
        {showTemplatePicker && (
          <motion.div
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl border border-slate-800 bg-navy-900/60">
              {TEMPLATES.map((t) => {
                const selected = template === t.id;
                return (
                  <motion.button
                    key={t.id}
                    type="button"
                    onClick={() => { setTemplate(t.id); setShowTemplatePicker(false); }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`relative rounded-xl border-2 p-4 text-left transition-all ${
                      selected
                        ? "border-teal-500 bg-teal-500/10 shadow-lg shadow-teal-500/10"
                        : "border-slate-700 hover:border-slate-600 bg-navy-950"
                    }`}
                  >
                    <div className={`w-full h-16 rounded-lg bg-gradient-to-br ${t.gradient} mb-3 opacity-80`} />
                    <p className={`text-sm font-bold ${selected ? "text-teal-300" : "text-white"}`}>{t.label}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{t.desc}</p>
                    {selected && <CheckCircle2 className="absolute top-2 right-2 w-4 h-4 text-teal-400" />}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main grid: form + preview ───────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* ═══ LEFT: Wizard ════════════════════════════════════════════════ */}
        <div className="space-y-5">
          {/* Progress bar */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const active = i === step;
                const done = i < step;
                return (
                  <div key={s.label} className="flex-1 flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStep(i)}
                      className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all ${
                        done
                          ? "bg-teal-600 border-teal-600 text-white cursor-pointer"
                          : active
                          ? "border-teal-500 text-teal-400 bg-teal-500/10 cursor-pointer"
                          : "border-slate-700 text-slate-500 cursor-default"
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                    </button>
                    <span className={`text-[10px] font-semibold text-center leading-tight hidden sm:block ${active ? "text-teal-400" : "text-slate-500"}`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full"
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
            </div>
          </div>

          {/* Step card */}
          <div className="rounded-2xl border border-slate-800 bg-navy-900/60 p-5 sm:p-6 min-h-[420px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                {step === 0 && (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-white">Personal Info</h3>
                      <AiEnhanceButton
                        loading={aiLoading === "personal"}
                        onEnhance={() => {
                          const content = `Name: ${personal.name}\nEmail: ${personal.email}\nPhone: ${personal.phone}\nCity: ${personal.city}\nLinkedIn: ${personal.linkedin}\nSummary: ${personal.summary}`;
                          enhanceWithAI("personal", content, (enhanced) => {
                            setPersonal((prev) => ({ ...prev, summary: enhanced }));
                          });
                        }}
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {/* Profile photo */}
                      <PhotoUploader
                        photo={personal.photo}
                        onPhotoChange={(dataUrl) => setPersonal((prev) => ({ ...prev, photo: dataUrl }))}
                      />

                      <div>
                        <label className={labelClass}>Pura Naam</label>
                        <input className={inputClass} value={personal.name} onChange={(e) => setPersonal({ ...personal, name: e.target.value })} placeholder="Muhammad Ali" />
                      </div>
                      <div>
                        <label className={labelClass}>Email</label>
                        <input className={inputClass} value={personal.email} onChange={(e) => setPersonal({ ...personal, email: e.target.value })} placeholder="ali@example.pk" />
                      </div>
                      <div>
                        <label className={labelClass}>Phone</label>
                        <input className={inputClass} value={personal.phone} onChange={(e) => setPersonal({ ...personal, phone: e.target.value })} placeholder="+92 300 1234567" />
                      </div>
                      <div>
                        <label className={labelClass}>City</label>
                        <input className={inputClass} value={personal.city} onChange={(e) => setPersonal({ ...personal, city: e.target.value })} placeholder="Lahore" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelClass}>LinkedIn</label>
                        <input className={inputClass} value={personal.linkedin} onChange={(e) => setPersonal({ ...personal, linkedin: e.target.value })} placeholder="linkedin.com/in/muhammadali" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelClass}>Professional Summary <span className="text-slate-500 font-normal">(optional)</span></label>
                        <textarea className={`${inputClass} resize-none h-20`} value={personal.summary} onChange={(e) => setPersonal({ ...personal, summary: e.target.value })} placeholder="Brief summary about your career goals and key strengths..." />
                      </div>
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    <h3 className="text-base font-bold text-white">Education</h3>
                    <div className="space-y-4">
                      {education.map((edu, idx) => (
                        <div key={edu.id} className="rounded-xl border border-slate-800 p-4 space-y-3 relative">
                          {education.length > 1 && (
                            <button onClick={() => removeEducation(edu.id)} className="absolute top-3 right-3 text-slate-500 hover:text-rose-400" aria-label="Remove education entry">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <p className="text-[10px] font-bold uppercase tracking-wide text-teal-500">Education #{idx + 1}</p>
                          <div className="grid sm:grid-cols-2 gap-3">
                            <div>
                              <label className={labelClass}>Degree</label>
                              <input className={inputClass} value={edu.degree} onChange={(e) => updateEducation(edu.id, "degree", e.target.value)} placeholder="BS Computer Science" />
                            </div>
                            <div>
                              <label className={labelClass}>Institution</label>
                              <input className={inputClass} value={edu.institution} onChange={(e) => updateEducation(edu.id, "institution", e.target.value)} placeholder="FAST-NUCES" />
                            </div>
                            <div>
                              <label className={labelClass}>Year</label>
                              <input className={inputClass} value={edu.year} onChange={(e) => updateEducation(edu.id, "year", e.target.value)} placeholder="2024" />
                            </div>
                            <div>
                              <label className={labelClass}>GPA</label>
                              <input className={inputClass} value={edu.gpa} onChange={(e) => updateEducation(edu.id, "gpa", e.target.value)} placeholder="3.7 / 4.0" />
                            </div>
                          </div>
                        </div>
                      ))}
                      <button onClick={addEducation} className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300">
                        <Plus className="w-3.5 h-3.5" /> Aur Education Add Karo
                      </button>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <h3 className="text-base font-bold text-white">Experience</h3>
                    <div className="space-y-4">
                      {experience.map((exp, idx) => (
                        <div key={exp.id} className="rounded-xl border border-slate-800 p-4 space-y-3 relative">
                          {experience.length > 1 && (
                            <button onClick={() => removeExperience(exp.id)} className="absolute top-3 right-3 text-slate-500 hover:text-rose-400" aria-label="Remove experience entry">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-teal-500">Experience #{idx + 1}</p>
                            <AiEnhanceButton
                              loading={aiLoading === `exp-${exp.id}`}
                              onEnhance={() => {
                                const content = `Company: ${exp.company}\nRole: ${exp.role}\nDuration: ${exp.duration}\nDescription: ${exp.description}`;
                                enhanceWithAI("experience", content, (enhanced) => {
                                  updateExperience(exp.id, "description", enhanced);
                                });
                              }}
                            />
                          </div>
                          <div className="grid sm:grid-cols-2 gap-3">
                            <div>
                              <label className={labelClass}>Company</label>
                              <input className={inputClass} value={exp.company} onChange={(e) => updateExperience(exp.id, "company", e.target.value)} placeholder="TechPak Solutions" />
                            </div>
                            <div>
                              <label className={labelClass}>Role</label>
                              <input className={inputClass} value={exp.role} onChange={(e) => updateExperience(exp.id, "role", e.target.value)} placeholder="Software Engineer" />
                            </div>
                            <div className="sm:col-span-2">
                              <label className={labelClass}>Duration</label>
                              <input className={inputClass} value={exp.duration} onChange={(e) => updateExperience(exp.id, "duration", e.target.value)} placeholder="Jan 2023 — Present" />
                            </div>
                            <div className="sm:col-span-2">
                              <label className={labelClass}>Description</label>
                              <textarea className={`${inputClass} resize-none`} rows={3} value={exp.description} onChange={(e) => updateExperience(exp.id, "description", e.target.value)} placeholder="Built and shipped key features for..." />
                            </div>
                          </div>
                        </div>
                      ))}
                      <button onClick={addExperience} className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300">
                        <Plus className="w-3.5 h-3.5" /> Aur Experience Add Karo
                      </button>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <h3 className="text-base font-bold text-white">Skills + Languages</h3>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className={labelClass}>Skills</label>
                        <AiEnhanceButton
                          loading={aiLoading === "skill"}
                          onEnhance={() => {
                            enhanceWithAI("skill", skills.join(", "), (enhanced) => {
                              setSkills(enhanced.split(",").map((s: string) => s.trim()).filter(Boolean));
                            });
                          }}
                        />
                      </div>
                      <form onSubmit={addSkill} className="flex gap-2">
                        <input className={inputClass} value={skillInput} onChange={(e) => setSkillInput(e.target.value)} placeholder="e.g. React, Excel, Communication" />
                        <button type="submit" className="shrink-0 inline-flex items-center justify-center w-10 rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition-colors">
                          <Plus className="w-4 h-4" />
                        </button>
                      </form>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {skills.map((s) => (
                          <span key={s} className="inline-flex items-center gap-1.5 bg-slate-800 text-slate-200 text-xs font-medium px-2.5 py-1 rounded-full">
                            {s}
                            <button onClick={() => removeSkill(s)} className="text-slate-500 hover:text-rose-400"><Trash2 className="w-3 h-3" /></button>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>Languages</label>
                      <form onSubmit={addLanguage} className="flex gap-2">
                        <input className={inputClass} value={langInput} onChange={(e) => setLangInput(e.target.value)} placeholder="e.g. Urdu, English, Punjabi" />
                        <button type="submit" className="shrink-0 inline-flex items-center justify-center w-10 rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition-colors">
                          <Plus className="w-4 h-4" />
                        </button>
                      </form>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {languages.map((l) => (
                          <span key={l} className="inline-flex items-center gap-1.5 bg-slate-800 text-slate-200 text-xs font-medium px-2.5 py-1 rounded-full">
                            {l}
                            <button onClick={() => removeLanguage(l)} className="text-slate-500 hover:text-rose-400"><Trash2 className="w-3 h-3" /></button>
                          </span>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Nav buttons */}
          <div className="flex items-center justify-between gap-3">
            <button onClick={goBack} disabled={step === 0} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors disabled:opacity-30">
              <ChevronLeft className="w-4 h-4" /> Wapis Jao
            </button>
            {step < STEPS.length - 1 ? (
              <button onClick={goNext} className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 px-5 py-2.5 text-sm font-bold text-white transition-colors active:scale-95">
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={handleAiImproveFull} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 px-5 py-2.5 text-sm font-bold text-white transition-all active:scale-95 shadow-lg shadow-teal-600/25">
                <Sparkles className="w-4 h-4" /> AI se Improve Karo
              </button>
            )}
          </div>
        </div>

        {/* ═══ RIGHT: Live Preview ══════════════════════════════════════════ */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Eye className="w-3.5 h-3.5 text-teal-400" /> Live Preview
            </div>
            <span className="text-[10px] text-slate-600">{TEMPLATES.find((t) => t.id === template)?.label} template</span>
          </div>
          <div id="cv-preview-print" className="rounded-2xl bg-white text-slate-900 shadow-2xl p-8 sm:p-10 min-h-[600px] overflow-hidden">
            {template === "modern" && <ModernPreview data={currentCvData} />}
            {template === "classic" && <ClassicPreview data={currentCvData} />}
            {template === "creative" && <CreativePreview data={currentCvData} />}
            <div className="text-center text-[9px] text-slate-400 mt-8 pt-4 border-t border-slate-200 print:hidden">Generated via PakHelper AI CV Builder</div>
          </div>
          <button onClick={handleDownloadPdf} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold py-3 transition-colors active:scale-95 print:hidden shadow-lg shadow-teal-600/20">
            <Download className="w-4 h-4" /> Download PDF
          </button>
        </div>
      </div>

      {/* ── Save toast ──────────────────────────────────────────────────── */}
      <AnimatePresence>
        {savedToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-teal-600 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl"
          >
            <CheckCircle2 className="w-4 h-4" /> Draft auto-saved! ✅
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
