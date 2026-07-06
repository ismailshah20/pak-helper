"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  Sparkles,
  ShieldCheck,
  Receipt,
  Ban,
  Wallet,
  ChevronDown,
  ArrowRight,
  Zap,
  Star,
  Crown,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

// ─── Types ───────────────────────────────────────────────────────────────────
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

interface ComparisonRow {
  feature: string;
  free: string | boolean;
  pro: string | boolean;
  business: string | boolean;
}

interface FaqItem {
  q: string;
  a: string;
}

// ─── Data ─────────────────────────────────────────────────────────────────────
const PLANS: Plan[] = [
  {
    name: "Free",
    tagline: "Shuru karne ke liye",
    price: 0,
    currency: "Rs.",
    period: "/mahina",
    gradient: "from-slate-600 to-slate-500",
    features: [
      { text: "5 AI chats / din", included: true },
      { text: "Basic job search", included: true },
      { text: "1 CV template", included: true },
      { text: "2 form fills / mahina", included: true },
      { text: "Community support", included: true },
      { text: "Advanced analytics", included: false },
      { text: "Priority support", included: false },
      { text: "API access", included: false },
    ],
    cta: "Shuru karo Free mein",
    ctaLink: "/chat",
  },
  {
    name: "Pro",
    tagline: "Job hunters ke liye best",
    price: 999,
    currency: "Rs.",
    period: "/mo",
    popular: true,
    gradient: "from-teal-500 to-emerald-500",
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
    cta: "Upgrade Karo",
    ctaLink: "/chat",
  },
  {
    name: "Business",
    tagline: "Teams aur companies",
    price: 2999,
    currency: "Rs.",
    period: "/mo",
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
    cta: "Contact Sales",
    ctaLink: "/contact",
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
  {
    q: "Kya main kabhi bhi plan cancel kar sakta hoon?",
    a: "Bilkul! Aap apna subscription kabhi bhi cancel kar sakte hain — koi lock-in contract nahi hai. Cancel karne ke baad aapka current billing cycle khatam hone tak access milta rahega. Free plan par kabhi bhi aa sakte hain.",
  },
  {
    q: "Payment kaise karoon?",
    a: "Hum JazzCash, EasyPaisa, aur major debit/credit cards accept karte hain. Corporate clients ke liye invoice-based payment bhi available hai. Saare payments 100% secure aur encrypted hain.",
  },
  {
    q: "Free plan mein kya limit hai?",
    a: "Free plan mein aapko 5 AI chats per din, basic job search, 1 CV template, aur 2 form fills per mahina milte hain. Free plan hamesha free rahega — kabhi bhi upgrade zaroorat nahi hai.",
  },
  {
    q: "Annual billing pe kitna discount milta hai?",
    a: "Annual billing choose karne par aapko 20% discount milta hai — yani saal mein 2.4 mahine free! Pro plan annual mode mein sirf Rs. 799/month aur Business Rs. 2,399/month ho jata hai.",
  },
  {
    q: "Kya mera data safe hai?",
    a: "Ji haan! Hum aapka data kabhi kisi third-party ko nahi bechte. Saari chats, forms, aur personal info end-to-end encrypted hai aur secure tareeqe se store ki jaati hai. GDPR aur Pakistan's data protection laws ke mutabiq compliant hain.",
  },
  {
    q: "Business plan mein team members kaise add karun?",
    a: "Business plan mein aap 5 team members tak add kar sakte hain. Har member ka alag login hoga, lekin resources shared honge. Aap apna brand (logo, colors) bhi laga sakte hain.",
  },
];

const TRUST_BADGES = [
  { icon: ShieldCheck, label: "Secure & Encrypted" },
  { icon: Receipt, label: "No Hidden Fees" },
  { icon: Ban, label: "Cancel Anytime" },
  { icon: Wallet, label: "JazzCash / EasyPaisa" },
];

// ─── Card variants ───────────────────────────────────────────────────────────
const cardVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.12, duration: 0.5, ease: "easeOut" },
  }),
};

// ─── Plan Card ───────────────────────────────────────────────────────────────
function PlanCard({ plan, annual }: { plan: Plan; annual: boolean }) {
  const effectivePrice = annual && plan.price > 0 ? Math.round(plan.price * 0.8) : plan.price;

  return (
    <motion.div
      custom={PLANS.indexOf(plan)}
      variants={cardVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-50px" }}
      className={`relative flex flex-col rounded-2xl p-6 sm:p-7 transition-all duration-500 group ${
        plan.popular
          ? "bg-navy-800/40 border-2 border-teal-500/60 shadow-[0_0_50px_rgba(13,148,136,0.2)] hover:shadow-[0_0_60px_rgba(13,148,136,0.3)] lg:-translate-y-3"
          : "bg-white/5 border border-slate-700/60 hover:border-teal-500/40"
      } backdrop-blur-xl`}
    >
      {/* Glass overlay */}
      <div
        className={`absolute inset-0 rounded-2xl pointer-events-none ${
          plan.popular
            ? "bg-gradient-to-b from-teal-500/5 to-transparent"
            : "bg-gradient-to-b from-white/[0.04] to-transparent"
        }`}
      />

      {/* Animated glow border for popular */}
      {plan.popular && (
        <>
          <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-r from-teal-400/0 via-teal-400/20 to-teal-400/0 animate-gradient-shift pointer-events-none opacity-50" />
          <div className="absolute -inset-0.5 rounded-2xl bg-teal-500/10 blur-xl animate-glow-pulse pointer-events-none" />
        </>
      )}

      {/* Most Popular Badge */}
      {plan.popular && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 15, delay: 0.3 }}
            className="relative"
          >
            <div className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xl shadow-teal-600/40">
              <Sparkles className="w-3 h-3" />
              Most Popular
            </div>
            {/* Glow ring */}
            <div className="absolute -inset-1 rounded-full bg-teal-500/20 blur-md animate-pulse-soft -z-10" />
          </motion.div>
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center gap-2.5 mb-1">
          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${plan.gradient} flex items-center justify-center shadow-lg`}>
            <Crown className="w-4 h-4 text-white" />
          </div>
          <h3 className="text-lg font-extrabold text-white tracking-tight">{plan.name}</h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">{plan.tagline}</p>

        {/* Price */}
        <div className="flex items-end gap-1 mb-2">
          <span className="text-sm text-slate-400 font-medium">{plan.currency}</span>
          <span className="text-4xl font-extrabold text-white tabular-nums">
            {effectivePrice.toLocaleString("en-PK")}
          </span>
          <span className="text-sm text-slate-400 mb-1">{plan.period}</span>
        </div>
        {annual && plan.price > 0 && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xs text-teal-400 mb-4"
          >
            Rs. {(effectivePrice * 12).toLocaleString("en-PK")} billed yearly (save 20%)
          </motion.p>
        )}
        {plan.price === 0 && <div className="h-5 mb-4" />}

        {/* CTA Button */}
        <Link
          href={plan.ctaLink}
          className={`group relative overflow-hidden rounded-xl py-3 text-sm font-bold text-center transition-all duration-300 active:scale-[0.97] ${
            plan.popular
              ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-lg shadow-teal-600/25 hover:shadow-teal-500/40 hover:from-teal-500 hover:to-emerald-500"
              : plan.price === 0
              ? "bg-white/10 text-white hover:bg-white/15 border border-slate-600/50"
              : "bg-teal-600/80 text-white hover:bg-teal-500 border border-teal-500/30"
          }`}
        >
          <span className="relative z-10 inline-flex items-center gap-1.5">
            {plan.cta}
            {plan.price === 0 && (
              <ArrowRight className="w-4 h-4 transition-all group-hover:translate-x-1 duration-200" />
            )}
            {plan.price > 0 && (
              <Zap className="w-3.5 h-3.5 transition-all group-hover:scale-110 duration-200" />
            )}
          </span>
        </Link>

        {/* Features */}
        <ul className="mt-5 space-y-2.5 flex-grow">
          {plan.features.map((f) => (
            <li key={f.text} className="flex items-start gap-2.5 text-xs">
              <span
                className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                  f.included
                    ? "bg-teal-500/15 text-teal-400"
                    : "bg-slate-800 text-slate-600"
                }`}
              >
                {f.included ? (
                  <Check className="w-2.5 h-2.5" />
                ) : (
                  <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </span>
              <span className={f.included ? "text-slate-300" : "text-slate-600"}>{f.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

// ─── Comparison Table ────────────────────────────────────────────────────────
function ComparisonTable() {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? COMPARISON : COMPARISON.slice(0, 5);

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-white/5 backdrop-blur-xl overflow-hidden">
      <div className="grid grid-cols-4 gap-px bg-slate-800/40">
        {/* Header */}
        <div className="bg-navy-950/80 p-3 sm:p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white">Features</span>
        </div>
        <div className="bg-navy-950/80 p-3 sm:p-4 text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Free</span>
        </div>
        <div className="bg-navy-950/80 p-3 sm:p-4 text-center relative">
          <span className="text-[11px] font-bold uppercase tracking-wider text-teal-400">Pro</span>
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-teal-500 to-emerald-500" />
        </div>
        <div className="bg-navy-950/80 p-3 sm:p-4 text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-400">Business</span>
        </div>

        {/* Rows */}
        {visible.map((row, idx) => (
          <div key={row.feature} className={`contents ${idx % 2 === 0 ? "" : ""}`}>
            <div className="bg-navy-900/30 p-3 sm:p-4 border-t border-slate-800/40">
              <span className="text-xs text-slate-300">{row.feature}</span>
            </div>
            {[row.free, row.pro, row.business].map((val, i) => (
              <div
                key={i}
                className={`bg-navy-900/30 p-3 sm:p-4 text-center border-t border-slate-800/40 ${
                  i === 1 ? "bg-teal-500/5" : ""
                }`}
              >
                {typeof val === "boolean" ? (
                  val ? (
                    <Check className="w-4 h-4 text-emerald-400 mx-auto" />
                  ) : (
                    <svg className="w-4 h-4 text-slate-600 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )
                ) : (
                  <span className={`text-xs font-medium ${i === 1 ? "text-teal-300" : i === 2 ? "text-violet-300" : "text-slate-400"}`}>
                    {val}
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {COMPARISON.length > 5 && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="w-full py-3 text-xs font-semibold text-teal-400 hover:text-teal-300 hover:bg-white/5 transition-colors flex items-center justify-center gap-1.5"
        >
          {showAll ? "Show Less" : `Show All Features (${COMPARISON.length})`}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAll ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );
}

// ─── FAQ Accordion ───────────────────────────────────────────────────────────
function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <div className="space-y-3">
      {items.map((faq, idx) => {
        const isOpen = openIdx === idx;
        return (
          <motion.div
            key={faq.q}
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: idx * 0.05 }}
            className={`rounded-xl border transition-all duration-300 ${
              isOpen
                ? "border-teal-500/40 bg-teal-500/5"
                : "border-slate-800 bg-white/5 hover:bg-white/[0.07]"
            } backdrop-blur-xl`}
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="text-sm font-semibold text-white">{faq.q}</span>
              <motion.div
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={{ duration: 0.3 }}
                className="shrink-0"
              >
                <ChevronDown className="h-4 w-4 text-teal-400" />
              </motion.div>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-4">
                    <p className="text-sm leading-relaxed text-slate-400">{faq.a}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}

// ─── Floating Orb ────────────────────────────────────────────────────────────
function FloatingOrb({ className = "" }: { className?: string }) {
  return (
    <div
      className={`absolute rounded-full blur-3xl pointer-events-none ${className}`}
      style={{
        animation: `float ${3 + Math.random() * 2}s ease-in-out infinite`,
        animationDelay: `${Math.random() * 2}s`,
      }}
    />
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═════════════════════════════════════════════════════════════════════════════
export default function PricingPage() {
  const [annual, setAnnual] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col bg-navy-950 bg-[#0a1022] relative overflow-x-hidden">
      <Header />

      {/* Background orbs */}
      <FloatingOrb className="top-60 -left-40 w-[600px] h-[600px] bg-teal-500/[0.04]" />
      <FloatingOrb className="top-1/3 -right-40 w-[500px] h-[500px] bg-emerald-500/[0.03]" />
      <FloatingOrb className="bottom-1/4 left-1/3 w-[400px] h-[400px] bg-violet-500/[0.03]" />

      <main className="flex-grow relative z-10">
        {/* ══════════════════════════════════════════════════════════════════
            HERO + PLANS
        ══════════════════════════════════════════════════════════════════ */}
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-10 text-center sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider mb-4"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Simple Pricing</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-3xl font-extrabold text-white sm:text-5xl tracking-tight"
          >
            Apna Plan <span className="bg-gradient-to-r from-teal-400 to-emerald-400 bg-clip-text text-transparent">Choose Karo</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mt-3 text-base text-slate-400 max-w-lg mx-auto"
          >
            Jitna chahiye utna use karo — koi hidden charges nahi. Free plan hamesha free hai!
          </motion.p>

          {/* Billing toggle */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-8 flex items-center justify-center gap-3"
          >
            <span className={`text-sm font-semibold transition-colors ${!annual ? "text-white" : "text-slate-500"}`}>
              Monthly
            </span>
            <button
              type="button"
              onClick={() => setAnnual((a) => !a)}
              className="relative h-7 w-14 rounded-full bg-navy-800 border border-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500/40"
              aria-label="Toggle annual billing"
            >
              <motion.span
                animate={{ x: annual ? 28 : 2 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className="absolute top-0.5 h-5 w-5 rounded-full bg-teal-500 shadow-lg shadow-teal-500/30"
              />
            </button>
            <span className={`text-sm font-semibold transition-colors ${annual ? "text-white" : "text-slate-500"}`}>
              Annual
            </span>
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              whileInView={{ scale: 1 }}
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal-500/20 to-emerald-500/20 border border-teal-500/30 px-2.5 py-1 text-[10px] font-bold text-teal-400"
            >
              <Star className="w-3 h-3" />
              20% OFF
            </motion.span>
          </motion.div>
        </section>

        {/* ── Plan Cards ────────────────────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3 items-stretch">
            {PLANS.map((plan) => (
              <PlanCard key={plan.name} plan={plan} annual={annual} />
            ))}
          </div>

          {/* Trust badges below cards */}
          <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {TRUST_BADGES.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white/5 border border-slate-800/60 backdrop-blur-sm">
                <Icon className="w-4 h-4 text-teal-400 shrink-0" />
                <span className="text-[11px] font-medium text-slate-300">{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            FEATURE COMPARISON TABLE
        ══════════════════════════════════════════════════════════════════ */}
        <section className="border-y border-slate-800/50 bg-navy-900/30">
          <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-10"
            >
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                Plans ka <span className="bg-gradient-to-r from-teal-400 to-emerald-400 bg-clip-text text-transparent">Comparison</span>
              </h2>
              <p className="mt-2 text-sm text-slate-400">Sabhi features ka direct comparison dekhein</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <ComparisonTable />
            </motion.div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            FAQ ACCORDION
        ══════════════════════════════════════════════════════════════════ */}
        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Sawal Aur <span className="bg-gradient-to-r from-teal-400 to-emerald-400 bg-clip-text text-transparent">Jawab</span>
            </h2>
            <p className="mt-2 text-sm text-slate-400">Aapke zehan mein jo sawaal hain, unke jawab yahan hain</p>
          </motion.div>

          <FaqAccordion items={FAQS} />

          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mt-8 text-center text-sm text-slate-400"
          >
            Koi aur sawaal?{" "}
            <Link href="/contact" className="font-semibold text-teal-400 hover:text-teal-300 transition-colors">
              Hamse contact karo
            </Link>
          </motion.p>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            CTA SECTION
        ══════════════════════════════════════════════════════════════════ */}
        <section className="border-t border-slate-800/50 relative overflow-hidden">
          <FloatingOrb className="top-1/2 left-1/3 w-96 h-96 bg-teal-500/[0.04]" />

          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="space-y-6"
            >
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5" />
                Start Free
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                Aaj hi <span className="bg-gradient-to-r from-teal-400 to-emerald-400 bg-clip-text text-transparent">shuru karo</span>
              </h2>

              <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto leading-relaxed">
                Koi credit card nahi, koi commitment nahi. Free plan hamesha free rahega. Jab bhi zaroorat ho, upgrade kar lena.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
                <Link
                  href="/chat"
                  className="group relative inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-8 py-4 text-base font-bold text-white shadow-xl shadow-teal-600/30 hover:shadow-teal-500/50 transition-all duration-300 hover:scale-105 active:scale-95 overflow-hidden"
                >
                  <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <Zap className="w-5 h-5 transition-transform group-hover:rotate-12 duration-300" />
                  <span>Shuru karo Free mein</span>
                  <ArrowRight className="w-5 h-5 transition-all group-hover:translate-x-1 duration-300" />
                </Link>

                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-white/5 px-8 py-4 text-sm font-semibold text-slate-200 hover:bg-white/10 hover:border-teal-500/50 transition-all duration-300 active:scale-95"
                >
                  <Star className="w-4 h-4 text-teal-400" />
                  <span>Compare Plans</span>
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
