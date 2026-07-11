"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff } from "lucide-react";

interface VoiceWaveformProps {
  isListening: boolean;
  onToggle: () => void;
  disabled?: boolean;
  audioLevel?: number;
}

export default function VoiceWaveform({ isListening, onToggle, disabled, audioLevel = 0.5 }: VoiceWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const animationRef = useRef<number>(0);
  const barsRef = useRef<number[]>(Array.from({ length: 32 }, () => 0));

  // Animated waveform bars
  useEffect(() => {
    if (!isListening) {
      // Decay bars when not listening
      const decay = setInterval(() => {
        barsRef.current = barsRef.current.map((b) => Math.max(0, b - 0.05));
      }, 50);
      return () => clearInterval(decay);
    }

    const animate = () => {
      barsRef.current = barsRef.current.map(() =>
        0.1 + Math.random() * 0.9 * audioLevel
      );
      animationRef.current = requestAnimationFrame(animate);
    };
    animationRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationRef.current);
  }, [isListening, audioLevel]);

  // Canvas rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    const render = () => {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const bars = barsRef.current;
      const barWidth = canvas.width / bars.length - 1;
      const centerY = canvas.height / 2;

      bars.forEach((value, i) => {
        const x = i * (barWidth + 1);
        const height = value * canvas.height * 0.8;
        const y = centerY - height / 2;

        // Gradient color
        const gradient = ctx.createLinearGradient(x, y, x, y + height);
        if (isListening) {
          gradient.addColorStop(0, "rgba(45, 212, 191, 0.9)");
          gradient.addColorStop(0.5, "rgba(52, 211, 153, 0.7)");
          gradient.addColorStop(1, "rgba(45, 212, 191, 0.4)");
        } else {
          gradient.addColorStop(0, "rgba(148, 163, 184, 0.3)");
          gradient.addColorStop(1, "rgba(148, 163, 184, 0.1)");
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, height, [barWidth / 2, barWidth / 2, barWidth / 2, barWidth / 2]);
        ctx.fill();
      });

      animationRef.current = requestAnimationFrame(render);
    };
    animationRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationRef.current);
  }, [isListening]);

  return (
    <div className="relative flex items-center gap-2">
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={onToggle}
        disabled={disabled}
        className={`relative w-10 h-10 flex items-center justify-center rounded-xl transition-all ${
          isListening
            ? "bg-rose-500/15 text-rose-400 shadow-lg shadow-rose-500/20 ring-2 ring-rose-500/30"
            : "text-slate-400 hover:text-teal-400 hover:bg-teal-500/10"
        } disabled:opacity-30`}
        title={isListening ? "Stop recording" : "Voice input"}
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

        {/* Recording pulse ring */}
        <AnimatePresence>
          {isListening && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0.8 }}
              animate={{ scale: 2.2, opacity: 0 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 1.2, repeat: Infinity }}
              className="absolute inset-0 rounded-full bg-rose-400/20 pointer-events-none"
            />
          )}
        </AnimatePresence>
      </motion.button>

      {/* Waveform canvas */}
      <div className={`transition-all duration-500 overflow-hidden ${isListening ? "w-24 opacity-100" : "w-0 opacity-0"}`}>
        <canvas
          ref={canvasRef}
          width={96}
          height={32}
          className="h-8"
        />
      </div>

      {/* Recording label */}
      <AnimatePresence>
        {isListening && (
          <motion.span
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            className="text-[10px] font-semibold text-rose-400 whitespace-nowrap"
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-400 mr-1 animate-pulse" />
            Recording
          </motion.span>
        )}
      </AnimatePresence>

      {/* Error tooltip */}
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
