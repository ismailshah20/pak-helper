"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  MessageCircle, Mail, Clock, Instagram, Twitter, Linkedin,
  Send, CheckCircle2, MapPin, HelpCircle, Sparkles, User, FileText,
} from "lucide-react";
import { FormInput } from "@/components/ui/FormInput";
import { FormTextarea } from "@/components/ui/FormTextarea";
import { FormSelect } from "@/components/ui/FormSelect";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const SUBJECT_OPTIONS = [
  { value: "Technical", label: "Technical" },
  { value: "Billing", label: "Billing" },
  { value: "Feature Request", label: "Feature Request" },
  { value: "Partnership", label: "Partnership" },
  { value: "Other", label: "Other" },
];

interface FormState {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export default function ContactPage() {
  const [form, setForm] = useState<FormState>({ name: "", email: "", subject: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.subject || !form.message) return;
    setSubmitting(true);
    setTimeout(() => { setSubmitting(false); setSubmitted(true); }, 700);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-grow">
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider mb-4">
            <Sparkles className="w-3.5 h-3.5" /><span>Contact Us</span>
          </div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-3xl font-extrabold text-white sm:text-4xl">
            Get in <span className="text-teal-400">Touch</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-3 text-base text-slate-400">
            Questions or issues? We&apos;re here to help
          </motion.p>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2">
            {/* Info sidebar */}
            <div className="flex flex-col gap-6">
              <div className="rounded-2xl border border-slate-700/30 bg-slate-900/40 backdrop-blur-xl p-7">
                <h2 className="text-xl font-bold text-white">Talk to Us</h2>
                <p className="mt-2 text-sm text-slate-400">WhatsApp, email, or social media — wherever suits you</p>
                <a href="https://wa.me/923xxxxxxxxx" target="_blank" rel="noopener noreferrer"
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-semibold text-white shadow-sm transition-all active:scale-95">
                  <MessageCircle className="h-5 w-5" />Message on WhatsApp
                </a>
                <a href="mailto:support@pakhelper.pk"
                  className="mt-3 flex items-center gap-2 rounded-xl border border-slate-700/30 px-4 py-3 text-sm font-medium text-slate-300 transition-all hover:border-teal-500/60 hover:text-white">
                  <Mail className="h-4 w-4 text-teal-400" />support@pakhelper.pk
                </a>
                <div className="mt-4 flex items-center gap-2 text-sm text-slate-400">
                  <Clock className="h-4 w-4 text-teal-400" /><span>Response within 24 hours</span>
                </div>
                <div className="mt-6 flex items-center gap-3">
                  {[{ href: "https://instagram.com", icon: Instagram, label: "Instagram" },
                    { href: "https://x.com", icon: Twitter, label: "Twitter" },
                    { href: "https://linkedin.com", icon: Linkedin, label: "LinkedIn" },
                  ].map(({ href, icon: Icon, label }) => (
                    <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/30 text-slate-400 transition-all hover:border-teal-500/60 hover:text-teal-400">
                      <Icon className="h-4.5 w-4.5" />
                    </a>
                  ))}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-700/30 bg-slate-900/40 backdrop-blur-xl">
                <div className="flex h-44 items-center justify-center bg-gradient-to-br from-slate-800 to-background">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <MapPin className="h-7 w-7 text-teal-400" /><span className="text-sm font-semibold text-white">Lahore, Pakistan 🇵🇰</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Contact form */}
            <div className="rounded-2xl border border-slate-700/30 bg-slate-900/40 backdrop-blur-xl p-7">
              {submitted ? (
                <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center">
                  <CheckCircle2 className="h-14 w-14 text-emerald-400" />
                  <h3 className="mt-4 text-xl font-bold text-white">Message Received! ✅</h3>
                  <p className="mt-2 max-w-xs text-sm text-slate-400">We&apos;ll get back to you within 24 hours.</p>
                  <button onClick={() => { setForm({ name: "", email: "", subject: "", message: "" }); setSubmitted(false); }}
                    className="mt-6 rounded-xl border border-slate-700/30 px-5 py-2.5 text-sm font-medium text-slate-300 transition-all hover:border-teal-500/60 hover:text-white">
                    Send New Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <FormInput
                    label="Name"
                    value={form.name}
                    onChange={(v) => setForm((p) => ({ ...p, name: v }))}
                    icon={User}
                    placeholder="Your name"
                    required
                  />
                  <FormInput
                    label="Email"
                    type="email"
                    value={form.email}
                    onChange={(v) => setForm((p) => ({ ...p, email: v }))}
                    icon={Mail}
                    placeholder="you@example.com"
                    required
                    validate={(v) => v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Invalid email format" : undefined}
                  />
                  <FormSelect
                    label="Subject"
                    value={form.subject}
                    onChange={(v) => setForm((p) => ({ ...p, subject: v }))}
                    options={SUBJECT_OPTIONS}
                    icon={FileText}
                    placeholder="Choose a subject"
                    searchable
                    required
                  />
                  <FormTextarea
                    label="Message"
                    value={form.message}
                    onChange={(v) => setForm((p) => ({ ...p, message: v }))}
                    icon={Send}
                    placeholder="Write your message..."
                    rows={5}
                    maxLength={2000}
                    required
                    showCharCount
                  />
                  <button type="submit" disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 py-3 text-sm font-semibold text-white shadow-sm transition-all active:scale-95 disabled:opacity-60"
                  >
                    {submitting ? "Sending..." : <><Send className="h-4 w-4" />Send Message</>}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-700/30 bg-slate-900/40 backdrop-blur-xl p-8 text-center sm:flex-row sm:justify-between sm:text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-500/15">
                <HelpCircle className="h-5 w-5 text-teal-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Questions about pricing?</h3>
                <p className="text-sm text-slate-400">Check our plans and FAQ</p>
              </div>
            </div>
            <Link href="/pricing" className="shrink-0 rounded-xl bg-teal-600 hover:bg-teal-500 px-5 py-2.5 text-sm font-semibold text-white transition-all active:scale-95">
              View Pricing
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
