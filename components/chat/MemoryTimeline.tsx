"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, MessageSquare, Sparkles, Trash2, ChevronDown, History, Search, X } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface MemoryTimelineProps {
  messages: Message[];
  onSelectMessage: (id: string) => void;
  onClear: () => void;
  activeMessageId?: string;
  isOpen: boolean;
  onToggle: () => void;
}

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString("en-PK", { month: "short", day: "numeric" });
}

function getMessagePreview(content: string, maxLength = 60): string {
  if (!content) return "(empty)";
  const cleaned = content.replace(/<[^>]*>/g, "").replace(/\n/g, " ").trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) + "..." : cleaned;
}

function getSessionGroups(messages: Message[]): { label: string; messages: Message[] }[] {
  if (messages.length === 0) return [];

  const groups: { label: string; messages: Message[] }[] = [];
  const now = new Date();
  const today = messages.filter((m) => {
    const diff = now.getTime() - m.timestamp.getTime();
    return diff < 86400000;
  });
  const thisWeek = messages.filter((m) => {
    const diff = now.getTime() - m.timestamp.getTime();
    return diff >= 86400000 && diff < 604800000;
  });
  const older = messages.filter((m) => {
    const diff = now.getTime() - m.timestamp.getTime();
    return diff >= 604800000;
  });

  if (today.length > 0) groups.push({ label: "Today", messages: today });
  if (thisWeek.length > 0) groups.push({ label: "This Week", messages: thisWeek });
  if (older.length > 0) groups.push({ label: "Earlier", messages: older });

  return groups;
}

export default function MemoryTimeline({
  messages,
  onSelectMessage,
  onClear,
  activeMessageId,
  isOpen,
  onToggle,
}: MemoryTimelineProps) {
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredMessages = searchQuery
    ? messages.filter((m) =>
        m.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : messages;

  const sessionGroups = getSessionGroups(filteredMessages);

  return (
    <>
      {/* Toggle button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onToggle}
        className={`relative w-8 h-8 flex items-center justify-center rounded-lg transition-all ${
          isOpen
            ? "bg-primary/15 text-primary border border-primary/20"
            : "text-text-tertiary hover:text-white hover:bg-white/[0.04]"
        }`}
        title="Memory timeline"
      >
        <History className="w-4 h-4" />
        {messages.length > 0 && !isOpen && (
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-primary" />
        )}
      </motion.button>

      {/* Side panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-30"
              onClick={onToggle}
            />

            {/* Panel */}
            <motion.div
              initial={{ x: 320, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 320, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed right-0 top-0 bottom-0 w-80 z-40 glass-card-strong border-l border-glass-border overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-3 border-b border-glass-border">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/10 flex items-center justify-center">
                    <History className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Memory</h3>
                    <p className="text-[10px] text-text-tertiary">
                      {messages.length} messages
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowClearConfirm(true)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-text-tertiary hover:text-danger hover:bg-danger/10 transition-all"
                    title="Clear conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={onToggle}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-text-tertiary hover:text-white hover:bg-white/[0.04] transition-all"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="p-3 border-b border-glass-border">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-quaternary" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search messages..."
                    className="w-full bg-surface border border-glass-border rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder:text-text-quaternary outline-none focus:border-primary/30 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-text-quaternary hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Timeline */}
              <div className="flex-1 overflow-y-auto p-3 space-y-4 scrollbar-none">
                {sessionGroups.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-3">
                      <MessageSquare className="w-5 h-5 text-primary/50" />
                    </div>
                    <p className="text-xs text-text-tertiary">No messages found</p>
                    {searchQuery && (
                      <p className="text-[10px] text-text-quaternary mt-1">Try a different search</p>
                    )}
                  </div>
                ) : (
                  sessionGroups.map((group) => (
                    <div key={group.label}>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="h-px flex-1 bg-glass-border" />
                        <span className="text-[10px] font-semibold text-text-quaternary uppercase tracking-wider">
                          {group.label}
                        </span>
                        <div className="h-px flex-1 bg-glass-border" />
                      </div>
                      <div className="space-y-1">
                        {group.messages.map((msg) => (
                          <motion.button
                            key={msg.id}
                            layout
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            onClick={() => {
                              onSelectMessage(msg.id);
                              // Scroll to message
                              const el = document.getElementById(`msg-${msg.id}`);
                              el?.scrollIntoView({ behavior: "smooth", block: "center" });
                            }}
                            className={`w-full text-left p-2.5 rounded-xl transition-all group ${
                              activeMessageId === msg.id
                                ? "bg-primary/10 border border-primary/20"
                                : "hover:bg-white/[0.03] border border-transparent"
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              {/* Role indicator */}
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                  msg.role === "user"
                                    ? "bg-slate-700/50 text-slate-300"
                                    : "bg-gradient-to-br from-primary/30 to-accent/20 text-primary"
                                }`}
                              >
                                {msg.role === "user" ? (
                                  <span className="text-[9px] font-bold">U</span>
                                ) : (
                                  <Sparkles className="w-3 h-3" />
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      msg.role === "user" ? "text-slate-300" : "text-primary"
                                    }`}
                                  >
                                    {msg.role === "user" ? "You" : "PakHelper"}
                                  </span>
                                  <span className="text-[9px] text-text-quaternary shrink-0">
                                    {formatTimeAgo(msg.timestamp)}
                                  </span>
                                </div>
                                <p className="text-[10px] text-text-tertiary mt-0.5 leading-relaxed line-clamp-2">
                                  {getMessagePreview(msg.content)}
                                </p>
                              </div>
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="p-3 border-t border-glass-border">
                <div className="flex items-center gap-2 text-[10px] text-text-quaternary">
                  <Clock className="w-3 h-3" />
                  <span>
                    {messages.length > 0
                      ? `Last message ${formatTimeAgo(messages[messages.length - 1].timestamp)}`
                      : "No messages yet"}
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Clear Confirmation */}
            <AnimatePresence>
              {showClearConfirm && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                >
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.9, opacity: 0 }}
                    className="glass-card-strong rounded-2xl p-6 mx-4 max-w-sm w-full shadow-2xl text-center space-y-4"
                  >
                    <div className="w-12 h-12 rounded-full bg-danger/15 border border-danger/30 flex items-center justify-center mx-auto">
                      <Trash2 className="w-5 h-5 text-danger" />
                    </div>
                    <div>
                      <h3 className="text-white font-bold text-base">Clear conversation?</h3>
                      <p className="text-text-tertiary text-xs mt-1">
                        All {messages.length} messages will be deleted forever.
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={() => setShowClearConfirm(false)}
                        className="flex-1 rounded-xl border border-glass-border text-text-secondary text-sm font-semibold py-2.5 hover:bg-white/[0.04] transition-all active:scale-[0.98]"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          onClear();
                          setShowClearConfirm(false);
                          onToggle();
                        }}
                        className="flex-1 rounded-xl bg-gradient-to-r from-danger to-rose-600 text-white text-sm font-semibold py-2.5 hover:from-rose-500 hover:to-rose-600 transition-all active:scale-[0.98]"
                      >
                        Clear All
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
