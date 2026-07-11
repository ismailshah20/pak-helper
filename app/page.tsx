"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useInView, AnimatePresence } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  Sparkles,
  ArrowRight,
  UserCheck,
  FileSpreadsheet,
  Globe,
  CheckCircle,
  FileText,
  Search,
  BookOpen,
  Home as HomeIcon,
  CreditCard,
  Clock,
  ThumbsUp,
  Users,
  Star,
  Shield,
  Zap,
  ChevronRight,
  Brain,
  Bot,
} from "lucide-react";

// ─── Animated Counter ──────────────────────────────────────────────────────────
function Counter({ value, suffix = "", prefix = "" }: { value: number; suffix?: string; prefix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-50px" });

  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const duration = 1500;
    const step = Math.max(1, Math.floor(value / 60));
    const interval = setInterval(() => {
      start += step;
      if (start >= value) {
        setCount(value);
        clearInterval(interval);
      } else {
        setCount(start);
      }
    }, duration / 60);
    return () => clearInterval(interval);
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}{count.toLocaleString("en-PK")}{suffix}
    </span>
  );
}

// ─── Floating Orb ─────────────────────────────────────────────────────────────
function FloatingOrb({ className = "" }: { className?: string }) {
  const [animStyle, setAnimStyle] = useState<React.CSSProperties>({
    animation: "float 6s ease-in-out infinite",
    animationDelay: "0s",
  });

  useEffect(() => {
    setAnimStyle({
      animation: `float ${5 + Math.random() * 3}s ease-in-out infinite`,
      animationDelay: `${Math.random() * 2}s`,
    });
  }, []);

  return (
    <div
      className={`absolute rounded-full blur-3xl pointer-events-none ${className}`}
      style={animStyle}
    />
  );
}

// ─── Gradient Text ────────────────────────────────────────────────────────────
function GradientText({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`bg-gradient-to-r from-primary via-blue-400 to-indigo-400 bg-clip-text text-transparent bg-[length:200%_auto] animate-shimmer ${className}`}
    >
      {children}
    </span>
  );
}

// ─── Container variants ──────────────────────────────────────────────────────
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 100, damping: 15 },
  },
};

const sectionHeaderVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" },
  },
};

// ─── Feature Card ─────────────────────────────────────────────────────────────
function FeatureCard({
  icon: Icon,
  title,
  desc,
  badge,
  gradient,
  index,
}: {
  icon: typeof Sparkles;
  title: string;
  desc: string;
  badge: string;
  gradient: string;
  index: number;
}) {
  return (
    <motion.div
      variants={itemVariants}
      className="group relative"
    >
      <div className="relative h-full rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/40 backdrop-blur-xl p-6 shadow-premium hover:shadow-premium-lg transition-all duration-500 flex flex-col justify-between overflow-hidden hover:border-primary/20 hover:-translate-y-1">
        {/* Hover gradient overlay */}
        <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

        {/* Content */}
        <div className="relative z-10 space-y-4">
          <div className="flex justify-between items-center">
            <div className="h-11 w-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-110 group-hover:bg-primary/20 transition-all duration-300">
              <Icon className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-surface text-[#94A3B8] border border-[rgba(255,255,255,0.08)]">
              {badge}
            </span>
          </div>

          <h3 className="font-bold text-base text-white group-hover:text-primary transition-colors duration-300">
            {title}
          </h3>

          <p className="text-xs text-[#94A3B8] leading-relaxed group-hover:text-[#CBD5E1] transition-colors duration-300">
            {desc}
          </p>
        </div>

        <div className="relative z-10 mt-6 pt-3 border-t border-[rgba(255,255,255,0.06)]">
          <Link
            href="/chat"
            className="inline-flex items-center gap-1 text-xs font-bold text-primary group/link hover:text-blue-300 transition-colors"
          >
            <span>Get Started</span>
            <ArrowRight className="h-3 w-3 transition-transform group-hover/link:translate-x-1 duration-200" />
          </Link>
        </div>

        {/* Corner glow */}
        <div className="absolute -top-10 -right-10 w-20 h-20 bg-primary/10 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      </div>
    </motion.div>
  );
}

export default function Home() {
  const stats = [
    { label: "Active Users", value: 50000, suffix: "+", icon: Users },
    { label: "Govt & Edu Forms", value: 12, suffix: "+", icon: FileSpreadsheet },
    { label: "Avg Time Saved", value: 4, suffix: " Mins", icon: Clock },
    { label: "Success Rate", value: 99, suffix: "%", icon: ThumbsUp },
  ];

  const features = [
    {
      title: "CNIC / NADRA Applications",
      desc: "Autofill and check NADRA renewal forms, CNIC modifications and verification guidelines instantly.",
      icon: UserCheck,
      badge: "Govt",
      gradient: "from-primary/10 to-blue-600/5",
    },
    {
      title: "University Admissions",
      desc: "Simplify long university registration forms (NUST, FAST, HEC) with a single-click autofill.",
      icon: BookOpen,
      badge: "Edu",
      gradient: "from-blue-500/10 to-indigo-600/5",
    },
    {
      title: "Passport Application Guide",
      desc: "AI-assisted filling for passport applications, tracking, fee payments, and appointment schedules.",
      icon: Globe,
      badge: "Govt",
      gradient: "from-success/10 to-emerald-600/5",
    },
    {
      title: "Tax Return & FBR Filing",
      desc: "Simplified filing guide and auto-populated fields for IRS tax forms and local FBR tax returns.",
      icon: CreditCard,
      badge: "Finance",
      gradient: "from-warning/10 to-amber-600/5",
    },
    {
      title: "Jobs Search Aggregator",
      desc: "Search, filter, and apply to hundreds of remote and local jobs matching your specific skills.",
      icon: Search,
      badge: "Career",
      gradient: "from-violet-500/10 to-violet-600/5",
    },
    {
      title: "AI CV / Resume Builder",
      desc: "Generate professional, ATS-compliant CVs tailored for top Pakistani and multinational companies.",
      icon: FileText,
      badge: "Career",
      gradient: "from-rose-500/10 to-rose-600/5",
    },
    {
      title: "Scholarship Form Filler",
      desc: "Find national & international scholarships (HEC, Commonwealth) and autofill statement profiles.",
      icon: Sparkles,
      badge: "Edu",
      gradient: "from-cyan-500/10 to-cyan-600/5",
    },
    {
      title: "Property & Land Verification",
      desc: "Track property records, check registry formats, and auto-prepare transfer draft applications.",
      icon: HomeIcon,
      badge: "Legal",
      gradient: "from-orange-500/10 to-orange-600/5",
    },
  ];

  const steps = [
    {
      title: "Create Your Profile",
      desc: "Upload your basic details, education, and documents once.",
      icon: UserCheck,
      step: "01",
    },
    {
      title: "Select Your Task",
      desc: "Choose what you need — CV building, job apply, or form filling.",
      icon: Bot,
      step: "02",
    },
    {
      title: "AI Fills Everything",
      desc: "Our advanced AI automatically matches and fills online fields.",
      icon: Brain,
      step: "03",
    },
    {
      title: "Review & Submit",
      desc: "Review, finalize, and submit your forms. Easy and fast!",
      icon: CheckCircle,
      step: "04",
    },
  ];

  const testimonials = [
    {
      quote: "My passport renewal form was completed in 5 minutes. PakHelper auto-filled everything — no manual input needed!",
      author: "Zeeshan Ahmed",
      role: "Freelance Graphic Designer, Lahore",
    },
    {
      quote: "University application forms have always been a headache. FAST & NUST forms were so easy with this. Highly recommended!",
      author: "Ayesha Malik",
      role: "BSCS Student, Karachi",
    },
    {
      quote: "I built my resume using the AI CV Builder and applied to 5 remote jobs. Within a week, I got 2 interviews. Absolutely stellar tool!",
      author: "Kamran Khan",
      role: "Software Engineer, Islamabad",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background transition-colors duration-300 relative overflow-x-hidden">
      <Header />

      {/* ── Background orbs ───────────────────────────────────────────── */}
      <FloatingOrb className="top-40 -left-40 w-[500px] h-[500px] bg-primary/5" />
      <FloatingOrb className="top-1/3 -right-40 w-[400px] h-[400px] bg-success/5" />

      {/* ══════════════════════════════════════════════════════════════════
         HERO SECTION
      ══════════════════════════════════════════════════════════════════ */}
      <section className="relative py-28 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background/95 to-background/80 animate-gradient-shift opacity-50" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.08)_0%,rgba(16,185,129,0.05)_50%,transparent_100%)] rounded-full blur-[120px] pointer-events-none" />

        <div className="mx-auto max-w-7xl relative z-10 text-center space-y-10">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Pakistan&apos;s First AI Assistant</span>
            </div>
          </motion.div>

          {/* Heading */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.6 }}
            className="space-y-4"
          >
            <h1 className="text-hero text-white tracking-tight leading-[1.1]">
              Your AI Assistant <br />
              for <GradientText>Everything</GradientText>
            </h1>
            <p className="text-body text-[#94A3B8] max-w-2xl mx-auto leading-relaxed">
              CNIC, Jobs, Forms, CV —{" "}
              <span className="text-primary font-semibold">all done by AI</span>
            </p>
            <p className="text-caption text-[#64748B] max-w-xl mx-auto">
              Chat in your language and get all your government and career tasks done.
            </p>
          </motion.div>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link
              href="/chat"
              className="group relative inline-flex items-center gap-2.5 rounded-xl bg-primary hover:bg-primary-hover px-8 py-4 text-[15px] font-semibold text-white shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all duration-300 hover:scale-105 active:scale-95 overflow-hidden"
            >
              <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <Sparkles className="h-5 w-5 transition-transform group-hover:rotate-12 duration-300" />
              <span>Start Chatting Now</span>
              <ArrowRight className="h-5 w-5 transition-all group-hover:translate-x-1 duration-300" />
            </Link>

            <Link
              href="/pricing"
              className="btn-secondary"
            >
              <Star className="h-5 w-5 text-primary" />
              <span>View Pricing</span>
            </Link>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-10 max-w-5xl mx-auto"
          >
            {stats.map((stat, idx) => {
              const Icon = stat.icon;
              return (
                <div
                  key={idx}
                  className="group relative rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/40 backdrop-blur-xl p-5 text-center space-y-2 hover:border-primary/30 transition-all duration-500 hover:shadow-glow-teal"
                >
                  <div className="flex justify-center">
                    <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 group-hover:bg-primary/20 transition-colors duration-300">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white">
                    <Counter value={stat.value} suffix={stat.suffix || ""} />
                  </div>
                  <div className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider">
                    {stat.label}
                  </div>
                </div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
         FEATURES SECTION
      ══════════════════════════════════════════════════════════════════ */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 border-t border-[rgba(255,255,255,0.06)] relative overflow-hidden">
        <FloatingOrb className="top-20 right-20 w-60 h-60 bg-primary/5" />
        <FloatingOrb className="bottom-20 left-20 w-60 h-60 bg-success/5" />

        <div className="mx-auto max-w-7xl space-y-14 relative z-10">
          <motion.div
            variants={sectionHeaderVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto space-y-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider">
              <Shield className="h-3 w-3" />
              <span>8 Premium Features</span>
            </div>
            <h2 className="text-heading text-white tracking-tight">
              Everything You Need,{" "}
              <GradientText>One Solution</GradientText>
            </h2>
            <p className="text-caption text-[#94A3B8]">
              Feature sets designed specifically for the Pakistani market and government systems.
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            className="grid gap-5 md:grid-cols-2 lg:grid-cols-4"
          >
            {features.map((feat, idx) => (
              <FeatureCard key={idx} {...feat} index={idx} />
            ))}
          </motion.div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
         HOW IT WORKS
      ══════════════════════════════════════════════════════════════════ */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 border-y border-[rgba(255,255,255,0.06)] relative overflow-hidden">
        <FloatingOrb className="top-1/3 left-1/4 w-72 h-72 bg-primary/5" />

        <div className="mx-auto max-w-7xl space-y-16 relative z-10">
          <motion.div
            variants={sectionHeaderVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto space-y-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="h-3 w-3" />
              <span>Simple Process</span>
            </div>
            <h2 className="text-heading text-white tracking-tight">
              How It <GradientText>Works</GradientText>
            </h2>
            <p className="text-caption text-[#94A3B8]">
              Getting your work done with PakHelper is incredibly easy. Just follow 4 steps.
            </p>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-4 relative">
            <div className="hidden md:block absolute top-16 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />

            {steps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 40 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ delay: idx * 0.12, duration: 0.5, ease: "easeOut" }}
                  className="relative group"
                >
                  <div className="relative bg-card/40 backdrop-blur-xl border border-[rgba(255,255,255,0.08)] rounded-xl p-7 space-y-4 hover:border-primary/40 transition-all duration-500 h-full hover:shadow-premium">
                    <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-primary text-white text-[10px] font-extrabold flex items-center justify-center shadow-lg shadow-primary/30">
                      {step.step}
                    </div>

                    <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary to-blue-600 text-white flex items-center justify-center shadow-lg shadow-primary/20 group-hover:scale-110 transition-transform duration-300">
                      <Icon className="h-6 w-6" />
                    </div>

                    <h3 className="font-bold text-lg text-white">
                      {step.title}
                    </h3>
                    <p className="text-caption text-[#94A3B8] leading-relaxed group-hover:text-[#CBD5E1] transition-colors duration-300">
                      {step.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
         TESTIMONIALS
      ══════════════════════════════════════════════════════════════════ */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <FloatingOrb className="top-40 -right-20 w-80 h-80 bg-success/5" />

        <div className="mx-auto max-w-7xl space-y-14 relative z-10">
          <motion.div
            variants={sectionHeaderVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto space-y-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider">
              <Star className="h-3 w-3" />
              <span>Testimonials</span>
            </div>
            <h2 className="text-heading text-white tracking-tight">
              What People <GradientText>Say</GradientText>
            </h2>
            <p className="text-caption text-[#94A3B8]">
              Thousands of Pakistani professionals and graduates are using PakHelper.
            </p>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-3">
            {testimonials.map((test, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ delay: idx * 0.1, duration: 0.5 }}
                className="group"
              >
                <div className="h-full rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/40 backdrop-blur-xl p-7 shadow-premium hover:shadow-premium-lg transition-all duration-500 flex flex-col justify-between hover:border-primary/30 hover:-translate-y-1">
                  <div className="text-4xl font-serif text-primary/30 leading-none mb-2">&ldquo;</div>

                  <p className="text-caption text-[#CBD5E1] leading-relaxed italic flex-grow">
                    {test.quote}
                  </p>

                  <div className="mt-6 pt-4 border-t border-[rgba(255,255,255,0.06)]">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-blue-500 flex items-center justify-center text-white text-xs font-bold">
                        {test.author.split(" ").map(w => w[0]).join("").slice(0, 2)}
                      </div>
                      <div>
                        <h5 className="font-bold text-sm text-white">{test.author}</h5>
                        <span className="text-[11px] text-primary font-medium">{test.role}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
         CTA SECTION
      ══════════════════════════════════════════════════════════════════ */}
      <section className="py-28 px-4 sm:px-6 lg:px-8 border-t border-[rgba(255,255,255,0.06)] relative overflow-hidden">
        <FloatingOrb className="top-1/2 left-1/3 w-96 h-96 bg-primary/5" />
        <FloatingOrb className="top-1/3 right-1/4 w-64 h-64 bg-success/5" />

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mx-auto max-w-5xl relative z-10"
        >
          <div className="relative rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/30 backdrop-blur-2xl p-8 sm:p-14 shadow-premium-lg text-center space-y-8 overflow-hidden">
            <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/5 rounded-full blur-[100px]" />
            <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-success/5 rounded-full blur-[100px]" />

            <div className="relative z-10 space-y-5 max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold uppercase tracking-wider">
                <Zap className="h-3.5 w-3.5" />
                <span>Free Tier Available</span>
              </div>

              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
                Start <GradientText>Free</GradientText>
                <br />
                Scale with Pro
              </h2>

              <p className="text-caption sm:text-body text-[#94A3B8] leading-relaxed max-w-lg mx-auto">
                Basic tier is always free. Unlimited jobs, auto-applying, and Claude access — choose Pro.
              </p>
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/pricing"
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover px-8 py-4 text-[15px] font-semibold text-white shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all duration-300 hover:scale-105 active:scale-95"
              >
                <span>View Pricing Plans</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 duration-200" />
              </Link>
              <Link
                href="/chat"
                className="btn-secondary"
              >
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Chat with Assistant</span>
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <Footer />
    </div>
  );
}
