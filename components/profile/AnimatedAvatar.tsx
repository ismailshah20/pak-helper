"use client";

import { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Camera, CheckCircle2, Sparkles } from "lucide-react";

interface AnimatedAvatarProps {
  photo?: string;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  editable?: boolean;
  onPhotoChange?: (photo: string) => void;
  showStatus?: boolean;
  status?: "online" | "verified";
}

const SIZE_MAP = {
  sm: "w-16 h-16 text-xl",
  md: "w-20 h-20 text-2xl",
  lg: "w-28 h-28 text-3xl",
  xl: "w-36 h-36 text-4xl",
};

const RING_SIZE_MAP = {
  sm: "w-20 h-20",
  md: "w-24 h-24",
  lg: "w-32 h-32",
  xl: "w-40 h-40",
};

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "?";
}

export default function AnimatedAvatar({
  photo,
  name,
  size = "lg",
  editable = false,
  onPhotoChange,
  showStatus = true,
  status = "verified",
}: AnimatedAvatarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sizeClass = SIZE_MAP[size];
  const ringSize = RING_SIZE_MAP[size];

  // Magnetic effect
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      setMousePos({
        x: (e.clientX - centerX) / (rect.width / 2),
        y: (e.clientY - centerY) / (rect.height / 2),
      });
    };

    const handleMouseLeave = () => {
      setMousePos({ x: 0, y: 0 });
      setIsHovered(false);
    };

    const handleMouseEnter = () => setIsHovered(true);

    el.addEventListener("mousemove", handleMouseMove);
    el.addEventListener("mouseleave", handleMouseLeave);
    el.addEventListener("mouseenter", handleMouseEnter);

    return () => {
      el.removeEventListener("mousemove", handleMouseMove);
      el.removeEventListener("mouseleave", handleMouseLeave);
      el.removeEventListener("mouseenter", handleMouseEnter);
    };
  }, []);

  const handlePhotoUpload = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result && typeof ev.target.result === "string") {
          onPhotoChange?.(ev.target.result);
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center justify-center"
      style={{ perspective: "200px" }}
    >
      {/* Glow ring */}
      <motion.div
        className={`absolute ${ringSize} rounded-full pointer-events-none`}
        animate={{
          scale: isHovered ? 1.15 : 1,
          opacity: isHovered ? 0.8 : 0.4,
        }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        style={{
          background: `radial-gradient(circle at ${50 + mousePos.x * 20}% ${50 + mousePos.y * 20}%, rgba(124,58,237,0.25), rgba(45,212,191,0.1), transparent 70%)`,
          filter: "blur(20px)",
        }}
      />

      {/* Outer ring */}
      <motion.div
        className={`absolute ${ringSize} rounded-full border pointer-events-none`}
        animate={{
          rotate: isHovered ? 180 : 0,
          scale: isHovered ? 1.05 : 1,
          borderColor: isHovered
            ? "rgba(124,58,237,0.5)"
            : "rgba(124,58,237,0.15)",
        }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        style={{
          background: `conic-gradient(from ${mousePos.x * 45}deg, rgba(124,58,237,0.15), rgba(45,212,191,0.1), rgba(99,102,241,0.15), rgba(124,58,237,0.15))`,
        }}
      />

      {/* Avatar container */}
      <motion.div
        className={`relative ${sizeClass} rounded-2xl overflow-hidden flex items-center justify-center z-10 cursor-pointer`}
        animate={{
          x: mousePos.x * 8,
          y: mousePos.y * 8,
          rotateX: -mousePos.y * 6,
          rotateY: mousePos.x * 6,
          scale: isHovered ? 1.03 : 1,
        }}
        transition={{ type: "spring", stiffness: 300, damping: 25, mass: 0.5 }}
        onClick={editable ? handlePhotoUpload : undefined}
      >
        {photo ? (
          <img
            src={photo}
            alt={name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary via-primary/80 to-accent flex items-center justify-center">
            <span className="font-black text-white drop-shadow-lg">
              {initials(name)}
            </span>
          </div>
        )}

        {/* Hover overlay */}
        {editable && (
          <motion.div
            className="absolute inset-0 bg-black/50 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: isHovered ? 1 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <Camera className="w-6 h-6 text-white drop-shadow-lg" />
          </motion.div>
        )}

        {/* Floating sparkles */}
        {!editable && isHovered && (
          <>
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute text-white/80"
                initial={{ opacity: 0, scale: 0 }}
                animate={{
                  opacity: [0, 1, 0],
                  scale: [0, 1, 0],
                  x: [0, (i - 1) * 30],
                  y: [0, -20 - i * 10],
                }}
                transition={{ duration: 1, delay: i * 0.15, ease: "easeOut" }}
              >
                <Sparkles className="w-3 h-3" />
              </motion.div>
            ))}
          </>
        )}
      </motion.div>

      {/* Status indicator */}
      {showStatus && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.3 }}
          className={`absolute -bottom-1 -right-1 z-20 ${
            size === "sm" ? "w-5 h-5" : size === "md" ? "w-6 h-6" : "w-7 h-7"
          }`}
        >
          <div
            className={`w-full h-full rounded-full ${
              status === "verified"
                ? "bg-gradient-to-br from-emerald-400 to-teal-400"
                : "bg-emerald-400"
            } border-2 border-background flex items-center justify-center shadow-lg shadow-emerald-500/30`}
          >
            {status === "verified" ? (
              <CheckCircle2
                className={`${size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5"} text-white`}
              />
            ) : (
              <span className={`${size === "sm" ? "w-2 h-2" : "w-2.5 h-2.5"} bg-white rounded-full animate-pulse`} />
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
