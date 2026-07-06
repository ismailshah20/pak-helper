"use client";

import { useState } from "react";
import Link from "next/link";
import {
  MessageCircle,
  Mail,
  Clock,
  Instagram,
  Twitter,
  Linkedin,
  Send,
  CheckCircle2,
  MapPin,
  HelpCircle,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const SUBJECTS = [
  "Technical",
  "Billing",
  "Feature Request",
  "Partnership",
  "Other",
] as const;

interface FormState {
  name: string;
  email: string;
  subject: (typeof SUBJECTS)[number] | "";
  message: string;
}

export default function ContactPage() {
  const [form, setForm] = useState<FormState>({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.subject || !form.message) return;

    setSubmitting(true);
    // No backend needed — simulate a short send delay then show success
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 700);
  };

  const resetForm = () => {
    setForm({ name: "", email: "", subject: "", message: "" });
    setSubmitted(false);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-navy-950 bg-[#0a1022]">
      <Header />

      <main className="flex-grow">
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-4 text-center sm:px-6 lg:px-8">
          <h1 className="text-3xl font-extrabold text-white sm:text-4xl">
            Hamse Baat Karo
          </h1>
          <p className="mt-3 text-base text-slate-400">
            Koi sawal ya masla? Hum yahan help karne ke liye hain
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2">
            {/* ── Left side ─────────────────────────────────────────── */}
            <div className="flex flex-col gap-6">
              <div className="rounded-2xl border border-slate-800 bg-navy-900/50 p-7">
                <h2 className="text-xl font-bold text-white">
                  Hamse Baat Karo
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  WhatsApp, email, ya social media — jahan se aapko suit kare
                </p>

                <a
                  href="https://wa.me/923xxxxxxxxx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-green-500 active:scale-95"
                >
                  <MessageCircle className="h-5 w-5" />
                  WhatsApp pe Message Karo
                </a>

                <a
                  href="mailto:support@pakhelper.pk"
                  className="mt-3 flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-3 text-sm font-medium text-slate-200 transition-all hover:border-teal-500/60 hover:text-white"
                >
                  <Mail className="h-4 w-4 text-teal-400" />
                  support@pakhelper.pk
                </a>

                <div className="mt-4 flex items-center gap-2 text-sm text-slate-400">
                  <Clock className="h-4 w-4 text-teal-400" />
                  <span>24 ghante mein jawab</span>
                </div>

                <div className="mt-6 flex items-center gap-3">
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 text-slate-300 transition-all hover:border-teal-500/60 hover:text-teal-400"
                  >
                    <Instagram className="h-4.5 w-4.5" />
                  </a>
                  <a
                    href="https://x.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Twitter / X"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 text-slate-300 transition-all hover:border-teal-500/60 hover:text-teal-400"
                  >
                    <Twitter className="h-4.5 w-4.5" />
                  </a>
                  <a
                    href="https://linkedin.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="LinkedIn"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 text-slate-300 transition-all hover:border-teal-500/60 hover:text-teal-400"
                  >
                    <Linkedin className="h-4.5 w-4.5" />
                  </a>
                </div>
              </div>

              {/* Map placeholder card */}
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-navy-900/50">
                <div className="flex h-44 items-center justify-center bg-gradient-to-br from-navy-800 to-navy-900">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <MapPin className="h-7 w-7 text-teal-400" />
                    <span className="text-sm font-semibold text-white">
                      Lahore, Pakistan 🇵🇰
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Right side: contact form ──────────────────────────── */}
            <div className="rounded-2xl border border-slate-800 bg-navy-900/50 p-7">
              {submitted ? (
                <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center">
                  <CheckCircle2 className="h-14 w-14 text-teal-400" />
                  <h3 className="mt-4 text-xl font-bold text-white">
                    Aapka message mil gaya! ✅
                  </h3>
                  <p className="mt-2 max-w-xs text-sm text-slate-400">
                    Hum jaldi aap se 24 ghanton ke andar rabta karenge.
                  </p>
                  <button
                    onClick={resetForm}
                    className="mt-6 rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 transition-all hover:border-teal-500/60 hover:text-white"
                  >
                    Naya Message Bhejo
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">
                      Naam
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      required
                      placeholder="Aapka naam"
                      className="w-full rounded-lg border border-slate-700 bg-navy-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">
                      Email
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      required
                      placeholder="aap@example.com"
                      className="w-full rounded-lg border border-slate-700 bg-navy-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">
                      Subject
                    </label>
                    <select
                      name="subject"
                      value={form.subject}
                      onChange={handleChange}
                      required
                      className="w-full rounded-lg border border-slate-700 bg-navy-950 px-3 py-2.5 text-sm text-white outline-none focus:border-teal-500"
                    >
                      <option value="" disabled>
                        Subject choose karo
                      </option>
                      {SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-300">
                      Message
                    </label>
                    <textarea
                      name="message"
                      value={form.message}
                      onChange={handleChange}
                      required
                      rows={5}
                      placeholder="Apna masla ya sawal likho..."
                      className="w-full resize-none rounded-lg border border-slate-700 bg-navy-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-500 active:scale-95 disabled:opacity-60"
                  >
                    {submitting ? (
                      "Bhej rahe hain..."
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Message Bhejo
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* ── FAQ teaser ───────────────────────────────────────────── */}
        <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-navy-900/50 p-8 text-center sm:flex-row sm:justify-between sm:text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-500/15">
                <HelpCircle className="h-5 w-5 text-teal-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Koi sawal hai pricing ke baare mein?
                </h3>
                <p className="text-sm text-slate-400">
                  Hamare plans aur FAQ section dekho
                </p>
              </div>
            </div>
            <Link
              href="/pricing"
              className="shrink-0 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-teal-500 active:scale-95"
            >
              Pricing Dekho
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
