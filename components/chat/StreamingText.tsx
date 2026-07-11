"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";

interface StreamingTextProps {
  content: string;
  speed?: number;
  onComplete?: () => void;
}

export default function StreamingText({ content, speed = 18, onComplete }: StreamingTextProps) {
  const [displayedLength, setDisplayedLength] = useState(0);
  const [showCursor, setShowCursor] = useState(true);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!content) return;

    const words = content.split(" ");
    let wordIndex = 0;
    let charIndex = 0;
    let interval: NodeJS.Timeout;

    const streamNext = () => {
      if (wordIndex >= words.length) {
        setDisplayedLength(content.length);
        completedRef.current = true;
        onComplete?.();
        return;
      }

      // Stream word by word with variable timing
      const currentWord = words[wordIndex];
      const isNewline = currentWord.includes("\n");
      const delay = isNewline ? speed * 3 : speed + Math.random() * 8;

      charIndex += currentWord.length + 1;
      setDisplayedLength(Math.min(charIndex, content.length));
      wordIndex++;

      interval = setTimeout(streamNext, delay);
    };

    // Start after a small pause
    const startTimeout = setTimeout(streamNext, 300);

    return () => {
      clearTimeout(startTimeout);
      clearTimeout(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, speed]);

  // Blinking cursor
  useEffect(() => {
    const cursorInterval = setInterval(() => {
      setShowCursor((prev) => !prev);
    }, 530);
    return () => clearInterval(cursorInterval);
  }, []);

  if (!content) return null;

  const isComplete = displayedLength >= content.length;
  const displayText = content.slice(0, displayedLength);

  return (
    <span className="streaming-text relative">
      {displayText.split("\n").map((line, i, arr) => (
        <span key={i}>
          {line}
          {i < arr.length - 1 && <br />}
        </span>
      ))}
      {!isComplete && (
        <motion.span
          className="inline-block w-[2px] h-[1em] bg-teal-400 ml-[1px] align-middle"
          animate={{ opacity: showCursor ? 1 : 0 }}
          transition={{ duration: 0.1 }}
        />
      )}
    </span>
  );
}
