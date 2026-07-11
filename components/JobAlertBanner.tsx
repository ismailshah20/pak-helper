"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BellRing, CheckCircle2 } from "lucide-react";
import { FormInput } from "@/components/ui/FormInput";
import { FormSelect } from "@/components/ui/FormSelect";
import { FormDatePicker } from "@/components/ui/FormDatePicker";
import { saveAlert, requestNotificationPermission, JobAlert } from "@/lib/notifications";

const CATEGORY_OPTIONS = [
  { value: "Software Engineering", label: "Software Engineering" },
  { value: "Marketing", label: "Marketing" },
  { value: "Sales", label: "Sales" },
  { value: "Customer Support", label: "Customer Support" },
  { value: "Finance", label: "Finance" },
  { value: "Design", label: "Design" },
  { value: "Other", label: "Other" },
];

const LOCATION_OPTIONS = [
  { value: "Lahore", label: "Lahore" },
  { value: "Karachi", label: "Karachi" },
  { value: "Islamabad", label: "Islamabad" },
  { value: "Rawalpindi", label: "Rawalpindi" },
  { value: "Peshawar", label: "Peshawar" },
  { value: "Quetta", label: "Quetta" },
  { value: "Faisalabad", label: "Faisalabad" },
  { value: "Multan", label: "Multan" },
  { value: "Other", label: "Other" },
];

interface JobAlertBannerProps {
  onAlertCreated?: () => void;
}

export default function JobAlertBanner({ onAlertCreated }: JobAlertBannerProps) {
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [startDate, setStartDate] = useState("");
  const [showToast, setShowToast] = useState(false);

  const handleSetAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !category) return;
    await requestNotificationPermission();
    const alert: JobAlert = {
      id: crypto.randomUUID(), email, keywords: category, category,
      city, notifyVia: "Browser", createdAt: new Date().toISOString(),
    };
    saveAlert(alert);
    setShowToast(true);
    setEmail("");
    setCategory("");
    setCity("");
    setStartDate("");
    onAlertCreated?.();
    setTimeout(() => setShowToast(false), 3000);
  };

  return (
    <div className="relative rounded-2xl border border-teal-500/40 bg-gradient-to-br from-teal-500/10 to-slate-900/60 backdrop-blur-xl p-5 sm:p-6 overflow-hidden">
      {/* Background glow */}
      <div className="absolute -top-20 -right-20 w-40 h-40 bg-teal-500/5 rounded-full blur-[60px] pointer-events-none" />

      <div className="relative z-10">
        <div className="flex items-center gap-2.5 mb-4">
          <motion.div
            animate={{ rotate: [0, -10, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, repeatDelay: 5 }}
          >
            <BellRing className="h-5 w-5 text-teal-400" />
          </motion.div>
          <h2 className="text-base sm:text-lg font-bold text-white">Set Up Job Alerts!</h2>
        </div>

        <form onSubmit={handleSetAlert} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <FormInput
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="your@email.com"
            required
          />
          <FormSelect
            label="Category"
            value={category}
            onChange={setCategory}
            options={CATEGORY_OPTIONS}
            placeholder="Select category"
            searchable
            required
          />
          <FormSelect
            label="City"
            value={city}
            onChange={setCity}
            options={LOCATION_OPTIONS}
            placeholder="Any city"
            searchable
          />
          <FormDatePicker
            label="Start Date"
            value={startDate}
            onChange={setStartDate}
            placeholder="Any time"
          />
          <div className="sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-600/20 transition-all active:scale-95"
            >
              <BellRing className="w-4 h-4" />
              Set Alert
            </button>
          </div>
        </form>
      </div>

      {/* Toast notification */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            className="absolute top-4 right-4 flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-500/30"
          >
            <CheckCircle2 className="h-4 w-4" />
            Alert set! ✅
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
