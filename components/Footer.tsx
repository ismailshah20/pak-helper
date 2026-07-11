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
import { Button } from "@/components/ui/Button";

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
          className="fixed bottom-6 right-6 z-50 w-11 h-11 rounded-xl bg-teal-600 text-white shadow-lg shadow-teal-600/30 flex items-center justify-center hover:bg-teal-500 transition-all"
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
      <label className="block text-xs font-bold uppercase tracking-wider text-primary mb-2">
        Newsletter
      </label>
      <p className="text-[11px] text-[#94A3B8] leading-relaxed mb-3">
        Stay updated with new features and offers.
      </p>
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#475569]" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email"
            required
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-surface border border-[rgba(255,255,255,0.08)] text-xs text-white placeholder:text-[#475569] outline-none focus:border-primary/50 transition-colors"
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          size="md"
          icon={Send}
          noRipple
        >
          Subscribe
        </Button>
      </div>
      <AnimatePresence>
        {subscribed && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute -top-1 right-0 flex items-center gap-1.5 bg-success text-white text-[10px] font-semibold px-3 py-1.5 rounded-lg shadow-lg"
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

      <footer className="relative border-t border-[rgba(255,255,255,0.06)] bg-gradient-to-b from-surface to-background overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)`,
            backgroundSize: "40px 40px",
          }}
        />

        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/5 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-success/5 rounded-full blur-[100px] pointer-events-none" />

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          variants={containerVariants}
          className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
        >
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand */}
            <motion.div variants={itemVariants} className="space-y-4">
              <Link href="/" className="inline-flex items-center gap-2.5 group">
                <div className="relative">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary-hover flex items-center justify-center shadow-lg shadow-primary/25">
                    <Sparkles className="h-4 w-4 text-white transition-transform group-hover:scale-110 duration-300" />
                  </div>
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-primary animate-ping opacity-50" />
                </div>
                <span className="text-lg font-extrabold text-white tracking-tight">
                  PakHelper
                </span>
              </Link>

              <p className="text-xs text-[#94A3B8] leading-relaxed max-w-xs">
                Pakistan&apos;s first AI-powered assistant. Find jobs, fill forms, build CVs — all in one place.
              </p>

              <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                <span>Made with love in Pakistan 🇵🇰</span>
              </div>
            </motion.div>

            {/* Quick Links */}
            <motion.div variants={itemVariants} className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                Quick Links
              </h4>
              <ul className="space-y-2">
                {QUICK_LINKS.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white transition-colors"
                    >
                      <ChevronRight className="w-2.5 h-2.5 text-primary opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all duration-200" />
                      <span>{link.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Services */}
            <motion.div variants={itemVariants} className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                Services
              </h4>
              <ul className="space-y-2">
                {SERVICES.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white transition-colors"
                    >
                      <ChevronRight className="w-2.5 h-2.5 text-primary opacity-0 -ml-4 group-hover:opacity-100 group-hover:ml-0 transition-all duration-200" />
                      <span>{link.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Newsletter + Social */}
            <motion.div variants={itemVariants} className="space-y-5">
              <NewsletterForm />

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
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
                      className={`w-9 h-9 rounded-xl bg-surface border border-[rgba(255,255,255,0.08)] flex items-center justify-center text-[#94A3B8] ${color} hover:border-primary/50 transition-all duration-200`}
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
        <div className="relative z-10 border-t border-[rgba(255,255,255,0.06)]">
          <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[11px] text-[#64748B]">
              &copy; {new Date().getFullYear()} PakHelper AI. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              {RESOURCES.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="text-[11px] text-[#64748B] hover:text-primary transition-colors"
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
