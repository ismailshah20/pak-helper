"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check, Sparkles, ShieldCheck, Receipt, Ban, Wallet,
  ChevronDown, ArrowRight, Zap, Star, Crown,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

interface Plan {
  name: string;
  tagline: string;
  price: number;
  currency: string;
  period: string;
  popular?: boolean;
  gradient: string;
  features: { text: string; included: boolean }[];
  cta: string;
  ctaLink: string;
}

interface ComparisonRow { feature: string; free: string | boolean; pro: string | boolean; business: string | boolean; }
interface FaqItem { q: string; a: string; }

const PLANS: Plan[] = [
  {
    name: "Free", tagline: "To get started", price: 0, currency: "Rs.", period: "/month",
    gradient: "from-slate-600 to-slate-500",
    features: [
      { text: "5 AI chats / day", included: true },
      { text: "Basic job search", included: true },
      { text: "1 CV template", included: true },
      { text: "2 form fills / month", included: true },
      { text: "Community support", included: true },
      { text: "Advanced analytics", included: false },
      { text: "Priority support", included: false },
      { text: "API access", included: false },
    ],
    cta: "Start Free", ctaLink: "/chat",
  },
  {
    name: "Pro", tagline: "Best for job hunters", price: 999, currency: "Rs.", period: "/mo", popular: true,
    gradient: "from-teal-600 to-emerald-600",
    features: [
      { text: "Unlimited AI chats", included: true },
      { text: "Advanced job search + alerts", included: true },
      { text: "All CV templates (10+)", included: true },
      { text: "Unlimited form fills", included: true },
      { text: "Application tracking", included: true },
      { text: "Advanced analytics", included: true },
      { text: "Priority support", included: true },
      { text: "API access", included: false },
    ],
    cta: "Upgrade Now", ctaLink: "/chat",
  },
  {
    name: "Business", tagline: "For teams & companies", price: 2999, currency: "Rs.", period: "/mo",
    gradient: "from-violet-500 to-indigo-500",
    features: [
      { text: "Everything in Pro", included: true },
      { text: "Team accounts (5 users)", included: true },
      { text: "Full API access", included: true },
      { text: "White label branding", included: true },
      { text: "Custom integrations", included: true },
      { text: "Dedicated account manager", included: true },
      { text: "99.9% SLA guarantee", included: true },
      { text: "Custom training", included: true },
    ],
    cta: "Contact Sales", ctaLink: "/contact",
  },
];

const COMPARISON: ComparisonRow[] = [
  { feature: "AI Chat", free: "5/day", pro: "Unlimited", business: "Unlimited" },
  { feature: "Job Search", free: "Basic", pro: "Advanced + Alerts", business: "Everything" },
  { feature: "CV Templates", free: "1", pro: "10+", business: "10+ Custom" },
  { feature: "Form Fills", free: "2/month", pro: "Unlimited", business: "Unlimited" },
  { feature: "Application Tracking", free: false, pro: true, business: true },
  { feature: "Analytics", free: false, pro: true, business: true },
  { feature: "Priority Support", free: false, pro: true, business: true },
  { feature: "API Access", free: false, pro: false, business: true },
  { feature: "White Label", free: false, pro: false, business: true },
  { feature: "Team Accounts", free: false, pro: false, business: true },
];

const FAQS: FaqItem[] = [
  { q: "Can I cancel my plan at any time?", a: "Absolutely! You can cancel anytime — no lock-in contracts. You'll retain access until the end of your current billing cycle. You can always switch back to the Free plan." },
  { q: "How do I make payment?", a: "We accept JazzCash, EasyPaisa, and major debit/credit cards. Invoice-based payment is also available for corporate clients. All payments are 100% secure and encrypted." },
  { q: "What are the limits on the Free plan?", a: "The Free plan includes 5 AI chats per day, basic job search, 1 CV template, and 2 form fills per month. The Free plan is always free — no upgrade required, ever." },
  { q: "How much discount do I get with annual billing?", a: "Annual billing gives you a 20% discount — that's 2.4 months free per year! Pro becomes Rs. 799/month and Business becomes Rs. 2,399/month with annual billing." },
  { q: "Is my data safe?", a: "Yes! We never sell your data to third parties. All chats, forms, and personal information are end-to-end encrypted and stored securely. We comply with GDPR and Pakistan's data protection laws." },
  { q: "How do I add team members on the Business plan?", a: "The Business plan supports up to 5 team members. Each member has a separate login with shared resources. You can also add your own branding (logo, colors)." },
];

const TRUST_BADGES = [
  { icon: ShieldCheck, label: "Secure & Encrypted" },
  { icon: Receipt, label: "No Hidden Fees" },
  { icon: Ban, label: "Cancel Anytime" },
  { icon: Wallet, label: "JazzCash / EasyPaisa" },
];

const cardVariants = { hidden: { opacity: 0, y: 30 }, visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.12, duration: 0.5, ease: "easeOut" } }) };

function FloatingOrb({ className = "" }: { className?: string }) {
  return (
    <div className={`absolute rounded-full blur-3xl pointer-events-none ${className}`}
      style={{ animation: `float ${3 + Math.random() * 2}s ease-in-out infinite`, animationDelay: `${Math.random() * 2}s` }}
    />
  );
}

function PlanCard({ plan, annual }: { plan: Plan; annual: boolean }) {
  const effectivePrice = annual && plan.price > 0 ? Math.round(plan.price * 0.8) : plan.price;
  return (
    <motion.div custom={PLANS.indexOf(plan)} variants={cardVariants} initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-50px" }}
      className={`relative flex flex-col rounded-xl p-6 sm:p-7 transition-all duration-500 group ${
        plan.popular
          ? "bg-card/50 border-2 border-primary/60 shadow-glow-teal hover:shadow-glow-teal-lg lg:-translate-y-3"
          : "bg-card/30 border border-[rgba(255,255,255,0.08)] hover:border-primary/40"
      } backdrop-blur-xl`}
    >
      <div className={`absolute inset-0 rounded-xl pointer-events-none ${plan.popular ? "bg-gradient-to-b from-primary/5 to-transparent" : "bg-gradient-to-b from-white/[0.03] to-transparent"}`} />
      {plan.popular && (
        <>
          <div className="absolute -inset-[1px] rounded-xl bg-gradient-to-r from-primary/0 via-primary/20 to-primary/0 animate-gradient-shift pointer-events-none opacity-50" />
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 15, delay: 0.3 }}
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xl shadow-primary/40">
              <Sparkles className="w-3 h-3" />Most Popular
            </motion.div>
          </div>
        </>
      )}
      <div className="relative z-10 flex flex-col h-full">
        <div className="flex items-center gap-2.5 mb-1">
          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${plan.gradient} flex items-center justify-center shadow-lg`}>
            <Crown className="w-4 h-4 text-white" />
          </div>
          <h3 className="text-lg font-extrabold text-white tracking-tight">{plan.name}</h3>
        </div>
        <p className="text-xs text-[#94A3B8] mb-4">{plan.tagline}</p>
        <div className="flex items-end gap-1 mb-2">
          <span className="text-sm text-[#94A3B8] font-medium">{plan.currency}</span>
          <span className="text-4xl font-extrabold text-white tabular-nums">{effectivePrice.toLocaleString("en-PK")}</span>
          <span className="text-sm text-[#94A3B8] mb-1">{plan.period}</span>
        </div>
        {annual && plan.price > 0 && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-xs text-primary mb-4">
            Rs. {(effectivePrice * 12).toLocaleString("en-PK")} billed yearly (save 20%)
          </motion.p>
        )}
        {plan.price === 0 && <div className="h-5 mb-4" />}
        <Link href={plan.ctaLink}
          className={`group relative overflow-hidden rounded-xl py-3 text-sm font-bold text-center transition-all duration-300 active:scale-[0.97] ${
            plan.popular
              ? "bg-primary hover:bg-primary-hover text-white shadow-lg shadow-primary/25 hover:shadow-primary/40"
              : plan.price === 0
              ? "bg-white/10 text-white hover:bg-white/15 border border-[rgba(255,255,255,0.08)]"
              : "bg-primary/80 text-white hover:bg-primary border border-primary/30"
          }`}
        >
          <span className="relative z-10 inline-flex items-center gap-1.5">
            {plan.cta}
            {plan.price === 0 && <ArrowRight className="w-4 h-4 transition-all group-hover:translate-x-1 duration-200" />}
            {plan.price > 0 && <Zap className="w-3.5 h-3.5 transition-all group-hover:scale-110 duration-200" />}
          </span>
        </Link>
        <ul className="mt-5 space-y-2.5 flex-grow">
          {plan.features.map((f) => (
            <li key={f.text} className="flex items-start gap-2.5 text-xs">
              <span className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${f.included ? "bg-primary/15 text-primary" : "bg-[#1E293B] text-[#475569]"}`}>
                {f.included ? <Check className="w-2.5 h-2.5" /> : <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>}
              </span>
              <span className={f.included ? "text-[#CBD5E1]" : "text-[#475569]"}>{f.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

function ComparisonTable() {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? COMPARISON : COMPARISON.slice(0, 5);
  return (
    <div className="rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/30 backdrop-blur-xl overflow-hidden">
      <div className="grid grid-cols-4 gap-px bg-[rgba(255,255,255,0.04)]">
        <div className="bg-surface/80 p-3 sm:p-4"><span className="text-[11px] font-bold uppercase tracking-wider text-white">Features</span></div>
        <div className="bg-surface/80 p-3 sm:p-4 text-center"><span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Free</span></div>
        <div className="bg-surface/80 p-3 sm:p-4 text-center relative"><span className="text-[11px] font-bold uppercase tracking-wider text-primary">Pro</span><div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-primary to-blue-500" /></div>
        <div className="bg-surface/80 p-3 sm:p-4 text-center"><span className="text-[11px] font-bold uppercase tracking-wider text-violet-400">Business</span></div>
        {visible.map((row, idx) => (
          <div key={row.feature} className="contents">
            <div className="bg-card/40 p-3 sm:p-4 border-t border-[rgba(255,255,255,0.04)]"><span className="text-xs text-[#CBD5E1]">{row.feature}</span></div>
            {[row.free, row.pro, row.business].map((val, i) => (
              <div key={i} className={`bg-card/40 p-3 sm:p-4 text-center border-t border-[rgba(255,255,255,0.04)] ${i === 1 ? "bg-primary/5" : ""}`}>
                {typeof val === "boolean" ? (
                  val ? <Check className="w-4 h-4 text-success mx-auto" /> : <svg className="w-4 h-4 text-[#475569] mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                ) : (
                  <span className={`text-xs font-medium ${i === 1 ? "text-primary" : i === 2 ? "text-violet-300" : "text-[#94A3B8]"}`}>{val}</span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      {COMPARISON.length > 5 && (
        <button type="button" onClick={() => setShowAll(!showAll)}
          className="w-full py-3 text-xs font-semibold text-primary hover:text-blue-300 hover:bg-white/5 transition-colors flex items-center justify-center gap-1.5">
          {showAll ? "Show Less" : `Show All Features (${COMPARISON.length})`}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAll ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );
}

function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  return (
    <div className="space-y-3">
      {items.map((faq, idx) => {
        const isOpen = openIdx === idx;
        return (
          <motion.div key={faq.q} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: idx * 0.05 }}
            className={`rounded-xl border transition-all duration-300 ${isOpen ? "border-primary/40 bg-primary/5" : "border-[rgba(255,255,255,0.08)] bg-card/30 hover:bg-card/40"} backdrop-blur-xl`}
          >
            <button type="button" onClick={() => setOpenIdx(isOpen ? null : idx)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left">
              <span className="text-sm font-semibold text-white">{faq.q}</span>
              <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.3 }}><ChevronDown className="h-4 w-4 text-primary" /></motion.div>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div key="content" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                  <div className="px-5 pb-4"><p className="text-sm leading-relaxed text-[#94A3B8]">{faq.a}</p></div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}

export default function PricingPage() {
  const [annual, setAnnual] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col bg-background relative overflow-x-hidden">
      <Header />
      <FloatingOrb className="top-60 -left-40 w-[600px] h-[600px] bg-primary/[0.04]" />
      <FloatingOrb className="top-1/3 -right-40 w-[500px] h-[500px] bg-success/[0.03]" />
      <FloatingOrb className="bottom-1/4 left-1/3 w-[400px] h-[400px] bg-violet-500/[0.03]" />

      <main className="flex-grow relative z-10">
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-10 text-center sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider mb-4">
            <Sparkles className="w-3.5 h-3.5" /><span>Simple Pricing</span>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-3xl font-extrabold text-white sm:text-5xl tracking-tight">
            Choose Your <span className="gradient-text">Plan</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-3 text-base text-[#94A3B8] max-w-lg mx-auto">
            Use as much as you need — no hidden charges. The Free plan is always free!
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-8 flex items-center justify-center gap-3">
            <span className={`text-sm font-semibold transition-colors ${!annual ? "text-white" : "text-[#475569]"}`}>Monthly</span>
            <button type="button" onClick={() => setAnnual((a) => !a)}
              className="relative h-7 w-14 rounded-full bg-surface border border-[rgba(255,255,255,0.08)] transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40">
              <motion.span animate={{ x: annual ? 28 : 2 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className="absolute top-0.5 h-5 w-5 rounded-full bg-primary shadow-lg shadow-primary/30" />
            </button>
            <span className={`text-sm font-semibold transition-colors ${annual ? "text-white" : "text-[#475569]"}`}>Annual</span>
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
              className="inline-flex items-center gap-1 rounded-full bg-primary/20 border border-primary/30 px-2.5 py-1 text-[10px] font-bold text-primary">
              <Star className="w-3 h-3" />20% OFF
            </motion.span>
          </motion.div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3 items-stretch">
            {PLANS.map((plan) => (<PlanCard key={plan.name} plan={plan} annual={annual} />))}
          </div>
          <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {TRUST_BADGES.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-card/30 border border-[rgba(255,255,255,0.08)] backdrop-blur-sm">
                <Icon className="w-4 h-4 text-primary shrink-0" /><span className="text-[11px] font-medium text-[#94A3B8]">{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-[rgba(255,255,255,0.06)] bg-surface/30">
          <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
            <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
              <h2 className="text-2xl font-bold text-white sm:text-3xl">Plan <span className="gradient-text">Comparison</span></h2>
              <p className="mt-2 text-sm text-[#94A3B8]">Direct comparison of all features</p>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}>
              <ComparisonTable />
            </motion.div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-10">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">Questions & <span className="gradient-text">Answers</span></h2>
            <p className="mt-2 text-sm text-[#94A3B8]">Your questions, answered</p>
          </motion.div>
          <FaqAccordion items={FAQS} />
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="mt-8 text-center text-sm text-[#94A3B8]">
            More questions? <Link href="/contact" className="font-semibold text-primary hover:text-blue-300 transition-colors">Contact us</Link>
          </motion.p>
        </section>

        <section className="border-t border-[rgba(255,255,255,0.06)] relative overflow-hidden">
          <FloatingOrb className="top-1/2 left-1/3 w-96 h-96 bg-primary/[0.04]" />
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 text-center relative z-10">
            <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="space-y-6">
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5" />Start Free
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">Start <span className="gradient-text">Today</span></h2>
              <p className="text-sm sm:text-base text-[#94A3B8] max-w-xl mx-auto leading-relaxed">No credit card, no commitment. The Free plan is always free. Upgrade whenever you need.</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
                <Link href="/chat"
                  className="group relative inline-flex items-center gap-2.5 rounded-xl bg-primary hover:bg-primary-hover px-8 py-4 text-[15px] font-semibold text-white shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all duration-300 hover:scale-105 active:scale-95 overflow-hidden">
                  <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <Zap className="w-5 h-5 transition-transform group-hover:rotate-12 duration-300" />
                  <span>Start Free</span>
                  <ArrowRight className="w-5 h-5 transition-all group-hover:translate-x-1 duration-300" />
                </Link>
                <Link href="/pricing" className="btn-secondary">
                  <Star className="w-4 h-4 text-primary" /><span>Compare Plans</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
