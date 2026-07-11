"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, ChevronDown, ChevronRight, Lightbulb, Sparkles } from "lucide-react";

interface ReasoningStep {
  icon?: string;
  title: string;
  content: string;
  status: "pending" | "active" | "complete";
}

interface ReasoningPanelProps {
  isActive: boolean;
  steps?: ReasoningStep[];
  onToggle?: () => void;
}

const DEFAULT_STEPS: ReasoningStep[] = [
  { icon: "🔍", title: "Analyzing your request", content: "Understanding the context and extracting key information from your message.", status: "active" },
  { icon: "📡", title: "Searching for information", content: "Querying knowledge base and web sources for the most relevant data.", status: "pending" },
  { icon: "🧠", title: "Processing & reasoning", content: "Cross-referencing multiple sources and formulating a comprehensive response.", status: "pending" },
  { icon: "✨", title: "Generating response", content: "Structuring the answer with proper formatting, code blocks, and actionable insights.", status: "pending" },
];

export default function ReasoningPanel({ isActive, steps = DEFAULT_STEPS, onToggle }: ReasoningPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (!isActive) return null;

  const activeIndex = steps.findIndex((s) => s.status === "active" || s.status === "pending");
  const activeStep = activeIndex >= 0 ? activeIndex : steps.length - 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="mx-3 mt-2"
    >
      <div className="glass-card-strong rounded-xl overflow-hidden border border-primary/10">
        {/* Header */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-white/[0.02] transition-colors"
        >
          <div className="flex items-center gap-2">
            <div className="relative">
              <Brain className="w-4 h-4 text-primary" />
              <motion.span
                animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="absolute -inset-1 rounded-full bg-primary/20"
              />
            </div>
            <span className="text-xs font-semibold text-white">AI Reasoning</span>
            <span className="text-[10px] text-text-tertiary">
              Step {activeStep + 1} of {steps.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <motion.span
              className="flex gap-0.5"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1, repeat: Infinity }}
            >
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-1 h-1 rounded-full bg-primary"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </motion.span>
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-text-tertiary" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
            )}
          </div>
        </button>

        {/* Steps */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: "auto" }}
              exit={{ height: 0 }}
              className="overflow-hidden"
            >
              <div className="px-3 pb-3 space-y-2">
                {steps.map((step, i) => {
                  const isActive = step.status === "active" || (i === activeStep && step.status !== "complete");
                  const isComplete = step.status === "complete" || i < activeStep;
                  const isPending = step.status === "pending" && i > activeStep;

                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{
                        opacity: 1,
                        x: 0,
                        scale: isActive ? 1.02 : 1,
                      }}
                      transition={{ delay: i * 0.1 }}
                      className={`flex gap-2.5 p-2 rounded-lg transition-all ${
                        isActive
                          ? "bg-primary/5 border border-primary/10"
                          : isComplete
                          ? "bg-emerald-500/5 border border-emerald-500/10"
                          : "opacity-40"
                      }`}
                    >
                      {/* Status indicator */}
                      <div className="flex flex-col items-center gap-1">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                            isComplete
                              ? "bg-emerald-500/20 text-emerald-400"
                              : isActive
                              ? "bg-primary/20 text-primary"
                              : "bg-slate-700/50 text-slate-500"
                          }`}
                        >
                          {isComplete ? (
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: "spring", stiffness: 300, damping: 20 }}
                            >
                              ✓
                            </motion.span>
                          ) : isActive ? (
                            <motion.span
                              animate={{ rotate: 360 }}
                              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                              className="text-[8px]"
                            >
                              ●
                            </motion.span>
                          ) : (
                            <span className="text-[8px]">{i + 1}</span>
                          )}
                        </div>
                        {i < steps.length - 1 && (
                          <div
                            className={`w-px h-4 ${
                              isComplete ? "bg-emerald-500/30" : "bg-slate-700/30"
                            }`}
                          />
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {step.icon && <span className="text-[10px]">{step.icon}</span>}
                          <span
                            className={`text-[11px] font-semibold ${
                              isComplete
                                ? "text-emerald-400"
                                : isActive
                                ? "text-white"
                                : "text-slate-500"
                            }`}
                          >
                            {step.title}
                          </span>
                          {isComplete && (
                            <Sparkles className="w-2.5 h-2.5 text-emerald-400" />
                          )}
                        </div>
                        {isActive && (
                          <motion.p
                            initial={{ opacity: 0, y: 2 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-[10px] text-text-tertiary mt-0.5 leading-relaxed"
                          >
                            {step.content}
                          </motion.p>
                        )}
                      </div>
                    </motion.div>
                  );
                })}

                {/* Quick tip */}
                <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-500/5 border border-amber-500/10 mt-2">
                  <Lightbulb className="w-3 h-3 text-amber-400 mt-0.5 shrink-0" />
                  <p className="text-[10px] text-amber-300/80 leading-relaxed">
                    I'm processing your request. This usually takes a few seconds.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
