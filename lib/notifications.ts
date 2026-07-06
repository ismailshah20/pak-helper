"use client";

// ─── Types ────────────────────────────────────────────────────────────────────
export interface JobAlert {
  id: string;
  email?: string;
  keywords: string;
  category?: string;
  city: string;
  jobType?: string;
  notifyVia: "Browser" | "Email" | "Both";
  createdAt: string;
}

const STORAGE_KEY = "pakhelper_job_alerts";

// ─── localStorage helpers ─────────────────────────────────────────────────────
export function getAlerts(): JobAlert[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as JobAlert[]) : [];
  } catch {
    return [];
  }
}

export function saveAlert(alert: JobAlert): void {
  if (typeof window === "undefined") return;
  const existing = getAlerts();
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...existing, alert]));
}

export function deleteAlert(id: string): void {
  if (typeof window === "undefined") return;
  const updated = getAlerts().filter((a) => a.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

// ─── Browser Notification Permission ─────────────────────────────────────────
export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!("Notification" in window)) return false;

  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;

  const result = await Notification.requestPermission();
  return result === "granted";
}

// ─── Send a browser notification ─────────────────────────────────────────────
export function sendJobAlert(jobTitle: string, company: string, url?: string): void {
  if (typeof window === "undefined") return;
  if (Notification.permission !== "granted") return;

  const notif = new Notification("🚀 Naya Job Alert — PakHelper AI", {
    body: `${jobTitle} at ${company}`,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: `job-${Date.now()}`,
  });

  if (url) {
    notif.onclick = () => {
      window.open(url, "_blank");
      notif.close();
    };
  }
}

// ─── Poll for new jobs every hour ─────────────────────────────────────────────
let pollingInterval: ReturnType<typeof setInterval> | null = null;

export function startJobAlertPolling(): void {
  if (typeof window === "undefined") return;
  if (pollingInterval) return; // already running

  pollingInterval = setInterval(async () => {
    const alerts = getAlerts();
    if (alerts.length === 0) return;

    for (const alert of alerts) {
      if (alert.notifyVia === "Email") continue; // skip email-only

      try {
        const res = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: alert.keywords,
            city: alert.city,
            category: alert.category,
          }),
        });
        const data = (await res.json()) as { jobs?: { title: string; company: string; url?: string }[] };
        const jobs = data.jobs ?? [];

        if (jobs.length > 0) {
          const first = jobs[0];
          sendJobAlert(first.title, first.company, first.url);
        }
      } catch {
        // Silently fail — don't annoy users with polling errors
      }
    }
  }, 60 * 60 * 1000); // every hour
}

export function stopJobAlertPolling(): void {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
}
