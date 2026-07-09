// NOTE: "use client" was intentionally removed because this module is imported
// by both client components AND server-side API routes (via submission-engine.ts).
// The functions are already SSR-safe with typeof window === "undefined" guards.

export interface UserProfile {
  name: string;
  email: string;
  phone?: string;
  city?: string;
  profession?: string;
  createdAt: string;
}

const PROFILE_KEY = "pakhelper_profile";
const SAVED_FORMS_KEY = "pakhelper_saved_forms";
const SAVED_JOBS_KEY = "pakhelper_saved_jobs";
const APPLICATIONS_KEY = "pakhelper_applications";

// ─── Profile ──────────────────────────────────────────────────────────────────
export function getProfile(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function saveProfile(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

// ─── Saved Forms ──────────────────────────────────────────────────────────────
export interface SavedForm {
  id: string;
  formType: string;
  savedAt: string;
  status: "Draft" | "Submitted";
  referenceNumber?: string;
  fields: Record<string, string>;
}

export function getSavedForms(): SavedForm[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SAVED_FORMS_KEY);
    return raw ? (JSON.parse(raw) as SavedForm[]) : [];
  } catch {
    return [];
  }
}

export function saveForm(form: SavedForm): void {
  if (typeof window === "undefined") return;
  const existing = getSavedForms().filter((f) => f.id !== form.id);
  localStorage.setItem(SAVED_FORMS_KEY, JSON.stringify([...existing, form]));
}

// ─── Saved Jobs ───────────────────────────────────────────────────────────────
export interface SavedJob {
  id: string;
  title: string;
  company: string;
  location: string;
  url?: string;
  savedAt: string;
}

export function getSavedJobs(): SavedJob[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SAVED_JOBS_KEY);
    return raw ? (JSON.parse(raw) as SavedJob[]) : [];
  } catch {
    return [];
  }
}

export function saveJob(job: SavedJob): void {
  if (typeof window === "undefined") return;
  const existing = getSavedJobs().filter((j) => j.id !== job.id);
  localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify([...existing, job]));
}

export function removeJob(id: string): void {
  if (typeof window === "undefined") return;
  const updated = getSavedJobs().filter((j) => j.id !== id);
  localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(updated));
}

// ─── Application Tracker ──────────────────────────────────────────────────────
export type AppStatus = "Ready" | "Applied" | "Interview" | "Rejected" | "Hired";

export interface Application {
  id: string;
  title: string;
  company: string;
  location?: string;
  salary?: string;
  /** Form/application type (e.g. "Job", "University", "NADRA CNIC", "Passport") */
  formType?: string;
  /** Path to the confirmation/submission screenshot */
  screenshotPath?: string;
  appliedAt: string;
  status: AppStatus;
  referenceNumber?: string;
  url?: string;
  fields?: Record<string, string>;
  appliedOnSite?: boolean;
}

export function getApplications(): Application[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(APPLICATIONS_KEY);
    return raw ? (JSON.parse(raw) as Application[]) : [];
  } catch {
    return [];
  }
}

export function saveApplication(app: Application): void {
  if (typeof window === "undefined") return;
  const existing = getApplications().filter((a) => a.id !== app.id);
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify([...existing, app]));
}

export function updateApplicationAppliedOnSite(id: string, applied: boolean): void {
  if (typeof window === "undefined") return;
  const updated = getApplications().map((a) =>
    a.id === id ? { ...a, appliedOnSite: applied } : a
  );
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(updated));
}

export function updateApplicationStatus(id: string, status: AppStatus): void {
  if (typeof window === "undefined") return;
  const updated = getApplications().map((a) =>
    a.id === id ? { ...a, status } : a
  );
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(updated));
}

export function deleteApplication(id: string): void {
  if (typeof window === "undefined") return;
  const updated = getApplications().filter((a) => a.id !== id);
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(updated));
}
