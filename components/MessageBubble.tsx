"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  User, Copy, CheckCheck, ThumbsUp, ThumbsDown,
  Sparkles, Clock, Share2, FileText, Code, Terminal,
} from "lucide-react";
import StreamingText from "./chat/StreamingText";

// ═══════════════════════════════════════════════════════════════════════════════
// The StreamingText component provides a typewriter effect that gradually reveals
// text character-by-character, simulating AI streaming output. When isStreaming
// is true, the content is rendered through StreamingText. When streaming
// completes, the full MarkdownContent is shown instead.

// ─── Types ───────────────────────────────────────────────────────────────────

export interface MessageData {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  images?: string[];
}

export type Reaction = "like" | "dislike" | null;

export type DetectedTopic = "cnic" | "job" | "cv" | "admission" | null;

interface MessageBubbleProps {
  message: MessageData;
  reaction?: Reaction;
  onReaction?: (r: Reaction) => void;
  onCopy?: () => void;
  topic?: DetectedTopic | null;
  onImageClick?: (url: string) => void;
  isStreaming?: boolean;
  showReactions?: boolean;
  messageCount?: number;
  onStreamingComplete?: () => void;
}

// ─── Copy Button ─────────────────────────────────────────────────────────────

function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className={`flex items-center gap-1 text-[10px] font-medium transition-colors ${
        copied ? "text-emerald-400" : "text-slate-500 hover:text-white"
      } ${className}`}
    >
      {copied ? (
        <CheckCheck className="w-3 h-3" />
      ) : (
        <Copy className="w-3 h-3" />
      )}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

// ─── Code Block ──────────────────────────────────────────────────────────────

function CodeBlock({ className, children }: { className?: string; children: React.ReactNode }) {
  const match = /language-(\w+)/.exec(className || "");
  const codeStr = String(children).replace(/\n$/, "");
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (match) {
    return (
      <div className="relative group my-3">
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-slate-800/90 to-slate-900/90 rounded-t-xl px-4 py-2 border-b border-slate-700/50">
          <div className="flex items-center gap-2">
            <Code className="w-3 h-3 text-primary" />
            <span className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-wider">
              {match[1]}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="text-[10px] font-medium text-slate-500 hover:text-white transition-colors"
            >
              {isCollapsed ? "Expand" : "Collapse"}
            </button>
            <CopyButton text={codeStr} />
          </div>
        </div>

        {/* Code */}
        <AnimatePresence>
          {!isCollapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <SyntaxHighlighter
                style={oneDark}
                language={match[1]}
                PreTag="div"
                customStyle={{
                  margin: 0,
                  borderRadius: "0 0 12px 12px",
                  fontSize: "0.78rem",
                  lineHeight: "1.6",
                  maxHeight: "400px",
                }}
                showLineNumbers
                wrapLines
              >
                {codeStr}
              </SyntaxHighlighter>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Line count badge */}
        <div className="absolute bottom-2 right-2 flex items-center gap-1 text-[9px] text-slate-600 bg-slate-800/60 px-1.5 py-0.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <Terminal className="w-2.5 h-2.5" />
          {codeStr.split("\n").length} lines
        </div>
      </div>
    );
  }

  return (
    <code className="bg-slate-800/60 text-primary px-1.5 py-0.5 rounded-md text-xs font-mono" {...({} as React.HTMLAttributes<HTMLElement>)}>
      {children}
    </code>
  );
}

// ─── Markdown Content ────────────────────────────────────────────────────────

function MarkdownContent({ content, isStreaming }: { content: string; isStreaming?: boolean }) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (contentRef.current && isStreaming) {
      contentRef.current.scrollTop = contentRef.current.scrollHeight;
    }
  }, [content, isStreaming]);

  return (
    <div
      ref={contentRef}
      className="prose prose-invert prose-sm max-w-none
        prose-headings:text-white prose-headings:font-bold prose-headings:mt-4 prose-headings:mb-2
        prose-p:text-slate-200 prose-p:leading-relaxed prose-p:my-1.5
        prose-strong:text-primary prose-strong:font-semibold
        prose-code:text-primary prose-code:bg-slate-800/60 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:text-xs prose-code:font-mono
        prose-ul:text-slate-200 prose-ol:text-slate-200 prose-li:my-0.5
        prose-a:text-accent prose-a:no-underline hover:prose-a:underline
        prose-hr:border-glass-border
        prose-blockquote:border-primary/30 prose-blockquote:text-slate-400
        prose-table:text-slate-200 prose-th:text-white
        prose-img:rounded-xl"
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            return (
              <CodeBlock className={className}>
                {children}
              </CodeBlock>
            );
          },
          pre({ children }) {
            return <>{children}</>;
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto my-3 rounded-xl border border-glass-border">
                <table className="min-w-full divide-y divide-glass-border">
                  {children}
                </table>
              </div>
            );
          },
          th({ children }) {
            return (
              <th className="px-3 py-2 text-left text-[11px] font-semibold text-white bg-slate-800/40">
                {children}
              </th>
            );
          },
          td({ children }) {
            return (
              <td className="px-3 py-2 text-[11px] text-slate-300 border-t border-glass-border">
                {children}
              </td>
            );
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent no-underline hover:underline underline-offset-2 decoration-accent/50 transition-all"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

// ─── Topic Action Badge ─────────────────────────────────────────────────────

const TOPIC_ACTIONS: Record<string, { label: string; icon: typeof FileText; color: string }> = {
  cnic: { label: "Fill NADRA Form", icon: FileText, color: "from-violet-500/20 to-violet-600/10 border-violet-500/30 text-violet-400" },
  job: { label: "Search Jobs", icon: FileText, color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/30 text-emerald-400" },
  cv: { label: "Build CV", icon: FileText, color: "from-blue-500/20 to-blue-600/10 border-blue-500/30 text-blue-400" },
  admission: { label: "View Universities", icon: FileText, color: "from-amber-500/20 to-amber-600/10 border-amber-500/30 text-amber-400" },
};

// ─── Main Message Bubble ────────────────────────────────────────────────────

export default function MessageBubble({
  message,
  reaction,
  onReaction,
  onCopy,
  topic,
  onImageClick,
  isStreaming = false,
  showReactions = true,
  messageCount = 0,
  onStreamingComplete,
}: MessageBubbleProps) {
  const [showActions, setShowActions] = useState(false);
  const [showFullTimestamp, setShowFullTimestamp] = useState(false);
  const isUser = message.role === "user";

  const time = new Date(message.timestamp);
  const timeStr = time.toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const fullTimeStr = time.toLocaleString("en-PK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const actionInfo = topic ? TOPIC_ACTIONS[topic] : null;

  return (
    <motion.div
      id={`msg-${message.id}`}
      layout
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 24,
        mass: 0.7,
      }}
      className={`flex items-end gap-2.5 group ${isUser ? "flex-row-reverse" : "flex-row"}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Avatar */}
      <motion.div
        whileHover={{ scale: 1.1 }}
        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ring-2 transition-all ${
          isUser
            ? "bg-gradient-to-br from-slate-700 to-slate-800 ring-slate-600/50"
            : "bg-gradient-to-br from-primary via-primary/80 to-accent ring-primary/40 shadow-lg shadow-primary/20"
        } ${isStreaming ? "ring-accent/60" : ""}`}
      >
        {isUser ? (
          <User className="w-4 h-4 text-white" />
        ) : (
          <motion.div
            animate={isStreaming ? { rotate: [0, 5, -5, 0] } : {}}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Sparkles className="w-4 h-4 text-white" />
          </motion.div>
        )}
      </motion.div>

      {/* Message content */}
      <div
        className={`flex flex-col max-w-[85%] sm:max-w-[75%] ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        {/* Label */}
        <div
          className={`flex items-center gap-2 mb-1 px-1 ${
            isUser ? "flex-row-reverse" : "flex-row"
          }`}
        >
          <span className="text-[10px] font-semibold text-text-tertiary tracking-wide">
            {isUser ? "You" : "PakHelper AI"}
          </span>
          {!isUser && isStreaming && (
            <span className="flex items-center gap-1 text-[9px] font-medium text-accent">
              <motion.span
                className="w-1 h-1 rounded-full bg-accent"
                animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1, repeat: Infinity }}
              />
              typing
            </span>
          )}
          {!isUser && messageCount > 1 && (
            <span className="text-[9px] text-text-quaternary">#{messageCount}</span>
          )}
        </div>

        {/* Bubble */}
        <div className="relative">
          <div
            className={`relative px-4 py-3 text-sm leading-relaxed ${
              isUser
                ? "bg-gradient-to-br from-slate-800/90 to-slate-900/90 text-slate-100 rounded-2xl rounded-br-sm border border-glass-border backdrop-blur-sm"
                : "bg-gradient-to-br from-surface-elevated/90 to-surface/90 text-white rounded-2xl rounded-bl-sm border border-primary/10 backdrop-blur-sm shadow-lg shadow-primary/5"
            } ${isStreaming && !isUser ? "border-accent/30 shadow-accent/5" : ""}`}
          >
            {/* Streaming indicator dot */}
            <AnimatePresence>
              {isStreaming && !isUser && (
                <motion.div
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0 }}
                  className="absolute -top-1 -right-1 w-3 h-3"
                >
                  <motion.span
                    className="absolute inset-0 rounded-full bg-accent"
                    animate={{ scale: [1, 1.8, 1], opacity: [0.8, 0, 0.8] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                  <span className="absolute inset-0.5 rounded-full bg-accent" />
                </motion.div>
              )}
            </AnimatePresence>

            {isUser ? (
              <p className="whitespace-pre-wrap text-slate-100">{message.content}</p>
            ) : isStreaming ? (
              <div className="text-slate-200 text-sm leading-relaxed">
                <StreamingText
                  content={message.content}
                  speed={15}
                  onComplete={onStreamingComplete}
                />
              </div>
            ) : (
              <MarkdownContent content={message.content} />
            )}
          </div>

          {/* Image attachments */}
          {message.images && message.images.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {message.images.map((img, i) => (
                <motion.button
                  key={i}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.1 }}
                  onClick={() => onImageClick?.(img)}
                  className="relative group/img overflow-hidden rounded-xl border border-glass-border"
                >
                  <img
                    src={img}
                    alt={`Attachment ${i + 1}`}
                    className="w-20 h-20 sm:w-24 sm:h-24 object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-[10px] font-semibold text-white">Preview</span>
                  </div>
                </motion.button>
              ))}
            </div>
          )}

          {/* Hover actions bar */}
          <AnimatePresence>
            {showActions && !isUser && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.9 }}
                transition={{ duration: 0.15 }}
                className={`absolute -bottom-4 flex gap-0.5 bg-surface-elevated/95 backdrop-blur-xl border border-glass-border rounded-full p-0.5 shadow-xl z-10 ${
                  isUser ? "left-2" : "right-2"
                }`}
              >
                <button
                  onClick={() => onReaction?.(reaction === "like" ? null : "like")}
                  className={`w-7 h-7 flex items-center justify-center rounded-full transition-all ${
                    reaction === "like"
                      ? "bg-primary/20 text-primary"
                      : "text-slate-500 hover:text-white hover:bg-white/[0.06]"
                  }`}
                  title="Like"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onReaction?.(reaction === "dislike" ? null : "dislike")}
                  className={`w-7 h-7 flex items-center justify-center rounded-full transition-all ${
                    reaction === "dislike"
                      ? "bg-danger/20 text-danger"
                      : "text-slate-500 hover:text-white hover:bg-white/[0.06]"
                  }`}
                  title="Dislike"
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(message.content);
                    onCopy?.();
                  }}
                  className="w-7 h-7 flex items-center justify-center rounded-full text-slate-500 hover:text-white hover:bg-white/[0.06] transition-all"
                  title="Copy message"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer: timestamp + reaction */}
        <div
          className={`flex items-center gap-2 mt-1.5 px-1 ${
            isUser ? "flex-row-reverse" : "flex-row"
          }`}
        >
          <button
            onClick={() => setShowFullTimestamp(!showFullTimestamp)}
            className="flex items-center gap-1 text-[9px] text-slate-600 hover:text-slate-400 transition-colors"
          >
            <Clock className="w-2.5 h-2.5" />
            {showFullTimestamp ? fullTimeStr : timeStr}
          </button>
          {reaction && (
            <span className="text-[10px]">
              {reaction === "like" ? "👍" : "👎"}
            </span>
          )}
          {!isUser && (
            <button
              onClick={() => {
                navigator.clipboard.writeText(message.content);
                onCopy?.();
              }}
              className="opacity-0 group-hover:opacity-100 transition-opacity text-[9px] text-slate-600 hover:text-slate-400"
              title="Copy message"
            >
              <Share2 className="w-2.5 h-2.5" />
            </button>
          )}
        </div>

        {/* Topic action card */}
        {actionInfo && !isUser && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.2 }}
            className={`mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r ${actionInfo.color} border`}
          >
            <actionInfo.icon className="w-3 h-3" />
            <span className="text-[11px] font-semibold">{actionInfo.label}</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

