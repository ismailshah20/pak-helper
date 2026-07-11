"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, Sparkles, X, Zap, ChevronRight } from "lucide-react";

// ── Hook to detect mobile viewport ──────────────────────────────────────────
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  return isMobile;
}

export default function FloatingAIButton() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const isMobile = useIsMobile();

  // Show the floating prompt after 5 seconds, but only once per session
  useEffect(() => {
    if (dismissed) return;
    const timer = setTimeout(() => setShowPrompt(true), 5000);
    return () => clearTimeout(timer);
  }, [dismissed]);

  const handleDismiss = () => {
    setShowPrompt(false);
    setDismissed(true);
  };

  // Adjust bottom position for mobile bottom nav
  const bottomOffset = isMobile ? "bottom-[88px]" : "bottom-6";

  return (
    <div className={`fixed ${bottomOffset} right-4 sm:right-6 z-50 flex flex-col items-end gap-3`}>
      {/* Floating prompt card */}
      <AnimatePresence>
        {showPrompt && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="relative w-72 rounded-2xl border border-teal-500/20 bg-gradient-to-br from-navy-900/95 to-navy-950/95 backdrop-blur-2xl p-4 shadow-2xl shadow-teal-500/10"
          >
            {/* Close button */}
            <button
              onClick={handleDismiss}
              className="absolute top-2 right-2 w-5 h-5 flex items-center justify-center rounded-full text-slate-500 hover:text-white hover:bg-slate-700/50 transition-all"
            >
              <X className="w-3 h-3" />
            </button>

            <div className="flex items-start gap-3">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/25">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <motion.span
                  animate={{ scale: [1, 1.3, 1], opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-navy-900"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">PakHelper AI</p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                  Need help with jobs, forms, or CV? I&apos;m here to help! 🚀
                </p>
                <Link
                  href="/chat"
                  onClick={handleDismiss}
                  className="inline-flex items-center gap-1 mt-2 text-[11px] font-semibold text-teal-400 hover:text-teal-300 transition-colors group"
                >
                  Chat with me
                  <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main floating button */}
      <Link href="/chat">
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 flex items-center justify-center shadow-2xl shadow-teal-500/30 hover:shadow-teal-500/50 transition-shadow group"
        >
          {/* Glow rings */}
          <motion.span
            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 rounded-2xl bg-teal-500/30 blur-xl"
          />
          <motion.span
            animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.4, 0.2] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 1 }}
            className="absolute -inset-2 rounded-2xl bg-teal-400/20 blur-2xl"
          />

          <span className="relative z-10 flex items-center justify-center">
            <MessageCircle className="w-6 h-6 text-white" />
          </span>

          {/* Pulse dot */}
          <motion.span
            animate={{ scale: [1, 1.5, 1], opacity: [1, 0, 1] }}
            transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
            className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-navy-900"
          />
        </motion.button>
      </Link>
    </div>
  );
}
