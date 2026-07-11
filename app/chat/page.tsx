"use client";

import { motion } from "framer-motion";
import ChatWindow from "@/components/ChatWindow";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

function LoadingFallback() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-gradient-to-b from-background via-surface to-background">
      <div className="relative">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-2xl shadow-primary/20">
          <Sparkles className="w-6 h-6 text-white" />
        </div>
        <motion.span
          animate={{ scale: [1, 1.5, 1], opacity: [1, 0, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute -inset-2 rounded-2xl bg-primary/20 blur-xl"
        />
      </div>
      <div className="mt-4 flex gap-1.5">
        {[0, 1, 2].map(i => (
          <motion.div key={i}
            className="w-2 h-2 rounded-full bg-primary"
            animate={{ y: [0, -6, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.13 }}
          />
        ))}
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <div className="flex flex-col h-dvh bg-background overflow-hidden">
      {/* Slim top bar */}
      <div className="flex items-center h-12 px-2 bg-background/80 border-b border-glass-border backdrop-blur-xl flex-shrink-0 relative z-20">
        <Link href="/" className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors text-text-tertiary hover:text-white" aria-label="Back to home">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="ml-2 flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/10">
            <Sparkles className="w-3 h-3 text-white" />
          </div>
          <span className="text-sm font-bold text-white">PakHelper AI</span>
        </div>
      </div>
      <ChatWindow />
    </div>
  );
}
