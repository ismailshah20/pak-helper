"use client";

import { useState } from "react";
import { Mail, Tag, MapPin, BellRing, CheckCircle2 } from "lucide-react";
import { saveAlert, requestNotificationPermission, JobAlert } from "@/lib/notifications";

const CATEGORIES = [
  "Software Engineering",
  "Marketing",
  "Sales",
  "Customer Support",
  "Finance",
  "Design",
  "Other",
];

interface JobAlertBannerProps {
  onAlertCreated?: () => void;
}

export default function JobAlertBanner({ onAlertCreated }: JobAlertBannerProps) {
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [city, setCity] = useState("");
  const [showToast, setShowToast] = useState(false);

  const handleSetAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    await requestNotificationPermission();

    const alert: JobAlert = {
      id: crypto.randomUUID(),
      email,
      keywords: category,
      category,
      city,
      notifyVia: "Browser",
      createdAt: new Date().toISOString(),
    };
    saveAlert(alert);

    setShowToast(true);
    setEmail("");
    setCity("");
    onAlertCreated?.();
    setTimeout(() => setShowToast(false), 3000);
  };

  return (
    <div className="relative rounded-2xl border border-teal-700/40 bg-gradient-to-br from-teal-900/30 to-navy-900/60 p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-3">
        <BellRing className="h-5 w-5 text-teal-400" />
        <h2 className="text-base sm:text-lg font-bold text-white">
          Job Alert set karo!
        </h2>
      </div>

      <form
        onSubmit={handleSetAlert}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="flex-1 flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5">
          <Mail className="h-4 w-4 text-slate-500 shrink-0" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="Aapka email"
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
        </div>

        <div className="sm:w-52 flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5">
          <Tag className="h-4 w-4 text-slate-500 shrink-0" />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-transparent text-sm text-white outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-navy-950">
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:w-44 flex items-center gap-2 rounded-xl border border-slate-700/80 bg-navy-950 px-3 py-2.5">
          <MapPin className="h-4 w-4 text-slate-500 shrink-0" />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-2.5 text-sm font-semibold text-white transition-colors active:scale-95"
        >
          Alert Set Karo
        </button>
      </form>

      {/* ── Success toast ─────────────────────────────────────────── */}
      <div
        className={`absolute -top-3 right-4 flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-lg transition-all duration-300 ${
          showToast
            ? "opacity-100 translate-y-0"
            : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        <CheckCircle2 className="h-4 w-4" />
        Alert set ho gaya! ✅
      </div>
    </div>
  );
}
