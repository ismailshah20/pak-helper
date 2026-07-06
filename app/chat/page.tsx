"use client";

import ChatWindow from "@/components/ChatWindow";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function ChatPage() {
  return (
    <div className="flex flex-col h-dvh bg-navy overflow-hidden">
      {/* Slim top bar with back arrow — keeps Header out of chat view */}
      <div className="flex items-center h-12 px-2 bg-navy border-b border-slate-800/60 flex-shrink-0">
        <Link
          href="/"
          className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
      </div>
      <ChatWindow />
    </div>
  );
}
