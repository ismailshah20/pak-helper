"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, ChevronDown, Zap,
  CheckCheck, Share2, Sparkles, Brain,
  Trash2, X, Paperclip,
} from "lucide-react";
import { Skeleton } from "@/components/ui";
import FormPreview from "@/components/FormPreview";
import MessageBubble, { type MessageData, type Reaction, type DetectedTopic } from "@/components/MessageBubble";
import VoiceWaveform from "@/components/chat/VoiceWaveform";
import ReasoningPanel from "@/components/chat/ReasoningPanel";
import MemoryTimeline from "@/components/chat/MemoryTimeline";
import { extractFormData, mergeProfileIntoFormData, FormData as PakFormData } from "@/lib/formFiller";
import { localGet, localSet } from "@/lib/utils";
import { fetchProfile } from "@/lib/profile-api";
import { logger } from "@/lib/logger";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  images?: string[];
  isStreaming?: boolean;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const CHAT_SESSION_KEY = "pakhelper_chat_session";

const WELCOME_CONTENT = `Assalam o Alaikum! 👋 Main **PakHelper AI** hoon — aapka AI assistant for Pakistan.

Main aapki madad kar sakta hoon:

🪪 **CNIC/NADRA** — Renewal, new ID card, B-Form
💼 **Jobs** — Search, apply, track applications
📄 **CV/Resume** — Build professional CV with AI
📊 **FBR Tax** — File returns, check status
🎓 **Admissions** — Universities, scholarships, HEC
🛂 **Passport** — Application, renewal, tracking

Koi bhi sawaal poochhein! Main websites check karke jawab dunga.`;

const WELCOME_MESSAGE: Message = {
  id: "welcome", role: "assistant", content: WELCOME_CONTENT, timestamp: new Date(),
};

const SUGGESTED_PROMPTS = [
  { icon: "🪪", text: "CNIC renewal kaise karein?", color: "from-violet-500/10 to-violet-600/5 border-violet-500/20" },
  { icon: "💼", text: "Karachi mein software engineer job", color: "from-emerald-500/10 to-emerald-600/5 border-emerald-500/20" },
  { icon: "📄", text: "CV banana hai", color: "from-blue-500/10 to-blue-600/5 border-blue-500/20" },
  { icon: "📊", text: "FBR tax return kaise karein", color: "from-amber-500/10 to-amber-600/5 border-amber-500/20" },
  { icon: "🎓", text: "FAST university mein admission?", color: "from-rose-500/10 to-rose-600/5 border-rose-500/20" },
  { icon: "🛂", text: "Passport apply karna hai", color: "from-cyan-500/10 to-cyan-600/5 border-cyan-500/20" },
  { icon: "💰", text: "HEC scholarship available?", color: "from-teal-500/10 to-teal-600/5 border-teal-500/20" },
  { icon: "🏠", text: "Lahore mein remote jobs", color: "from-indigo-500/10 to-indigo-600/5 border-indigo-500/20" },
];

const TOPIC_REPLIES: Record<string, string[]> = {
  cnic: ["Naya CNIC banwana hai", "CNIC renewal kaise karein", "Lost CNIC kaise banwaye", "NADRA appointment"],
  job: ["Remote jobs dhundo", "Lahore mein marketing job", "Internship chahiye", "Jobs search karo"],
  cv: ["CV banana hai", "Resume mein kya dalun", "CV template dekho", "CV improve karo"],
  admission: ["NUST admission 2025", "FAST admission requirements", "HEC scholarship apply", "University form fill karo"],
};

const AGENT_STATUS_MESSAGES = [
  "Analyzing your request...",
  "Searching latest information...",
  "Cross-referencing sources...",
  "Almost there...",
  "Preparing your answer...",
];

const TOPIC_KEYWORDS: Record<string, string[]> = {
  cnic: ["cnic", "nadra", "b-form", "identity card", "شناختی کارڈ"],
  job: ["job", "naukri", "rozgar", "vacancy", "career", "apply", "hiring", "rozee"],
  cv: ["cv", "resume", "bio data", "curriculum vitae"],
  admission: ["admission", "university", "college", "nust", "fast", "comsats", "hec", "scholarship"],
};

const AGENT_KEYWORDS = ["university", "admission", "job", "naukri", "cnic", "nadra", "passport", "fbr", "tax", "scholarship", "hec", "ehsaas", "apply", "check", "dhundo", "available", "open hai", "rozee", "internship", "fast", "nust", "comsats"];

// ─── Image Preview Modal ────────────────────────────────────────────────────

function ImagePreviewModal({ images, onClose }: { images: string[]; onClose: () => void }) {
  const [activeIndex, setActiveIndex] = useState(0);
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9 }} animate={{ scale: 1 }}
        className="relative max-w-3xl max-h-[90vh] mx-4"
        onClick={e => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute -top-10 -right-2 text-white/60 hover:text-white transition-colors">
          <X className="w-6 h-6" />
        </button>
        <img src={images[activeIndex]} alt="Preview" className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl" />
        {images.length > 1 && (
          <div className="flex justify-center gap-2 mt-3">
            {images.map((_, i) => (
              <button key={i} onClick={() => setActiveIndex(i)}
                className={`w-2 h-2 rounded-full transition-all ${i === activeIndex ? "bg-primary w-6" : "bg-slate-600 hover:bg-slate-400"}`}
              />
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// ─── Typing Indicator ────────────────────────────────────────────────────────

function TypingIndicator({ isAgentMode = false }: { isAgentMode?: boolean }) {
  const [msgIdx, setMsgIdx] = useState(0);
  useEffect(() => {
    if (!isAgentMode) return;
    const t = setInterval(() => setMsgIdx(i => (i + 1) % AGENT_STATUS_MESSAGES.length), 2200);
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
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent border-2 border-primary/40 flex items-center justify-center shadow-lg shadow-primary/20">
          <Brain className="w-4 h-4 text-white" />
        </div>
        <motion.span
          animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-accent"
        />
      </div>

      <div className="bg-gradient-to-r from-primary/90 to-accent/90 rounded-2xl rounded-bl-sm px-4 py-3 shadow-lg shadow-primary/20">
        <div className="flex items-center gap-2.5">
          <AnimatePresence mode="wait">
            <motion.span
              key={msgIdx}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25 }}
              className="text-xs font-semibold text-white/90"
            >
              {isAgentMode ? `🧠 ${AGENT_STATUS_MESSAGES[msgIdx]}` : "🧠 Thinking..."}
            </motion.span>
          </AnimatePresence>
          <div className="flex gap-1 items-center">
            {[0, 1, 2].map(i => (
              <motion.div key={i}
                className="w-1.5 h-1.5 rounded-full bg-white/80"
                animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.13, ease: "easeInOut" }}
              />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN CHAT WINDOW
// ═══════════════════════════════════════════════════════════════════════════════

export default function ChatWindow() {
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
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  const [showMemoryTimeline, setShowMemoryTimeline] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const streamingMsgIdRef = useRef<string | null>(null);
  const [isAutoScroll, setIsAutoScroll] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachedImages, setAttachedImages] = useState<string[]>([]);

  // Hydrate from localStorage
  useEffect(() => {
    const saved = localGet<{ messages: Record<string, unknown>[] } | null>(CHAT_SESSION_KEY, null);
    if (saved?.messages?.length) {
      setMessages(saved.messages.map(m => ({
        id: m.id as string, role: m.role as "user" | "assistant",
        content: m.content as string, timestamp: new Date((m as any).timestamp || Date.now()),
        images: (m as any).images as string[] | undefined,
      })));
    }
    setHydrated(true);
  }, []);

  // Auto-save
  useEffect(() => {
    if (!hydrated) return;
    localSet(CHAT_SESSION_KEY, {
      messages: messages.map(({ id, role, content, timestamp, images }) => ({
        id, role, content, timestamp, images,
      })),
    });
  }, [messages, hydrated]);

  // Auto-scroll
  const scrollToBottom = useCallback((smooth = true) => {
    if (!isAutoScroll) return;
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "instant" });
  }, [isAutoScroll]);

  useEffect(() => { scrollToBottom(false); }, [scrollToBottom]);
  useEffect(() => { scrollToBottom(); }, [messages, isLoading, scrollToBottom]);

  const handleScroll = useCallback(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
    setIsAutoScroll(isNearBottom);
    setShowScrollBtn(!isNearBottom);
  }, []);

  // Detect topic
  const detectTopic = useCallback((text: string): DetectedTopic => {
    const lower = text.toLowerCase();
    for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
      if (keywords.some(k => lower.includes(k))) return topic as DetectedTopic;
    }
    return null;
  }, []);

  // Get smart replies
  const getSmartReplies = useCallback((): string[] => {
    if (messages.length <= 1) return SUGGESTED_PROMPTS.slice(0, 4).map(p => p.text);
    const lastAssistant = [...messages].reverse().find(m => m.role === "assistant" && !m.isStreaming);
    if (!lastAssistant) return SUGGESTED_PROMPTS.slice(0, 4).map(p => p.text);
    const topic = detectTopic(lastAssistant.content);
    if (topic && TOPIC_REPLIES[topic]) return TOPIC_REPLIES[topic];
    return SUGGESTED_PROMPTS.slice(0, 4).map(p => p.text);
  }, [messages, detectTopic]);

  const smartReplies = useMemo(() => getSmartReplies(), [getSmartReplies]);

  // Clear chat
  const clearChat = useCallback(() => {
    setMessages([WELCOME_MESSAGE]);
    setReactions({});
    setDetectedTopic(null);
    setStreamingMsgId(null);
    localSet(CHAT_SESSION_KEY, { messages: [WELCOME_MESSAGE] });
    setShowClearConfirm(false);
  }, []);

  // Share conversation
  const shareConversation = useCallback(() => {
    const text = messages
      .filter(m => m.id !== "welcome")
      .map(m => `${m.role === "user" ? "👤 User" : "🤖 PakHelper"}:\n${m.content}`)
      .join("\n\n---\n\n");
    navigator.clipboard.writeText("🤖 PakHelper AI — Chat Summary\n\n" + text);
    setShowShareToast(true);
    setTimeout(() => setShowShareToast(false), 2500);
  }, [messages]);

  // Voice input handler
  const handleVoiceResult = useCallback((text: string) => {
    if (text.trim()) setInput(prev => prev + text);
  }, []);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const toggleListening = useCallback(() => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    if (typeof window === "undefined") return;
    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      logger.warn("Voice not supported in this browser");
      return;
    }
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "ur-PK";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results).map((r: any) => r[0].transcript).join("");
      if (event.results[0].isFinal) {
        handleVoiceResult(transcript);
        setIsListening(false);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
    recognitionRef.current = recognition;
    setIsListening(true);
  }, [isListening, handleVoiceResult]);

  useEffect(() => {
    return () => recognitionRef.current?.abort();
  }, []);

  // ── Send message ────────────────────────────────────────────────────────
  const sendMessage = async (text: string, images?: string[]) => {
    const trimmed = text.trim();
    if ((!trimmed && (!images || images.length === 0)) || isLoading) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed || "(Image attachment)",
      timestamp: new Date(),
      images,
    };

    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setAttachedImages([]);
    setIsLoading(true);
    setShowReasoning(true);

    const topic = detectTopic(trimmed);
    setDetectedTopic(topic);

    const willUseAgent = AGENT_KEYWORDS.some(k => trimmed.toLowerCase().includes(k));
    setIsAgentMode(willUseAgent);

    // Create a temporary assistant message for streaming
    const assistantId = `a-${Date.now()}`;
    streamingMsgIdRef.current = assistantId;
    setMessages(prev => [...prev, {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: new Date(),
      isStreaming: true,
    }]);
    setStreamingMsgId(assistantId);

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("offline");
      
      const userProfile = await fetchProfile();
      const profileContext = userProfile
        ? `\n\n===== USER PROFILE =====\nUser's saved profile (don't ask for these again):\n${userProfile.name ? `• Name: ${userProfile.name}` : ""}${userProfile.email ? `\n• Email: ${userProfile.email}` : ""}${userProfile.phone ? `\n• Phone: ${userProfile.phone}` : ""}${userProfile.city ? `\n• City: ${userProfile.city}` : ""}${userProfile.profession ? `\n• Profession: ${userProfile.profession}` : ""}\n\nIMPORTANT: These fields are already known. Auto-fill them in forms.`
        : "";
      const systemMsg = profileContext || undefined;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: systemMsg,
          messages: [...messages, userMsg].map(m => ({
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
      const assistantText: string = data.response || data.content || "Sorry, an error occurred. Please try again.";

      // Update the streaming message with full content (keep isStreaming=true for typewriter animation)
      setMessages(prev =>
        prev.map(m =>
          m.id === assistantId
            ? { ...m, content: assistantText, isStreaming: true }
            : m
        )
      );

      const respTopic = detectTopic(assistantText);
      if (respTopic) setDetectedTopic(respTopic);

      // Form detection
      const isFormReady = /form ready hai|form tayar hai|fields ready hain|form ready/i.test(assistantText) ||
        (() => {
          const fi = assistantText.indexOf("Form");
          const ci = assistantText.indexOf("✅");
          return fi !== -1 && ci !== -1 && Math.abs(fi - ci) <= 100;
        })();

      if (isFormReady) {
        const extracted = extractFormData(
          [...messages, userMsg, { role: "assistant" as const, content: assistantText }].map(m => ({
            role: m.role,
            content: m.content,
          }))
        );
        const merged = mergeProfileIntoFormData(
          extracted,
          userProfile
            ? {
                name: userProfile.name,
                email: userProfile.email,
                phone: userProfile.phone,
                city: userProfile.city,
                profession: userProfile.profession,
              }
            : null
        );
        setFormData(merged);
        setIsFormPreviewOpen(true);
      }
    } catch (err) {
      const isOffline = err instanceof Error && err.message === "offline";
      // Update streaming message with error
      setMessages(prev =>
        prev.map(m =>
          m.id === assistantId
            ? {
                ...m,
                content: isOffline
                  ? "Internet check karo. 📵"
                  : "Sorry, an error occurred. Please try again. 🔄",
                isStreaming: false,
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
      setIsAgentMode(false);
      setShowReasoning(false);
    }
  };

  // Keyboard handler
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input, attachedImages.length ? attachedImages : undefined);
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 150) + "px";
  }, [input]);

  // File upload handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const readers = files.map(
      file =>
        new Promise<string>((resolve, reject) => {
          if (file.size > 5 * 1024 * 1024) {
            reject("File too large");
            return;
          }
          const reader = new FileReader();
          reader.onload = ev => {
            if (ev.target?.result) resolve(ev.target.result as string);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        })
    );
    Promise.all(readers)
      .then(urls => setAttachedImages(prev => [...prev, ...urls]))
      .catch(() => {});
    e.target.value = "";
  };

  // Callback when StreamingText typewriter animation completes
  const handleStreamingComplete = useCallback(() => {
    const id = streamingMsgIdRef.current;
    if (id) {
      setMessages(prev =>
        prev.map(m =>
          m.id === id
            ? { ...m, isStreaming: false }
            : m
        )
      );
      setStreamingMsgId(null);
      streamingMsgIdRef.current = null;
    }
  }, []);

  // Scroll to message (from MemoryTimeline)
  const scrollToMessage = useCallback((id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      // Highlight effect
      el.classList.add("ring-2", "ring-primary/30", "rounded-2xl");
      setTimeout(() => el.classList.remove("ring-2", "ring-primary/30", "rounded-2xl"), 2000);
    }
  }, []);

  // Loading state
  if (!hydrated) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center bg-gradient-to-b from-background via-surface to-background">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
          </div>
          <Skeleton shape="text" width={140} height={14} delay={0.1} />
          <Skeleton shape="text" width={100} height={10} delay={0.2} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 bg-gradient-to-b from-background via-surface to-background relative overflow-hidden">
      {/* Background orbs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] bg-primary/3 rounded-full blur-[150px]" />
        <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-accent/3 rounded-full blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-violet-500/2 rounded-full blur-[100px]" />
      </div>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex items-center gap-3 px-4 py-3 border-b border-glass-border bg-gradient-to-r from-background/80 via-surface/80 to-background/80 backdrop-blur-2xl">
        <div className="relative shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-primary/80 to-accent flex items-center justify-center shadow-lg shadow-primary/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <motion.span
            animate={{ scale: [1, 1.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-accent border-2 border-background"
          />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-white font-bold text-sm">PakHelper AI</h1>
          <div className="flex items-center gap-1.5 mt-0.5">
            <motion.span
              className="w-2 h-2 rounded-full bg-emerald-400"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span className="text-emerald-400 text-[10px] font-medium tracking-wide">
              {isLoading && isAgentMode ? "Agent active..." : streamingMsgId ? "Streaming..." : "Online"}
            </span>
            <span className="text-text-tertiary text-[10px]">·</span>
            <span className="text-text-quaternary text-[10px]">
              {messages.filter(m => m.id !== "welcome").length} messages
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {/* Memory Timeline toggle */}
          <MemoryTimeline
            messages={messages as MessageData[]}
            onSelectMessage={scrollToMessage}
            onClear={clearChat}
            activeMessageId={undefined}
            isOpen={showMemoryTimeline}
            onToggle={() => setShowMemoryTimeline(!showMemoryTimeline)}
          />

          <button
            onClick={shareConversation}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-text-tertiary hover:text-primary hover:bg-primary/10 transition-all"
            title="Share"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowClearConfirm(true)}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-text-tertiary hover:text-danger hover:bg-danger/10 transition-all"
            title="Clear chat"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <a href="/pricing">
            <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-primary to-accent text-white hover:from-primary/90 hover:to-accent/90 transition-all shadow-lg shadow-primary/25 active:scale-95">
              <Zap className="w-3 h-3" /> Upgrade
            </button>
          </a>
        </div>
      </div>

      {/* ── Reasoning Panel ────────────────────────────────────────────── */}
      <ReasoningPanel
        isActive={showReasoning && isLoading}
        onToggle={() => setShowReasoning(!showReasoning)}
      />

      {/* ── Messages Area ──────────────────────────────────────────────── */}
      <div
        ref={scrollAreaRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-4 scroll-smooth relative z-10"
      >
        {/* Suggested Prompts (shown when only welcome message) */}
        {messages.length === 1 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="py-6"
          >
            <p className="text-center text-[10px] text-text-quaternary uppercase tracking-widest font-semibold mb-5">
              ✦ Suggested Prompts
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-2xl mx-auto">
              {SUGGESTED_PROMPTS.map((prompt, i) => (
                <motion.button
                  key={prompt.text}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.06 }}
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => sendMessage(prompt.text)}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border bg-gradient-to-b ${prompt.color} hover:brightness-125 transition-all group text-center`}
                >
                  <span className="text-xl">{prompt.icon}</span>
                  <span className="text-[10px] text-slate-400 group-hover:text-slate-200 transition-colors leading-tight font-medium">
                    {prompt.text}
                  </span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {/* Message list */}
        <AnimatePresence initial={false}>
          {messages
            .filter(m => m.id !== "welcome" || messages.length === 1)
            .map((msg, idx) => (
              <MessageBubble
                key={msg.id}
                message={msg as MessageData}
                reaction={reactions[msg.id] ?? null}
                onReaction={r => setReactions(prev => ({ ...prev, [msg.id]: r }))}
                onCopy={() => {}}
                onStreamingComplete={handleStreamingComplete}
                topic={
                  msg.role === "assistant" && msg.id !== "welcome" && !msg.isStreaming
                    ? detectedTopic
                    : null
                }
                onImageClick={url => setPreviewImage(url)}
                isStreaming={msg.isStreaming ?? false}
                messageCount={
                  msg.role === "assistant"
                    ? messages.filter(m => m.role === "assistant" && m.id !== "welcome" && msg.id >= m.id).length
                    : 0
                }
              />
            ))}
        </AnimatePresence>

        {/* Typing indicator */}
        <AnimatePresence>
          {isLoading && !streamingMsgId && (
            <TypingIndicator isAgentMode={isAgentMode} />
          )}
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
            onClick={() => {
              setIsAutoScroll(true);
              scrollToBottom();
            }}
            className="absolute bottom-[200px] right-4 w-9 h-9 rounded-full bg-surface-elevated/90 border border-glass-border flex items-center justify-center shadow-xl hover:bg-card-hover transition-colors z-20 backdrop-blur-sm"
          >
            <ChevronDown className="w-4 h-4 text-white" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── Attached images preview ── */}
      <AnimatePresence>
        {attachedImages.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="relative z-10 px-3 py-2 flex gap-2 overflow-x-auto border-t border-glass-border bg-background/60 backdrop-blur-sm"
          >
            {attachedImages.map((img, i) => (
              <div key={i} className="relative group/img shrink-0">
                <img
                  src={img}
                  alt={`Attachment ${i + 1}`}
                  className="w-12 h-12 rounded-lg object-cover border border-glass-border"
                />
                <button
                  onClick={() => setAttachedImages(prev => prev.filter((_, j) => j !== i))}
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-danger text-white flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Quick Reply Chips ── */}
      {messages.length > 1 && smartReplies.length > 0 && !isLoading && !streamingMsgId && (
        <div className="relative z-10 px-3 pt-2 pb-1 overflow-x-auto border-t border-glass-border/50 bg-background/30 backdrop-blur-sm">
          <div className="flex gap-2 w-max px-0.5">
            {smartReplies.map((chip, i) => (
              <motion.button
                key={chip + i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => sendMessage(chip)}
                disabled={isLoading}
                className="whitespace-nowrap text-[11px] font-semibold px-3 py-1.5 rounded-full border border-primary/30 text-primary bg-primary/8 hover:bg-primary/15 hover:border-primary/50 transition-all disabled:opacity-40"
              >
                {chip}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* ── Input Bar ── */}
      <div className="relative z-10 px-3 pb-4 pt-2 bg-gradient-to-t from-background/80 via-background/60 to-transparent">
        <div className="flex items-end gap-2 bg-surface-elevated/80 border border-glass-border rounded-2xl px-3 py-2 shadow-2xl focus-within:border-primary/30 focus-within:shadow-primary/5 transition-all duration-300 backdrop-blur-xl">
          {/* File upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileUpload}
          />
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={() => fileInputRef.current?.click()}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-text-tertiary hover:text-primary hover:bg-primary/10 transition-all shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </motion.button>

          {/* Voice button with waveform */}
          <VoiceWaveform
            isListening={isListening}
            onToggle={toggleListening}
            disabled={isLoading}
          />

          {/* Text input */}
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask me anything... (Shift+Enter for new line)"
            rows={1}
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-text-quaternary resize-none outline-none leading-5 py-1.5 max-h-[150px]"
            style={{ scrollbarWidth: "none" }}
          />

          {/* Send button */}
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={() => sendMessage(input, attachedImages.length ? attachedImages : undefined)}
            disabled={(!input.trim() && attachedImages.length === 0) || isLoading}
            className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all shrink-0 ${
              isLoading
                ? "bg-primary/50 cursor-not-allowed"
                : input.trim() || attachedImages.length > 0
                ? "bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-md shadow-primary/20"
                : "bg-slate-800 text-slate-500"
            }`}
          >
            {isLoading ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              >
                <Send className="w-4 h-4 text-white" />
              </motion.div>
            ) : (
              <Send className="w-4 h-4 text-white" />
            )}
          </motion.button>
        </div>

        {/* Footer branding */}
        <div className="flex items-center justify-center gap-3 mt-2">
          <p className="text-[9px] text-text-quaternary tracking-wider font-medium">
            Powered by <span className="text-primary/60 font-semibold">Gemini AI</span>
          </p>
          <span className="text-text-quaternary text-[9px]">·</span>
          <p className="text-[9px] text-text-quaternary tracking-wider font-medium">
            Check websites for <span className="text-accent/60">real-time</span> answers
          </p>
        </div>
      </div>

      {/* ── Share Toast ── */}
      <AnimatePresence>
        {showShareToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 bg-gradient-to-r from-primary to-accent text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-xl z-50 flex items-center gap-2"
          >
            <CheckCheck className="w-4 h-4" /> Conversation copied to clipboard! 📋
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Clear Confirm ── */}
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
              className="glass-card-strong rounded-2xl p-6 mx-4 max-w-sm w-full shadow-2xl text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-full bg-danger/15 border border-danger/30 flex items-center justify-center mx-auto">
                <Trash2 className="w-5 h-5 text-danger" />
              </div>
              <div>
                <h3 className="text-white font-bold text-base">Clear conversation?</h3>
                <p className="text-text-tertiary text-xs mt-1">
                  All messages will be deleted. This cannot be undone.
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
                  onClick={clearChat}
                  className="flex-1 rounded-xl bg-gradient-to-r from-danger to-rose-600 text-white text-sm font-semibold py-2.5 hover:from-rose-500 hover:to-rose-600 transition-all active:scale-[0.98]"
                >
                  Yes, Clear
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Image Preview Modal ── */}
      <AnimatePresence>
        {previewImage && (
          <ImagePreviewModal
            images={[previewImage]}
            onClose={() => setPreviewImage(null)}
          />
        )}
      </AnimatePresence>

      {/* Form Preview Modal */}
      <FormPreview
        isOpen={isFormPreviewOpen}
        onClose={() => setIsFormPreviewOpen(false)}
        formData={formData}
      />
    </div>
  );
}
