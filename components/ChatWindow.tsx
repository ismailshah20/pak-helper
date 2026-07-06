"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Mic, ChevronDown, Wifi, Zap, Loader2,
  Copy, CheckCheck, Share2,
  FileText, Briefcase, UserCheck, GraduationCap,
  MicOff, Trash2, Brain,
} from "lucide-react";
import FormPreview from "@/components/FormPreview";
import { extractFormData, mergeProfileIntoFormData, FormData as PakFormData } from "@/lib/formFiller";
import { getProfile } from "@/lib/auth";
import { localGet, localSet } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────
interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

type Reaction = "👍" | "❤️" | null;
type DetectedTopic = "cnic" | "job" | "cv" | "admission" | null;

// ─── Constants ───────────────────────────────────────────────────────────────
const CHAT_SESSION_KEY = "pakhelper_chat_session";

const WELCOME_CONTENT = `Assalam o Alaikum! 👋 Main **PakHelper AI** hoon.

Aap ki kaise madad kar sakta hoon? Misal ke taur par:

🪪 CNIC renew karni hai?
💼 Job dhundna hai?
📊 FBR tax file karna hai?
📄 CV banana hai?
🎓 University apply karna hai?

Koi bhi sawaal poochhein — main khud check karke bataunga!`;

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "assistant",
  content: WELCOME_CONTENT,
  timestamp: new Date(),
};

const DEFAULT_QUICK_REPLIES = [
  "FAST university mein admission hai?",
  "Karachi mein software engineer job",
  "CV banana hai",
  "FBR tax return kaise karein",
  "HEC scholarship available hai?",
  "Passport apply karna hai",
];

const TOPIC_REPLIES: Record<string, string[]> = {
  cnic: ["Naya CNIC banwana hai", "CNIC renewal kaise karein", "Lost CNIC kaise banwaye", "NADRA appointment book karo"],
  job: ["Remote jobs dhundo", "Lahore mein marketing job", "Internship chahiye", "Jobs search karo"],
  cv: ["CV banana hai", "Resume mein kya dalun", "CV template dekho", "CV improve karo"],
  admission: ["NUST admission 2025", "FAST admission requirements", "HEC scholarship apply", "University form fill karo"],
};

const AGENT_STATUS_MESSAGES = [
  "Soch raha hoon...",
  "Information dhundh raha hoon...",
  "Check kar raha hoon...",
  "Thoda wait karo...",
  "Almost ready...",
];

const TOPIC_KEYWORDS: Record<string, string[]> = {
  cnic: ["cnic", "nadra", "b-form", "identity card", "شناختی کارڈ"],
  job: ["job", "naukri", "rozgar", "vacancy", "career", "apply", "hiring", "rozee"],
  cv: ["cv", "resume", "bio data", "curriculum vitae"],
  admission: ["admission", "university", "college", "nust", "fast", "comsats", "hec", "scholarship"],
};

// ─── Brain Pulse Typing Indicator ─────────────────────────────────────────────
function TypingIndicator({ isAgentMode = false }: { isAgentMode?: boolean }) {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    if (!isAgentMode) return;
    const t = setInterval(() => {
      setMsgIdx((i) => (i + 1) % AGENT_STATUS_MESSAGES.length);
    }, 2200);
    return () => clearInterval(t);
  }, [isAgentMode]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className="flex items-end gap-2 px-1 py-1"
    >
      <div className="relative">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-600 to-emerald-600 border-2 border-teal-400/40 flex items-center justify-center text-sm flex-shrink-0 shadow-lg shadow-teal-500/20">
          <Brain className="w-4 h-4 text-white" />
        </div>
        <motion.span
          animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-teal-400"
        />
      </div>

      <div className="bg-gradient-to-r from-teal-600 to-teal-500 rounded-2xl rounded-bl-sm px-4 py-3 shadow-lg shadow-teal-600/20 flex items-center gap-2.5">
        <AnimatePresence mode="wait">
          <motion.span
            key={msgIdx}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25 }}
            className="text-xs font-semibold text-white/90"
          >
            {isAgentMode
              ? `🧠 ${AGENT_STATUS_MESSAGES[msgIdx]}`
              : "🧠 PakHelper soch raha hai..."}
          </motion.span>
        </AnimatePresence>
        <div className="flex gap-1 items-center">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-white/80"
              animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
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
    </motion.div>
  );
}

// ─── Message Bubble with Reactions ────────────────────────────────────────────
function MessageBubble({
  message,
  reaction,
  onReaction,
  onCopy,
  topic,
}: {
  message: Message;
  reaction: Reaction;
  onReaction: (r: Reaction) => void;
  onCopy: () => void;
  topic: DetectedTopic;
}) {
  const [showActions, setShowActions] = useState(false);
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const time = new Date(message.timestamp).toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Auto-detect topic-specific action buttons for assistant messages
  const showTopicAction = !isUser && topic;

  const topicActionMap: Record<string, { label: string; icon: typeof FileText; href: string }> = {
    cnic: { label: "NADRA Form Fill Karo", icon: UserCheck, href: "/chat" },
    job: { label: "Jobs Dhundo", icon: Briefcase, href: "/jobs" },
    cv: { label: "CV Banao", icon: FileText, href: "/cv" },
    admission: { label: "University Dekho", icon: GraduationCap, href: "/chat" },
  };

  const actionInfo = topic ? topicActionMap[topic] : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: "spring",
        stiffness: 250,
        damping: 20,
        mass: 0.8,
      }}
      className={`flex items-end gap-2 group ${isUser ? "flex-row-reverse" : "flex-row"}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Avatar */}
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0 ring-2 transition-all ${
          isUser
            ? "bg-navy-800 ring-slate-700"
            : "bg-gradient-to-br from-teal-600 to-emerald-600 ring-teal-400/40 shadow-lg shadow-teal-500/10"
        }`}
      >
        {isUser ? "👤" : "🤖"}
      </div>

      <div className={`flex flex-col max-w-[80%] ${isUser ? "items-end" : "items-start"}`}>
        {/* Bubble */}
        <div className="relative">
          <div
            className={`px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
              isUser
                ? "bg-gradient-to-br from-navy-800 to-navy-900 text-slate-100 rounded-2xl rounded-br-sm border border-slate-700/50"
                : "bg-gradient-to-br from-teal-600 to-teal-500 text-white rounded-2xl rounded-bl-sm shadow-lg shadow-teal-600/15"
            }`}
          >
            {message.content}
          </div>

          {/* Reaction buttons - show on hover */}
          <AnimatePresence>
            {showActions && !isUser && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 4 }}
                transition={{ duration: 0.15 }}
                className={`absolute -bottom-4 flex gap-0.5 bg-navy-900 border border-slate-700/80 rounded-full p-0.5 shadow-xl z-10 ${
                  isUser ? "left-2" : "right-2"
                }`}
              >
                <button
                  onClick={() => onReaction(reaction === "👍" ? null : "👍")}
                  className={`w-6 h-6 flex items-center justify-center rounded-full text-xs transition-all ${
                    reaction === "👍" ? "bg-teal-500/20 text-teal-400 scale-110" : "text-slate-400 hover:text-white hover:bg-slate-700"
                  }`}
                  title="Like"
                >
                  👍
                </button>
                <button
                  onClick={() => onReaction(reaction === "❤️" ? null : "❤️")}
                  className={`w-6 h-6 flex items-center justify-center rounded-full text-xs transition-all ${
                    reaction === "❤️" ? "bg-rose-500/20 text-rose-400 scale-110" : "text-slate-400 hover:text-white hover:bg-slate-700"
                  }`}
                  title="Love"
                >
                  ❤️
                </button>
                <button
                  onClick={handleCopy}
                  className="w-6 h-6 flex items-center justify-center rounded-full text-xs text-slate-400 hover:text-white hover:bg-slate-700 transition-all"
                  title="Copy"
                >
                  {copied ? (
                    <CheckCheck className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Time + Reaction display */}
        <div className={`flex items-center gap-2 mt-1.5 px-1 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
          <span className="text-[10px] text-slate-600">{time}</span>
          {reaction && (
            <span className="text-[11px]">{reaction}</span>
          )}
        </div>

        {/* Topic action button */}
        {showTopicAction && actionInfo && (
          <motion.a
            href={actionInfo.href}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.2 }}
            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-400 text-[11px] font-semibold hover:bg-teal-500/20 hover:border-teal-500/50 transition-all"
          >
            <actionInfo.icon className="w-3 h-3" />
            <span>{actionInfo.label}</span>
          </motion.a>
        )}
      </div>
    </motion.div>
  );
}

// ─── Voice Recorder Component ────────────────────────────────────────────────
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
        className={`w-8 h-8 flex items-center justify-center rounded-full transition-all ${
          isListening
            ? "bg-rose-500/20 text-rose-400 shadow-lg shadow-rose-500/20"
            : "text-slate-500 hover:text-teal hover:bg-teal/10"
        } disabled:opacity-30`}
        title={isListening ? "Band karo" : "Voice input"}
      >
        {isListening ? (
          <motion.div
            animate={{ scale: [1, 1.15, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
          >
            <MicOff className="w-4 h-4" />
          </motion.div>
        ) : (
          <Mic className="w-4 h-4" />
        )}
      </motion.button>

      {/* Recording animation ring */}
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

      {/* Error toast */}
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

// ─── Main ChatWindow ─────────────────────────────────────────────────────────
export default function ChatWindow() {
  // ── State ────────────────────────────────────────────────────────────────
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isAgentMode, setIsAgentMode] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [isFormPreviewOpen, setIsFormPreviewOpen] = useState(false);
  const [formData, setFormData] = useState<PakFormData | null>(null);
  const [reactions, setReactions] = useState<Record<string, Reaction>>({});
  const [detectedTopic, setDetectedTopic] = useState<DetectedTopic>(null);
  const [showShareToast, setShowShareToast] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // ── Hydrate chat history from localStorage ────────────────────────────────
  useEffect(() => {
    const saved = localGet<{ messages: Record<string, unknown>[] } | null>(CHAT_SESSION_KEY, null);
    if (saved && saved.messages && saved.messages.length > 0) {
      const restored: Message[] = saved.messages.map((m) => ({
        id: m.id as string,
        role: m.role as "user" | "assistant",
        content: m.content as string,
        timestamp: new Date((m as any).timestamp || Date.now()),
      }));
      setMessages(restored);
    }
    setHydrated(true);
  }, []);

  // ── Save messages to localStorage on change ──────────────────────────────
  useEffect(() => {
    if (!hydrated) return;
    const toSave = messages.map(({ id, role, content, timestamp }) => ({
      id, role, content, timestamp,
    }));
    localSet(CHAT_SESSION_KEY, { messages: toSave });
  }, [messages, hydrated]);

  // ── Auto-scroll ──────────────────────────────────────────────────────────
  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({
      behavior: smooth ? "smooth" : "instant",
    });
  }, []);

  useEffect(() => { scrollToBottom(false); }, [scrollToBottom]);
  useEffect(() => { scrollToBottom(); }, [messages, isLoading, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollAreaRef.current;
    if (!el) return;
    setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 130);
  };

  // ── Auto-detect topic ────────────────────────────────────────────────────
  const detectTopic = useCallback((text: string): DetectedTopic => {
    const lower = text.toLowerCase();
    for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
      if (keywords.some((k) => lower.includes(k))) return topic as DetectedTopic;
    }
    return null;
  }, []);

  // ── Generate smart quick replies based on last assistant message ─────────
  const getSmartReplies = useCallback((): string[] => {
    if (messages.length <= 1) return DEFAULT_QUICK_REPLIES;

    const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    if (!lastAssistant) return DEFAULT_QUICK_REPLIES;

    const content = lastAssistant.content.toLowerCase();

    // Check for specific topics in the last message
    const topic = detectTopic(content);
    if (topic && TOPIC_REPLIES[topic]) {
      return TOPIC_REPLIES[topic];
    }

    // Check for CV ready
    if (/cv ready hai|cv banao|resume/i.test(content)) {
      return ["CV download karo", "CV edit karo", "Naya CV banao", "Dusra template dekho"];
    }

    // Check for form ready
    if (/form ready hai|submit karo/i.test(content)) {
      return ["Submit karo", "Edit karo", "Naya form bharo", "Form save karo"];
    }

    // Generic contextual replies
    if (/deadline|date|time/i.test(content)) {
      return ["Reminder set karo", "Calendar mein add karo", "Aur batao", "Deadline kab hai?"];
    }

    if (/fee|payment|rs\.|rupees|price|cost/i.test(content)) {
      return ["Payment kaise karein?", "Kya fees hai?", "Koi discount hai?", "Free option hai?"];
    }

    if (/document|required|chahiye|zaroori/i.test(content)) {
      return ["Kaunse documents?", "Kahan submit karun?", "Scan chahiye?", "Original chahiye?"];
    }

    return DEFAULT_QUICK_REPLIES;
  }, [messages, detectTopic]);

  // ── Clear chat ───────────────────────────────────────────────────────────
  const clearChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setReactions({});
    setDetectedTopic(null);
    localSet(CHAT_SESSION_KEY, { messages: [WELCOME_MESSAGE] });
    setShowClearConfirm(false);
  };

  // ── Share conversation ───────────────────────────────────────────────────
  const shareConversation = () => {
    const text = messages
      .filter((m) => m.id !== "welcome")
      .map((m) => `${m.role === "user" ? "👤 User" : "🤖 PakHelper"}:\n${m.content}`)
      .join("\n\n---\n\n");
    const header = "🤖 PakHelper AI — Chat Summary\n\n";
    navigator.clipboard.writeText(header + text);
    setShowShareToast(true);
    setTimeout(() => setShowShareToast(false), 2500);
  };

  // ── Send message ─────────────────────────────────────────────────────────
  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    // Auto-detect topic
    const topic = detectTopic(trimmed);
    setDetectedTopic(topic);

    const agentKeywords = [
      "university", "admission", "job", "naukri", "cnic", "nadra",
      "passport", "fbr", "tax", "scholarship", "hec", "ehsaas",
      "apply", "check", "dhundo", "available", "open hai", "rozee",
      "internship", "fast", "nust", "comsats", "iqra", "linkedin",
    ];
    const willUseAgent = agentKeywords.some((k) => trimmed.toLowerCase().includes(k));
    setIsAgentMode(willUseAgent);      try {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          throw new Error("offline");
        }

        // ── Load profile (used for both AI context and form pre-fill) ──
        const userProfile = getProfile();
        const profileContext = userProfile
          ? `\n\n===== USER PROFILE =====\nUser ka saved profile data (yeh details already known hain, dubara mat poochhein):\n${userProfile.name ? `• Naam: ${userProfile.name}` : ""}${userProfile.email ? `\n• Email: ${userProfile.email}` : ""}${userProfile.phone ? `\n• Phone: ${userProfile.phone}` : ""}${userProfile.city ? `\n• City: ${userProfile.city}` : ""}${userProfile.profession ? `\n• Profession: ${userProfile.profession}` : ""}\n\nIMPORTANT: Profile se already known fields dubara mat poochhein. Jab form ready ho to yeh details auto-fill hojayengi. Form fields mein se matching fields already fill hain.`
          : "";

        const systemMsg = profileContext || undefined;

        // ── 45-second timeout to prevent infinite loading spinner ──
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 45000);

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system: systemMsg,
            messages: [...messages, userMsg].map((m) => ({
              role: m.role,
              content: m.content,
            })),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

      if (!res.ok) throw new Error("api_error");

      const data = await res.json();
      if (data.mode) setIsAgentMode(data.mode === "agent");

      const assistantText: string =
        data.response || data.content || "Sorry, thoda masla aa gaya. Dobara try karo.";

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: assistantText,
          timestamp: new Date(),
        },
      ]);

      // Auto-detect topic in response
      const respTopic = detectTopic(assistantText);
      if (respTopic) setDetectedTopic(respTopic);

      // Auto-detect form ready → open FormPreview with profile data merged
      const formReadyPatterns = [
        /form ready hai/i,
        /form tayar hai/i,
        /form bharne (ke|k) liye tayar/i,
        /fields ready hain/i,
        /form ready/i,
      ];
      const isFormReady = formReadyPatterns.some((p) => p.test(assistantText))
        // Also detect if conversation context implies form filling (gov services)
        // Check that Form + ✅ are within 100 chars to avoid false positives
        || (() => {
          const formIdx = assistantText.indexOf("Form");
          const checkIdx = assistantText.indexOf("✅");
          return formIdx !== -1 && checkIdx !== -1 && Math.abs(formIdx - checkIdx) <= 100;
        })();

      if (isFormReady) {
        const conversationForExtraction = [
          ...messages,
          userMsg,
          {
            id: "temp",
            role: "assistant" as const,
            content: assistantText,
            timestamp: new Date(),
          },
        ].map((m) => ({ role: m.role, content: m.content }));

        // Extract form data from conversation
        const extracted = extractFormData(conversationForExtraction);

        // Merge profile data into form fields (profile already loaded above)
        const mergedData = mergeProfileIntoFormData(extracted, userProfile ? {
          name: userProfile.name,
          email: userProfile.email,
          phone: userProfile.phone,
          city: userProfile.city,
          profession: userProfile.profession,
        } : null);

        setFormData(mergedData);

        // If profile data was merged in, show a quick toast-like indicator
        if (userProfile && mergedData.fields.some((f) => f.fromProfile)) {
          const count = mergedData.fields.filter((f) => f.fromProfile).length;
          console.log(`[PakHelper] ${count} fields pre-filled from profile`);
        }

        setIsFormPreviewOpen(true);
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
      setIsAgentMode(false);
    }
  };

  // ── Voice result handler ─────────────────────────────────────────────────
  const handleVoiceResult = useCallback((text: string) => {
    if (text.trim()) {
      setInput((prev) => prev + text);
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  useEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }, [input]);

  // ── Smart replies (recalculate when messages change) ─────────────────────
  const smartReplies = getSmartReplies();

  if (!hydrated) {
    return (
      <div className="flex flex-col h-[calc(100dvh-48px)] bg-navy items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-48px)] bg-navy relative overflow-hidden">
      {/* ── Chat Header ────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800/70 bg-gradient-to-r from-navy-900 via-navy-800 to-navy-900 shadow-lg relative z-10">
        <div className="relative flex-shrink-0">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-600 to-emerald-600 border-2 border-teal-400/40 flex items-center justify-center text-lg shadow-lg shadow-teal-500/20">
            🤖
          </div>
          <motion.span
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-navy shadow"
          />
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="text-white font-bold text-sm leading-tight">PakHelper AI</h1>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Wifi className="w-2.5 h-2.5 text-emerald-400" />
            <span className="text-emerald-400 text-[10px] font-medium tracking-wide">
              {isLoading && isAgentMode
                ? "Agent active..."
                : "Online · Hamesha available"}
            </span>
          </div>
        </div>

        {/* Header actions */}
        <div className="flex items-center gap-1">
          {/* Share button */}
          <button
            onClick={shareConversation}
            className="w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-teal-400 hover:bg-teal-500/10 transition-all"
            title="Share conversation"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* Clear chat */}
          <button
            onClick={() => setShowClearConfirm(true)}
            className="w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
            title="Clear chat"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <a href="/pricing">
            <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full bg-gradient-to-r from-teal-600 to-teal-500 text-white hover:from-teal-500 hover:to-teal-400 transition-all shadow-lg shadow-teal-500/25 active:scale-95">
              <Zap className="w-3 h-3" />
              Upgrade
            </button>
          </a>
        </div>
      </div>

      {/* ── Messages Area ──────────────────────────────────────────────── */}
      <div
        ref={scrollAreaRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 py-4 space-y-4 scroll-smooth"
        style={{
          backgroundImage: `
            radial-gradient(ellipse at 15% 60%, rgba(13,148,136,0.06) 0%, transparent 55%),
            radial-gradient(ellipse at 85% 15%, rgba(13,148,136,0.04) 0%, transparent 45%)
          `,
        }}
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              reaction={reactions[msg.id] ?? null}
              onReaction={(r) =>
                setReactions((prev) => ({
                  ...prev,
                  [msg.id]: r,
                }))
              }
              onCopy={() => {}}
              topic={msg.role === "assistant" && msg.id !== "welcome" ? detectedTopic : null}
            />
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {isLoading && <TypingIndicator isAgentMode={isAgentMode} />}
        </AnimatePresence>

        <div ref={messagesEndRef} />
      </div>

      {/* ── Scroll-to-bottom button ── */}
      <AnimatePresence>
        {showScrollBtn && (
          <motion.button
            initial={{ opacity: 0, scale: 0.75 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.75 }}
            transition={{ duration: 0.15 }}
            onClick={() => scrollToBottom()}
            className="absolute bottom-[180px] right-4 w-9 h-9 rounded-full bg-slate-800/90 border border-slate-700 flex items-center justify-center shadow-xl hover:bg-slate-700 transition-colors z-10 backdrop-blur-sm"
          >
            <ChevronDown className="w-4 h-4 text-white" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── Quick Reply Chips ── */}
      <div className="px-3 pt-2 pb-1 overflow-x-auto scrollbar-none border-t border-slate-800/60 bg-navy/95 backdrop-blur-sm">
        <div className="flex gap-2 w-max">
          {smartReplies.map((chip) => (
            <motion.button
              key={chip}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => sendMessage(chip)}
              disabled={isLoading}
              className="whitespace-nowrap text-[11px] font-semibold px-3 py-1.5 rounded-full border border-teal-500/30 text-teal-400 bg-teal-500/8 hover:bg-teal-500/15 hover:border-teal-500/50 transition-all disabled:opacity-40 shadow-sm"
            >
              {chip}
            </motion.button>
          ))}
        </div>
      </div>

      {/* ── Input Bar ── */}
      <div className="px-3 pb-safe pb-4 pt-2 bg-navy/95 backdrop-blur-sm">
        <div className="flex items-end gap-2 bg-navy-800/90 border border-slate-700/70 rounded-2xl px-3 py-2 shadow-2xl focus-within:border-teal-500/50 transition-all duration-300">
          {/* Voice button */}
          <VoiceButton onResult={handleVoiceResult} disabled={isLoading} />

          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Apna masla likho... (e.g. FAST mein admission hai?)"
            rows={1}
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 resize-none outline-none leading-5 py-1 max-h-[120px]"
            style={{ scrollbarWidth: "none" }}
          />

          <div className="flex items-center gap-1 pb-0.5 flex-shrink-0">
            <motion.button
              whileTap={{ scale: 0.85 }}
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || isLoading}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-gradient-to-r from-teal-600 to-teal-500 hover:from-teal-500 hover:to-teal-400 disabled:from-slate-700 disabled:to-slate-700 disabled:opacity-50 transition-all shadow-md shadow-teal-500/20"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 text-white" />
              )}
            </motion.button>
          </div>
        </div>

        {/* Powered by watermark */}
        <p className="text-center text-[9px] text-slate-700 mt-2 tracking-wider font-medium">
          Powered by <span className="text-teal-500/60">Claude AI</span> · Khud websites check karke jawab deta hai
        </p>
      </div>

      {/* ── Share toast ── */}
      <AnimatePresence>
        {showShareToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 bg-teal-600 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-xl flex items-center gap-2 z-50"
          >
            <CheckCheck className="w-4 h-4" />
            Conversation copied to clipboard! 📋
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Clear confirmation modal ── */}
      <AnimatePresence>
        {showClearConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-navy-900 border border-slate-800 rounded-2xl p-6 mx-4 max-w-sm w-full shadow-2xl text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
                <Trash2 className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="text-white font-bold text-base">Chat clear karein?</h3>
                <p className="text-slate-400 text-xs mt-1">Saari conversation delete ho jayegi. Yeh wapas nahi aayegi.</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 rounded-lg border border-slate-700 text-slate-200 text-sm font-semibold py-2.5 hover:bg-slate-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={clearChat}
                  className="flex-1 rounded-lg bg-rose-600 text-white text-sm font-semibold py-2.5 hover:bg-rose-500 transition-all active:scale-95"
                >
                  Haan, Clear Karo
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <FormPreview
        isOpen={isFormPreviewOpen}
        onClose={() => setIsFormPreviewOpen(false)}
        formData={formData}
      />
    </div>
  );
}
