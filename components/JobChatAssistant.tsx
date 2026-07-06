"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Mic, MicOff, Loader2, Brain, MessageSquare,
  Copy, CheckCheck, Bot, User,
} from "lucide-react";
import { extractFormData } from "@/lib/formFiller";
import { getProfile } from "@/lib/auth";

// ─── Types ───────────────────────────────────────────────────────────────────
interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

// ─── Props ───────────────────────────────────────────────────────────────────
interface JobDetails {
  location?: string;
  salary?: string;
  description?: string;
  type?: string;
  experience?: string;
  postedAt?: string;
  category?: string;
}

interface JobChatAssistantProps {
  jobTitle: string;
  jobCompany: string;
  jobDetails?: JobDetails;
  submitted?: boolean;
  referenceNumber?: string;
  onFieldDetected?: (key: string, value: string) => void;
}

// ─── Typing dots ──────────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <div className="flex items-end gap-2 px-1 py-1">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-teal-600 to-emerald-600 border-2 border-teal-400/30 flex items-center justify-center flex-shrink-0">
        <Bot className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="bg-slate-800 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="w-2 h-2 rounded-full bg-teal-400/60"
            animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }}
            transition={{
              duration: 0.6,
              repeat: Infinity,
              delay: i * 0.13,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Message Bubble ──────────────────────────────────────────────────────────
function MsgBubble({ message }: { message: ChatMessage }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const time = new Date(message.timestamp).toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className={`flex items-end gap-2 group ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs flex-shrink-0 ring-2 ${
          isUser
            ? "bg-navy-800 ring-slate-700"
            : "bg-gradient-to-br from-teal-600 to-emerald-600 ring-teal-400/30"
        }`}
      >
        {isUser ? <User className="w-3.5 h-3.5 text-white" /> : <Bot className="w-3.5 h-3.5 text-white" />}
      </div>

      <div className={`flex flex-col max-w-[85%] ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap shadow-sm ${
            isUser
              ? "bg-navy-800 text-slate-100 rounded-2xl rounded-br-sm border border-slate-700/50"
              : "bg-slate-800/80 text-slate-100 rounded-2xl rounded-bl-sm border border-slate-700/40"
          }`}
        >
          {message.content}
        </div>

        <div className="flex items-center gap-2 mt-1 px-1">
          <span className="text-[9px] text-slate-600">{time}</span>
          {!isUser && (
            <button
              onClick={handleCopy}
              className="opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {copied ? (
                <CheckCheck className="w-2.5 h-2.5 text-emerald-400" />
              ) : (
                <Copy className="w-2.5 h-2.5 text-slate-500 hover:text-slate-300" />
              )}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Voice Button ────────────────────────────────────────────────────────────
function VoiceButton({ onResult, disabled }: { onResult: (text: string) => void; disabled: boolean }) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [error, setError] = useState<string | null>(null);

  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setError("Voice support nahi hai");
      setTimeout(() => setError(null), 2000);
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "ur-PK";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((r: any) => r[0].transcript)
        .join("");
      if (event.results[0].isFinal) {
        onResult(transcript);
        setIsListening(false);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setError("Mic error");
      setTimeout(() => setError(null), 2000);
    };

    recognition.onend = () => setIsListening(false);
    recognition.start();
    recognitionRef.current = recognition;
    setIsListening(true);
  }, [onResult]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => recognitionRef.current?.abort();
  }, []);

  return (
    <div className="relative">
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={isListening ? stopListening : startListening}
        disabled={disabled}
        className={`w-7 h-7 flex items-center justify-center rounded-full transition-all ${
          isListening
            ? "bg-rose-500/20 text-rose-400 shadow-lg shadow-rose-500/20"
            : "text-slate-500 hover:text-teal-400 hover:bg-teal-500/10"
        } disabled:opacity-30`}
        title={isListening ? "Band karo" : "Voice input"}
      >
        {isListening ? (
          <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 0.8, repeat: Infinity }}>
            <MicOff className="w-3.5 h-3.5" />
          </motion.div>
        ) : (
          <Mic className="w-3.5 h-3.5" />
        )}
      </motion.button>

      <AnimatePresence>
        {isListening && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0.8 }}
            animate={{ scale: 1.8, opacity: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 1.2, repeat: Infinity }}
            className="absolute inset-0 rounded-full bg-rose-400/30 pointer-events-none"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-rose-600 text-white text-[10px] font-semibold px-2 py-1 rounded shadow-lg"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════
export default function JobChatAssistant({ jobTitle, jobCompany, jobDetails, submitted, referenceNumber, onFieldDetected }: JobChatAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `👋 Assalam o Alaikum! Main aapki **${jobTitle}** ki job application mein madad kar raha hoon.\n\nAap sawaal poochh sakte hain jaise:\n• Is job ke liye kya requirements hain?\n• Cover letter kaise likhein?\n• Apply karne mein kya lagta hai?\n• Company ke baare mein batao\n\nYa phir bas form bhar kar submit karein! 😊`,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [showChat, setShowChat] = useState(false);
  const prevSubmittedRef = useRef(false);

  // ── Show congratulations when form is submitted ────────────────────────
  useEffect(() => {
    if (submitted && !prevSubmittedRef.current) {
      const congratsMsg: ChatMessage = {
        id: `congrats-${Date.now()}`,
        role: "assistant",
        content: `🎉 **Mubarak ho!** Aapki **${jobTitle}** ki job application submit ho gayi hai!

Reference Number: **${referenceNumber || "N/A"}**

✅ Form submit ho chuka hai
📋 Aap apni applications /applications page par dekh sakte hain
💼 Original website par bhi apply karne ka mashwara diya gaya hai

Agar koi aur madad chahiye to poochh sakte hain! 😊`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, congratsMsg]);
      prevSubmittedRef.current = true;
    }
    if (!submitted) {
      prevSubmittedRef.current = false;
    }
  }, [submitted, jobTitle, referenceNumber]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 80) + "px";
  }, [input]);

  // ── Send message ─────────────────────────────────────────────────────
  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("offline");
      }

      // ── Build profile context ──
      const userProfile = getProfile();
      const profileContext = userProfile
        ? `\n\n===== USER PROFILE =====\nUser ka saved profile data (yeh details already known hain, dubara mat poochhein):\n${userProfile.name ? `• Naam: ${userProfile.name}` : ""}${userProfile.email ? `\n• Email: ${userProfile.email}` : ""}${userProfile.phone ? `\n• Phone: ${userProfile.phone}` : ""}${userProfile.city ? `\n• City: ${userProfile.city}` : ""}${userProfile.profession ? `\n• Profession: ${userProfile.profession}` : ""}\n\nProfile se matching fields automatically form mein fill hojayengi. User ko unke baare mein sawaal na karein.`
        : "";

      // ── Build proper system instruction with full job context ──
      const detailsBlocks: string[] = [];
      if (jobDetails) {
        if (jobDetails.description) detailsBlocks.push(`Description: ${jobDetails.description.slice(0, 500)}`);
        if (jobDetails.location) detailsBlocks.push(`Location: ${jobDetails.location}`);
        if (jobDetails.type) detailsBlocks.push(`Job Type: ${jobDetails.type}`);
        if (jobDetails.salary) detailsBlocks.push(`Salary: ${jobDetails.salary}`);
        if (jobDetails.experience) detailsBlocks.push(`Experience: ${jobDetails.experience}`);
        if (jobDetails.category) detailsBlocks.push(`Category: ${jobDetails.category}`);
        if (jobDetails.postedAt) detailsBlocks.push(`Posted: ${jobDetails.postedAt}`);
      }

      const jobDetailsStr = detailsBlocks.length > 0
        ? `\n\nJOB DETAILS:\n${detailsBlocks.join("\n")}`
        : "";

      const systemInstruction = `IMPORTANT CONTEXT: User is applying for the job "${jobTitle}" at "${jobCompany}".${profileContext}${jobDetailsStr}

Your role: Help them with their job application. Use the job details above to give specific, tailored advice. Answer questions about:
- How to apply and what documents needed
- What to include in cover letter or application
- Salary expectations and negotiation tips
- Interview preparation tips
- Company research guidance
- Whether their experience/skills match the requirements

If the user provides personal info (name, email, phone, skills, experience, etc.), confirm and encourage them to fill the form.

Keep answers in Roman Urdu with simple English words mixed in. Be friendly and helpful.`;

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: systemInstruction,
          messages: [
            ...messages
              .filter((m) => m.id !== "welcome")
              .map((m) => ({
                role: m.role,
                content: m.content,
              })),
            { role: userMsg.role, content: userMsg.content },
          ],
        }),
      });

      if (!res.ok) throw new Error("api_error");

      const data = await res.json();
      const assistantText: string =
        data.response || data.content || "Sorry, thoda masla aa gaya. Dobara try karo.";

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: assistantText,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // ── Extract form fields from conversation and auto-fill ──
      if (onFieldDetected) {
        const allMsgs = [...messages, userMsg, assistantMsg].map((m) => ({
          role: m.role,
          content: m.content,
        }));
        const extracted = extractFormData(allMsgs);
        if (extracted.fields) {
          for (const field of extracted.fields) {
            if (field.value.trim()) {
              onFieldDetected(field.key, field.value);
            }
          }
        }
      }
    } catch (err) {
      const isOffline = err instanceof Error && err.message === "offline";
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: isOffline
            ? "Internet check karo. 📵"
            : "Sorry, thoda masla aa gaya. Dobara try karo. 🔄",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleVoiceResult = useCallback((text: string) => {
    if (text.trim()) {
      setInput((prev) => prev + text);
    }
  }, []);

  return (
    <div className="flex flex-col h-full bg-navy-950 border-l border-slate-800/60">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-800/70 bg-navy-900/50">
        <button
          onClick={() => setShowChat(!showChat)}
          className="flex items-center gap-2 min-w-0"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-teal-600 to-emerald-600 border-2 border-teal-400/30 flex items-center justify-center flex-shrink-0">
            <MessageSquare className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-white truncate">AI Assistant</h3>
            <p className="text-[9px] text-slate-500 truncate">
              {isLoading ? "Soch raha hai..." : "Job application help"}
            </p>
          </div>
        </button>
        <span className="text-[9px] font-semibold text-teal-500/60 px-2 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/20">
          {isLoading ? "..." : "Beta"}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3 scroll-smooth">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <MsgBubble key={msg.id} message={msg} />
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {isLoading && <TypingDots />}
        </AnimatePresence>

        <div ref={messagesEndRef} />
      </div>

      {/* Empty state when no messages (collapsed view toggle hint) */}
      {messages.length === 1 && !isLoading && (
        <div className="px-3 py-2">
          <p className="text-[10px] text-slate-600 text-center leading-relaxed">
            💡 Job ke baare mein sawaal poochhne ke liye neeche likhein
          </p>
        </div>
      )}

      {/* Quick replies */}
      {messages.length === 1 && !isLoading && (
        <div className="px-3 pb-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              "Cover letter kaise likhein?",
              "Requirements kya hain?",
              "Apply karne mein kya lagta hai?",
            ].map((chip) => (
              <motion.button
                key={chip}
                whileTap={{ scale: 0.92 }}
                onClick={() => sendMessage(chip)}
                className="text-[10px] font-medium px-2.5 py-1 rounded-full border border-teal-500/25 text-teal-400 bg-teal-500/8 hover:bg-teal-500/15 transition-all"
              >
                {chip}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* Input Bar */}
      <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/60 bg-navy-900/30">
        <div className="flex items-end gap-1.5 bg-navy-800/80 border border-slate-700/70 rounded-xl px-2.5 py-1.5 focus-within:border-teal-500/40 transition-all duration-300">
          <VoiceButton onResult={handleVoiceResult} disabled={isLoading} />

          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Sawaal poochhein..."
            rows={1}
            className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 resize-none outline-none leading-5 py-0.5 max-h-[80px]"
            style={{ scrollbarWidth: "none" }}
          />

          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || isLoading}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-gradient-to-r from-teal-600 to-teal-500 hover:from-teal-500 hover:to-teal-400 disabled:from-slate-700 disabled:to-slate-700 disabled:opacity-50 transition-all shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-3 h-3 text-white animate-spin" />
            ) : (
              <Send className="w-3 h-3 text-white" />
            )}
          </motion.button>
        </div>
      </div>
    </div>
  );
}
