"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Send, Mic, MicOff, Brain, MessageSquare,
  Copy, CheckCheck, Bot, User, Sparkles, X,
} from "lucide-react";
import { extractFormData } from "@/lib/formFiller";
import { fetchProfile } from "@/lib/profile-api";

// ─── Markdown Components ────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <button onClick={handleCopy} className="flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-white transition-colors">
      {copied ? <CheckCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="prose prose-invert prose-xs max-w-none prose-headings:text-white prose-headings:font-bold prose-headings:mt-3 prose-headings:mb-1.5 prose-p:text-slate-200 prose-p:leading-relaxed prose-p:my-1 prose-strong:text-teal-300 prose-strong:font-semibold prose-code:text-teal-300 prose-code:bg-slate-800/60 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:text-xs prose-code:font-mono prose-ul:text-slate-200 prose-ol:text-slate-200 prose-li:my-0.5 prose-a:text-teal-400 prose-a:no-underline hover:prose-a:underline prose-hr:border-slate-700 prose-blockquote:border-teal-500/30 prose-blockquote:text-slate-400">
      <ReactMarkdown remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || "");
            const codeStr = String(children).replace(/\n$/, "");
            if (match) {
              return (
                <div className="relative group my-2">
                  <div className="flex items-center justify-between bg-slate-800/80 rounded-t-lg px-3 py-1 border-b border-slate-700/50">
                    <span className="text-[9px] font-mono text-slate-400 uppercase">{match[1]}</span>
                    <CopyButton text={codeStr} />
                  </div>
                  <SyntaxHighlighter style={oneDark} language={match[1]} PreTag="div"
                    customStyle={{ margin: 0, borderRadius: "0 0 0.5rem 0.5rem", fontSize: "0.75rem", lineHeight: "1.4" }}>
                    {codeStr}
                  </SyntaxHighlighter>
                </div>
              );
            }
            return <code className="bg-slate-800/60 text-teal-300 px-1.5 py-0.5 rounded-md text-xs font-mono" {...props}>{children}</code>;
          },
          pre({ children }) { return <>{children}</>; },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

// ─── Types ───────────────────────────────────────────────────────────────────
interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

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

// ─── Typing Dots ──────────────────────────────────────────────────────────────
function TypingDots() {
  return (
    <div className="flex items-end gap-2 px-1 py-1">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-teal-600 to-emerald-600 border-2 border-teal-400/30 flex items-center justify-center flex-shrink-0 shadow-lg shadow-teal-500/10">
        <Bot className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="bg-gradient-to-r from-teal-600/90 to-emerald-600/90 rounded-2xl rounded-bl-sm px-3.5 py-2.5 shadow-lg shadow-teal-600/10">
        <div className="flex gap-1 items-center">
          {[0, 1, 2].map(i => (
            <motion.div key={i} className="w-1.5 h-1.5 rounded-full bg-white/80"
              animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.13, ease: "easeInOut" }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Message Bubble ──────────────────────────────────────────────────────────
function MsgBubble({ message }: { message: ChatMessage }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const time = new Date(message.timestamp).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", hour12: true });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className={`flex items-end gap-2 group ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs flex-shrink-0 ring-2 ${
        isUser
          ? "bg-gradient-to-br from-slate-700 to-slate-800 ring-slate-600/50"
          : "bg-gradient-to-br from-teal-600 to-emerald-600 ring-teal-400/30 shadow-lg shadow-teal-500/10"
      }`}>
        {isUser ? <User className="w-3.5 h-3.5 text-white" /> : <Bot className="w-3.5 h-3.5 text-white" />}
      </div>

      <div className={`flex flex-col max-w-[85%] ${isUser ? "items-end" : "items-start"}`}>
        <div className={`px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
          isUser
            ? "bg-gradient-to-br from-slate-800/90 to-slate-900/90 text-slate-100 rounded-2xl rounded-br-sm border border-slate-700/40"
            : "bg-gradient-to-br from-teal-600/90 to-emerald-600/90 text-white rounded-2xl rounded-bl-sm shadow-lg shadow-teal-600/10"
        }`}>
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <MarkdownContent content={message.content} />
          )}
        </div>

        <div className="flex items-center gap-2 mt-1 px-1">
          <span className="text-[9px] text-slate-600">{time}</span>
          {!isUser && (
            <button onClick={() => { navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="opacity-0 group-hover:opacity-100 transition-opacity">
              {copied ? <CheckCheck className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5 text-slate-500 hover:text-slate-300" />}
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
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setError("Voice not supported"); setTimeout(() => setError(null), 2000); return; }
    const recognition = new SR();
    recognition.lang = "ur-PK"; recognition.continuous = false; recognition.interimResults = true;
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results).map((r: any) => r[0].transcript).join("");
      if (event.results[0].isFinal) { onResult(transcript); setIsListening(false); }
    };
    recognition.onerror = () => { setIsListening(false); setError("Mic error"); setTimeout(() => setError(null), 2000); };
    recognition.onend = () => setIsListening(false);
    recognition.start(); recognitionRef.current = recognition; setIsListening(true);
  }, [onResult]);
  const stopListening = useCallback(() => { recognitionRef.current?.stop(); setIsListening(false); }, []);
  useEffect(() => { return () => recognitionRef.current?.abort(); }, []);

  return (
    <div className="relative">
      <motion.button whileTap={{ scale: 0.85 }} onClick={isListening ? stopListening : startListening} disabled={disabled}
        className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
          isListening ? "bg-rose-500/20 text-rose-400 ring-2 ring-rose-500/30" : "text-slate-500 hover:text-teal-400 hover:bg-teal-500/10"
        } disabled:opacity-30`}>
        {isListening ? <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 0.8, repeat: Infinity }}><MicOff className="w-3.5 h-3.5" /></motion.div> : <Mic className="w-3.5 h-3.5" />}
      </motion.button>
      <AnimatePresence>
        {isListening && <motion.div initial={{ scale: 0.8, opacity: 0.8 }} animate={{ scale: 1.8, opacity: 0 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ duration: 1.2, repeat: Infinity }} className="absolute inset-0 rounded-full bg-rose-400/30 pointer-events-none" />}
        {error && <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-rose-600 text-white text-[10px] font-semibold px-2 py-1 rounded shadow-lg">{error}</motion.div>}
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
      content: `👋 Assalam o Alaikum! I'm helping you with the **${jobTitle}** position at **${jobCompany}**.\n\nYou can ask me:\n• What are the requirements for this job?\n• How to write a cover letter?\n• What's needed to apply?\n• Tell me about the company\n\nOr just fill the form and submit! 😊`,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [showChat, setShowChat] = useState(true);
  const prevSubmittedRef = useRef(false);

  useEffect(() => {
    if (submitted && !prevSubmittedRef.current) {
      setMessages(prev => [...prev, {
        id: `congrats-${Date.now()}`,
        role: "assistant",
        content: `🎉 **Congratulations!** Your application for **${jobTitle}** has been submitted!\n\n**Reference:** \`${referenceNumber || "N/A"}\`\n\n✅ Form submitted successfully\n📋 Track it on the applications page\n\nNeed more help? Just ask! 😊`,
        timestamp: new Date(),
      }]);
      prevSubmittedRef.current = true;
    }
    if (!submitted) prevSubmittedRef.current = false;
  }, [submitted, jobTitle, referenceNumber]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, isLoading]);
  useEffect(() => { const ta = inputRef.current; if (!ta) return; ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 80) + "px"; }, [input]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("offline");
      const userProfile = await fetchProfile();
      const profileContext = userProfile
        ? `\n\n===== USER PROFILE =====\nKnown profile:\n${userProfile.name ? `• Name: ${userProfile.name}` : ""}${userProfile.email ? `\n• Email: ${userProfile.email}` : ""}${userProfile.phone ? `\n• Phone: ${userProfile.phone}` : ""}${userProfile.city ? `\n• City: ${userProfile.city}` : ""}${userProfile.profession ? `\n• Profession: ${userProfile.profession}` : ""}`
        : "";

      const detailsBlocks: string[] = [];
      if (jobDetails) {
        if (jobDetails.description) detailsBlocks.push(`Description: ${jobDetails.description.slice(0, 500)}`);
        if (jobDetails.location) detailsBlocks.push(`Location: ${jobDetails.location}`);
        if (jobDetails.type) detailsBlocks.push(`Type: ${jobDetails.type}`);
        if (jobDetails.salary) detailsBlocks.push(`Salary: ${jobDetails.salary}`);
        if (jobDetails.experience) detailsBlocks.push(`Experience: ${jobDetails.experience}`);
      }
      const jobDetailsStr = detailsBlocks.length > 0 ? `\n\nJOB DETAILS:\n${detailsBlocks.join("\n")}` : "";

      const systemInstruction = `Context: User applying for "${jobTitle}" at "${jobCompany}".${profileContext}${jobDetailsStr}\n\nRole: Help with job application. Give tailored advice. Keep answers in Roman Urdu with simple English.`;

      const res = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: systemInstruction,
          messages: [...messages.filter(m => m.id !== "welcome").map(m => ({ role: m.role, content: m.content })), { role: userMsg.role, content: userMsg.content }],
        }),
      });
      if (!res.ok) throw new Error("api_error");
      const data = await res.json();
      const assistantText: string = data.response || data.content || "Sorry, an error occurred.";
      const assistantMsg: ChatMessage = { id: `a-${Date.now()}`, role: "assistant", content: assistantText, timestamp: new Date() };
      setMessages(prev => [...prev, assistantMsg]);

      if (onFieldDetected) {
        const allMsgs = [...messages, userMsg, assistantMsg].map(m => ({ role: m.role, content: m.content }));
        const extracted = extractFormData(allMsgs);
        for (const field of extracted.fields) { if (field.value.trim()) onFieldDetected(field.key, field.value); }
      }
    } catch {
      setMessages(prev => [...prev, { id: `e-${Date.now()}`, role: "assistant", content: "Internet check karo. 📵", timestamp: new Date() }]);
    } finally { setIsLoading(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
  };

  const handleVoiceResult = useCallback((text: string) => { if (text.trim()) setInput(prev => prev + text); }, []);

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#0B1220] to-navy-950 border-l border-slate-800/40">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-800/50 bg-[#0B1220]/60 backdrop-blur-sm">
        <button onClick={() => setShowChat(!showChat)} className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-600 to-emerald-600 border-2 border-teal-400/30 flex items-center justify-center flex-shrink-0 shadow-lg shadow-teal-500/10">
            <MessageSquare className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-white truncate">AI Assistant</h3>
            <p className="text-[9px] text-slate-500 truncate">{isLoading ? "Thinking..." : "Job application help"}</p>
          </div>
        </button>
        <span className="text-[9px] font-semibold text-teal-500/60 px-2 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/20">
          {isLoading ? "..." : "Beta"}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3 scroll-smooth">
        <AnimatePresence initial={false}>
          {messages.map(msg => <MsgBubble key={msg.id} message={msg} />)}
        </AnimatePresence>
        <AnimatePresence>{isLoading && <TypingDots />}</AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Quick replies */}
      {messages.length === 1 && !isLoading && (
        <div className="px-3 pb-2">
          <div className="flex flex-wrap gap-1.5">
            {["Cover letter tips?", "Requirements?", "How to apply?"].map(chip => (
              <motion.button key={chip} whileTap={{ scale: 0.92 }} onClick={() => sendMessage(chip)}
                className="text-[10px] font-medium px-2.5 py-1 rounded-full border border-teal-500/25 text-teal-400 bg-teal-500/8 hover:bg-teal-500/15 transition-all">
                {chip}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* Input Bar */}
      <div className="px-2.5 pb-2.5 pt-1.5 border-t border-slate-800/40 bg-[#0B1220]/30 backdrop-blur-sm">
        <div className="flex items-end gap-1.5 bg-navy-800/80 border border-slate-700/50 rounded-xl px-2.5 py-1.5 focus-within:border-teal-500/40 transition-all duration-300 backdrop-blur-sm">
          <VoiceButton onResult={handleVoiceResult} disabled={isLoading} />
          <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Ask a question..."
            rows={1}
            className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 resize-none outline-none leading-5 py-0.5 max-h-[80px]"
            style={{ scrollbarWidth: "none" }}
          />
          <motion.button whileTap={{ scale: 0.85 }} onClick={() => sendMessage(input)}
            disabled={!input.trim() || isLoading}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 disabled:from-slate-700 disabled:to-slate-700 disabled:opacity-50 transition-all shrink-0 shadow-md shadow-teal-500/10">
            {isLoading ? <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}><Send className="w-3 h-3 text-white" /></motion.div> : <Send className="w-3 h-3 text-white" />}
          </motion.button>
        </div>
      </div>
    </div>
  );
}
