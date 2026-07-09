"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useInView, useMotionValue, useSpring, AnimatePresence } from "framer-motion";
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
  FileCheck,
  Users,
  Star,
  Shield,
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

// ─── Tilt Card ────────────────────────────────────────────────────────────────
function TiltCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const springX = useSpring(x, { stiffness: 150, damping: 15 });
  const springY = useSpring(y, { stiffness: 150, damping: 15 });

  const handleMouseMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width);
    y.set((e.clientY - rect.top) / rect.height);
  };

  const handleMouseLeave = () => {
    x.set(0.5);
    y.set(0.5);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transformStyle: "preserve-3d",
        transform: `perspective(800px) rotateX(${(0.5 - springY.get()) * 8}deg) rotateY(${(springX.get() - 0.5) * 8}deg)`,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── Floating Orb ─────────────────────────────────────────────────────────────
function FloatingOrb({ className = "" }: { className?: string }) {
  // Server and initial client render use fixed defaults so they match.
  // Real randomisation kicks in after mount via useEffect.
  const [animStyle, setAnimStyle] = useState<React.CSSProperties>({
    animation: "float 4s ease-in-out infinite",
    animationDelay: "0s",
  });

  useEffect(() => {
    setAnimStyle({
      animation: `float ${3 + Math.random() * 2}s ease-in-out infinite`,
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

// ─── Gradient Shine Text ──────────────────────────────────────────────────────
function GradientText({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`bg-gradient-to-r from-teal-400 via-emerald-400 to-teal-300 bg-clip-text text-transparent bg-[length:200%_auto] animate-shimmer ${className}`}
    >
      {children}
    </span>
  );
}

// ─── Container variants (reused) ──────────────────────────────────────────────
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
      gradient: "from-teal-500/10 to-teal-600/5",
    },
    {
      title: "University Admissions",
      desc: "Simplify long university registration forms (NUST, FAST, HEC) with a single-click autofill.",
      icon: BookOpen,
      badge: "Edu",
      gradient: "from-blue-500/10 to-blue-600/5",
    },
    {
      title: "Passport Application Guide",
      desc: "AI-assisted filling for passport applications, tracking, fee payments, and appointment schedules.",
      icon: Globe,
      badge: "Govt",
      gradient: "from-emerald-500/10 to-emerald-600/5",
    },
    {
      title: "Tax Return & FBR Filing",
      desc: "Simplified filing guide and auto-populated fields for IRS tax forms and local FBR tax returns.",
      icon: CreditCard,
      badge: "Finance",
      gradient: "from-amber-500/10 to-amber-600/5",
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
      title: "Profile Banayein",
      desc: "Apni basic detail, education aur documents upload karein. Profile sirf ek baar banani hoti hai.",
      icon: UserCheck,
      step: "01",
    },
    {
      title: "Task Select Karein",
      desc: "Jo kaam karna chahte hain (CV building, job apply, ya NADRA/Uni form filling) select karein.",
      icon: Sparkles,
      step: "02",
    },
    {
      title: "AI Form Fill Karey",
      desc: "Hamara advanced AI system automatically online fields ko match karke form fill kardega.",
      icon: FileCheck,
      step: "03",
    },
    {
      title: "Submit Karein",
      desc: "Review karein aur finalize karke apna forms submittals complete karein. Easy and fast!",
      icon: CheckCircle,
      step: "04",
    },
  ];

  const testimonials = [
    {
      quote: "Mera Passport renewal form sirf 5 mint me complete hogya. PakHelper ne data autofill kiya, manual input ki zaroorat hi nahi pari!",
      author: "Zeeshan Ahmed",
      role: "Freelance Graphic Designer, Lahore",
    },
    {
      quote: "University application forms fill karna hamesha se headache raha hai. Fast & NUST ke forms me isne bohot help ki. highly recommended!",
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
    <div className="flex flex-col min-h-screen bg-navy transition-colors duration-300 relative overflow-x-hidden">
      <Header />

      {/* ── Background orbs ───────────────────────────────────────────── */}
      <FloatingOrb className="top-40 -left-40 w-[500px] h-[500px] bg-teal-500/5" />
      <FloatingOrb className="top-1/3 -right-40 w-[400px] h-[400px] bg-emerald-500/5" />

      {/* ══════════════════════════════════════════════════════════════════
         HERO SECTION
      ══════════════════════════════════════════════════════════════════ */}
      <section className="relative py-28 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-to-b from-navy via-navy/95 to-navy/80 animate-gradient-shift opacity-50" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[radial-gradient(ellipse_at_center,rgba(13,148,136,0.08)_0%,rgba(5,150,105,0.05)_50%,transparent_100%)] rounded-full blur-[120px] pointer-events-none" />

        <div className="mx-auto max-w-7xl relative z-10 text-center space-y-10">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider animate-glow-pulse">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Pakistan Ka Pehla AI Assistant</span>
            </div>
          </motion.div>

          {/* Heading */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.6 }}
            className="space-y-4"
          >
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold text-white tracking-tight leading-[1.1]">
              Pakistan Ka Pehla <br />
              <GradientText>AI Assistant</GradientText>
            </h1>
            <p className="text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
              CNIC, Jobs, Forms, CV — <span className="text-teal-400 font-semibold">sab AI kare</span>
            </p>
            <p className="text-sm text-slate-500 max-w-xl mx-auto">
              Roman Urdu mein baat karo aur apne sare government aur career kaam karwaye.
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
              className="group relative inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-8 py-4 text-base font-bold text-white shadow-xl shadow-teal-600/30 hover:shadow-teal-500/50 transition-all duration-300 hover:scale-105 active:scale-95 overflow-hidden"
            >
              <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <Sparkles className="h-5 w-5 transition-transform group-hover:rotate-12 duration-300" />
              <span>Start Chatting Now</span>
              <ArrowRight className="h-5 w-5 transition-all group-hover:translate-x-1 duration-300" />
            </Link>

            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-white/5 px-8 py-4 text-base font-semibold text-slate-200 hover:bg-white/10 hover:border-teal-500/50 transition-all duration-300 active:scale-95"
            >
              <Star className="h-5 w-5 text-teal-400" />
              <span>Pricing Dekho</span>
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
                  className="group relative rounded-2xl border border-slate-800/80 bg-navy-900/50 p-5 text-center space-y-2 hover:border-teal-500/30 transition-all duration-500 hover:shadow-lg hover:shadow-teal-500/5"
                >
                  <div className="flex justify-center">
                    <div className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/20 group-hover:bg-teal-500/20 transition-colors duration-300">
                      <Icon className="h-5 w-5 text-teal-400" />
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-white">
                    <Counter value={stat.value} suffix={stat.suffix || ""} />
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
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
      <section className="py-24 px-4 sm:px-6 lg:px-8 border-t border-slate-800/50 relative overflow-hidden">
        <FloatingOrb className="top-20 right-20 w-60 h-60 bg-teal-500/5" />
        <FloatingOrb className="bottom-20 left-20 w-60 h-60 bg-emerald-500/5" />

        <div className="mx-auto max-w-7xl space-y-14 relative z-10">
          <motion.div
            variants={sectionHeaderVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto space-y-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider">
              <Shield className="h-3 w-3" />
              <span>8 Premium Features</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Har Problem Ka <GradientText>Ek Hi Solution</GradientText>
            </h2>
            <p className="text-sm text-slate-400">
              Pakistani market aur government systems ke mutabiq design kiye gaye feature sets.
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            className="grid gap-5 md:grid-cols-2 lg:grid-cols-4"
          >
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={idx}
                  variants={itemVariants}
                  className="group relative"
                >
                  <TiltCard className="h-full">
                    <div className="relative h-full rounded-2xl border border-slate-800/80 bg-gradient-to-br from-navy-900/80 to-navy-900/40 p-6 shadow-lg hover:shadow-xl transition-all duration-500 flex flex-col justify-between overflow-hidden">
                      {/* Hover gradient overlay */}
                      <div className={`absolute inset-0 bg-gradient-to-br ${feat.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

                      {/* Content */}
                      <div className="relative z-10 space-y-4">
                        <div className="flex justify-between items-center">
                          <div className="h-11 w-11 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 group-hover:scale-110 group-hover:bg-teal-500/20 transition-all duration-300">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-800/80 text-slate-400 border border-slate-700/50">
                            {feat.badge}
                          </span>
                        </div>

                        <h3 className="font-bold text-base text-white group-hover:text-teal-300 transition-colors duration-300">
                          {feat.title}
                        </h3>

                        <p className="text-xs text-slate-400 leading-relaxed group-hover:text-slate-300 transition-colors duration-300">
                          {feat.desc}
                        </p>
                      </div>

                      <div className="relative z-10 mt-6 pt-3 border-t border-slate-800/50">
                        <Link
                          href="/chat"
                          className="inline-flex items-center gap-1 text-xs font-bold text-teal-400 group/link hover:text-teal-300 transition-colors"
                        >
                          <span>Access Helper</span>
                          <ArrowRight className="h-3 w-3 transition-transform group-hover/link:translate-x-1 duration-200" />
                        </Link>
                      </div>

                      {/* Corner glow */}
                      <div className="absolute -top-10 -right-10 w-20 h-20 bg-teal-500/10 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    </div>
                  </TiltCard>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
         HOW IT WORKS
      ══════════════════════════════════════════════════════════════════ */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 border-y border-slate-800/50 relative overflow-hidden">
        <FloatingOrb className="top-1/3 left-1/4 w-72 h-72 bg-teal-500/5" />

        <div className="mx-auto max-w-7xl space-y-16 relative z-10">
          <motion.div
            variants={sectionHeaderVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto space-y-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="h-3 w-3" />
              <span>Simple Process</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Kaise <GradientText>Kaam Karta Hai?</GradientText>
            </h2>
            <p className="text-sm text-slate-400">
              PakHelper se apna kaam karwana nihayat asaan hai. Sirf 4 steps follow karein.
            </p>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-4 relative">
            {/* Connecting line */}
            <div className="hidden md:block absolute top-16 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-transparent via-teal-500/30 to-transparent" />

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
                  <div className="relative bg-gradient-to-b from-navy-900/90 to-navy-900/40 border border-slate-800/80 rounded-2xl p-7 space-y-4 hover:border-teal-500/40 transition-all duration-500 h-full hover:shadow-lg hover:shadow-teal-500/5">
                    {/* Step number */}
                    <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-teal-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-lg shadow-teal-600/30">
                      {step.step}
                    </div>

                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center shadow-xl shadow-teal-600/20 group-hover:scale-110 transition-transform duration-300">
                      <Icon className="h-6 w-6" />
                    </div>

                    <h3 className="font-bold text-lg text-white">
                      {step.title}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed group-hover:text-slate-300 transition-colors duration-300">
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
        <FloatingOrb className="top-40 -right-20 w-80 h-80 bg-emerald-500/5" />

        <div className="mx-auto max-w-7xl space-y-14 relative z-10">
          <motion.div
            variants={sectionHeaderVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto space-y-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider">
              <Star className="h-3 w-3" />
              <span>Testimonials</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Log Kya <GradientText>Kehte Hain?</GradientText>
            </h2>
            <p className="text-sm text-slate-400">
              Hazaaroon Pakistani professionals aur graduates PakHelper ka istemal kar rahe hain.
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
              >
                <TiltCard className="h-full">
                  <div className="h-full rounded-2xl border border-slate-800/80 bg-gradient-to-b from-navy-900/80 to-navy-900/40 p-7 shadow-lg hover:shadow-xl transition-all duration-500 flex flex-col justify-between hover:border-teal-500/30">
                    {/* Quote marks */}
                    <div className="text-4xl font-serif text-teal-500/30 leading-none mb-2">&ldquo;</div>

                    <p className="text-sm text-slate-300 leading-relaxed italic flex-grow">
                      {test.quote}
                    </p>

                    <div className="mt-6 pt-4 border-t border-slate-800/50">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center text-white text-xs font-bold">
                          {test.author.split(" ").map(w => w[0]).join("").slice(0, 2)}
                        </div>
                        <div>
                          <h5 className="font-bold text-sm text-white">{test.author}</h5>
                          <span className="text-[11px] text-teal-400 font-medium">{test.role}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
         CTA SECTION
      ══════════════════════════════════════════════════════════════════ */}
      <section className="py-28 px-4 sm:px-6 lg:px-8 border-t border-slate-800/50 relative overflow-hidden">
        <FloatingOrb className="top-1/2 left-1/3 w-96 h-96 bg-teal-500/5" />
        <FloatingOrb className="top-1/3 right-1/4 w-64 h-64 bg-emerald-500/5" />

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mx-auto max-w-5xl relative z-10"
        >
          <div className="relative rounded-3xl border border-slate-800/80 bg-gradient-to-br from-navy-900 via-navy-900/80 to-navy-900/60 p-8 sm:p-14 shadow-2xl text-center space-y-8 overflow-hidden">
            {/* Glow orbs inside card */}
            <div className="absolute -top-40 -right-40 w-80 h-80 bg-teal-500/8 rounded-full blur-[100px]" />
            <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-emerald-500/8 rounded-full blur-[100px]" />

            <div className="relative z-10 space-y-5 max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-semibold uppercase tracking-wider animate-glow-pulse">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Free Tier Available</span>
              </div>

              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
                Shuru Karein <GradientText>Muft Mein</GradientText>
                <br />
                Scale Karein Pro Ke Sath
              </h2>

              <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-lg mx-auto">
                Basic tier hamesha free rahega. Unlimited jobs, auto-applying, aur Claude access chahiye to Pro select karein.
              </p>
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/pricing"
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 px-8 py-4 text-sm font-bold text-white shadow-xl shadow-teal-600/30 hover:shadow-teal-500/50 transition-all duration-300 hover:scale-105 active:scale-95"
              >
                <span>Pricing Plans Dekhein</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 duration-200" />
              </Link>
              <Link
                href="/chat"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-white/5 px-8 py-4 text-sm font-semibold text-slate-200 hover:bg-white/10 hover:border-teal-500/50 transition-all duration-300 active:scale-95"
              >
                <Sparkles className="h-4 w-4 text-teal-400" />
                <span>Assistant Se Baat Karein</span>
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <Footer />
    </div>
  );
}
