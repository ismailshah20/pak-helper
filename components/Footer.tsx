"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  ArrowUp,
  Mail,
  Send,
  Heart,
  Instagram,
  Twitter,
  Linkedin,
  Github,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";

const QUICK_LINKS = [
  { name: "Home", href: "/" },
  { name: "Jobs", href: "/jobs" },
  { name: "CV Builder", href: "/cv" },
  { name: "Pricing", href: "/pricing" },
  { name: "Contact", href: "/contact" },
];

const SERVICES = [
  { name: "AI Chat", href: "/chat" },
  { name: "Form Filler", href: "/chat" },
  { name: "Job Alerts", href: "/jobs" },
  { name: "CV Generator", href: "/cv" },
  { name: "Profile", href: "/profile" },
];

const RESOURCES = [
  { name: "Privacy Policy", href: "#" },
  { name: "Terms of Service", href: "#" },
  { name: "FAQ", href: "/pricing" },
  { name: "Support", href: "/contact" },
];

const SOCIALS = [
  { name: "Instagram", href: "https://instagram.com", icon: Instagram, color: "hover:text-pink-400" },
  { name: "Twitter / X", href: "https://x.com", icon: Twitter, color: "hover:text-blue-400" },
  { name: "LinkedIn", href: "https://linkedin.com", icon: Linkedin, color: "hover:text-blue-500" },
  { name: "GitHub", href: "https://github.com", icon: Github, color: "hover:text-white" },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-50 w-11 h-11 rounded-full bg-teal-600 text-white shadow-xl shadow-teal-500/30 flex items-center justify-center hover:bg-teal-500 transition-all"
        >
          <ArrowUp className="w-5 h-5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setSubscribed(true);
    setEmail("");
    setTimeout(() => setSubscribed(false), 4000);
  };

  return (
    <form onSubmit={handleSubmit} className="relative">
      <label className="block text-xs font-bold uppercase tracking-wider text-teal-400 mb-2">
        Newsletter
      </label>
      <p className="text-[11px] text-slate-400 leading-relaxed mb-3">
        Naye features aur offers ki updates paane ke liye subscribe karo.
      </p>
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Aapka email"
            required
            className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-navy-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus:border-teal-500 transition-colors"
          />
        </div>
        <motion.button
          type="submit"
          whileTap={{ scale: 0.9 }}
          className="px-3 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
        </motion.button>
      </div>
      <AnimatePresence>
        {subscribed && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute -top-1 right-0 flex items-center gap-1.5 bg-emerald-600 text-white text-[10px] font-semibold px-3 py-1.5 rounded-lg shadow-lg"
          >
            <CheckCircle2 className="w-3 h-3" />
            Subscribed! 🎉
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

export default function Footer() {
  return (
    <>
      <BackToTop />

      <footer className="relative border-t border-slate-800/60 bg-gradient-to-b from-navy-900 to-navy-950 overflow-hidden">
        {/* Subtle background pattern */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)`,
            backgroundSize: "40px 40px",
          }}
        />

        {/* Glow orb */}
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-teal-500/5 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-teal-500/5 rounded-full blur-[100px] pointer-events-none" />

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          variants={containerVariants}
          className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
        >
          {/* ── 4-column grid ─────────────────────────────────────────── */}
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand */}
            <motion.div variants={itemVariants} className="space-y-4">
              <Link href="/" className="inline-flex items-center gap-2 group">
                <div className="relative">
                  <Sparkles className="h-6 w-6 text-teal-400 transition-transform group-hover:scale-110 duration-300" />
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-teal-400 animate-ping opacity-50" />
                </div>
                <span className="text-lg font-extrabold text-white tracking-tight">
                  PakHelper
                </span>
              </Link>

              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                Pakistan ka pehla AI-powered assistant. Jobs dhundo, forms bharo, CV banao — sab ek jagah.
              </p>

              {/* Trust badge */}
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                <span>Made with love in Pakistan 🇵🇰</span>
              </div>
            </motion.div>

            {/* Quick Links */}
            <motion.div variants={itemVariants} className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-teal-400">
                Quick Links
              </h4>
              <ul className="space-y-2">
                {QUICK_LINKS.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      <ChevronRight className="w-2.5 h-2.5 text-teal-500 opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all duration-200" />
                      <span>{link.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Services */}
            <motion.div variants={itemVariants} className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-teal-400">
                Services
              </h4>
              <ul className="space-y-2">
                {SERVICES.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      <ChevronRight className="w-2.5 h-2.5 text-teal-500 opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all duration-200" />
                      <span>{link.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Newsletter + Social */}
            <motion.div variants={itemVariants} className="space-y-5">
              <NewsletterForm />

              {/* Social icons */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-teal-400">
                  Follow Us
                </p>
                <div className="flex gap-2.5">
                  {SOCIALS.map(({ name, href, icon: Icon, color }) => (
                    <motion.a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={name}
                      whileHover={{ scale: 1.15, y: -2 }}
                      whileTap={{ scale: 0.9 }}
                      className={`w-9 h-9 rounded-full bg-navy-950 border border-slate-700 flex items-center justify-center text-slate-400 ${color} hover:border-teal-500/50 transition-all duration-200`}
                    >
                      <Icon className="w-4 h-4" />
                    </motion.a>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* ── Bottom bar ─────────────────────────────────────────────── */}
        <div className="relative z-10 border-t border-slate-800/50">
          <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              &copy; {new Date().getFullYear()} PakHelper AI. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              {RESOURCES.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="text-[11px] text-slate-500 hover:text-teal-400 transition-colors"
                >
                  {link.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
