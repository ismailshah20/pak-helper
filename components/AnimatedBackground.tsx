"use client";

import { useEffect, useRef, useState } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────

const PARTICLE_COUNT = 80;
const PARTICLE_MAX_SIZE = 2;
const STREAK_COUNT = 4;
const BLOB_COUNT = 3;
const CIRCLE_COUNT = 4;

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  opacity: number;
  life: number;
  maxLife: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED BACKGROUND
// ═══════════════════════════════════════════════════════════════════════════════

export function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5, ix: 0.5, iy: 0.5 });
  const scrollRef = useRef(0);
  const frameRef = useRef<number>(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  // ── Detect reduced motion ────────────────────────────────────────────────
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // ── Mouse tracking (throttled via rAF) ──────────────────────────────────
  useEffect(() => {
    if (reducedMotion) return;
    const handleMouse = (e: MouseEvent) => {
      mouseRef.current.ix = e.clientX / window.innerWidth;
      mouseRef.current.iy = e.clientY / window.innerHeight;
    };
    window.addEventListener("mousemove", handleMouse, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouse);
  }, [reducedMotion]);

  // ── Scroll tracking for parallax ─────────────────────────────────────────
  useEffect(() => {
    if (reducedMotion) return;
    const handleScroll = () => {
      scrollRef.current = window.scrollY;
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [reducedMotion]);

  // ── Particle system ──────────────────────────────────────────────────────
  useEffect(() => {
    if (reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true, willReadFrequently: false });
    if (!ctx) return;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", resize, { passive: true });

    // Init particles
    const particles: Particle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push(createParticle(w, h, true));
    }
  // Animation loop
    let prevTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min((now - prevTime) / 16.67, 3);
      prevTime = now;
      // Smooth mouse interpolation
      mouseRef.current.x += (mouseRef.current.ix - mouseRef.current.x) * 0.06;
      mouseRef.current.y += (mouseRef.current.iy - mouseRef.current.y) * 0.06;

      ctx.clearRect(0, 0, w, h);

      // Draw connection lines (only within maxDist, early break)
      const maxDistSq = 120 * 120;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const distSq = dx * dx + dy * dy;
          if (distSq < maxDistSq) {
            const alpha = (1 - distSq / maxDistSq) * 0.1;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(124, 158, 237, ${alpha})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      // Update & draw particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.speedX * dt;
        p.y += p.speedY * dt;
        p.life += dt;

        if (p.life > p.maxLife || p.x < -50 || p.x > w + 50 || p.y < -50 || p.y > h + 50) {
          particles[i] = createParticle(w, h, false);
          continue;
        }

        const lifeRatio = p.life / p.maxLife;
        const fadeIn = Math.min(lifeRatio * 2, 1);
        const fadeOut = Math.max(1 - (lifeRatio - 0.7) / 0.3, 0);
        const opacity = p.opacity * fadeIn * fadeOut;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${opacity * 0.5})`;
        ctx.fill();

        // Glow
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(124, 58, 237, ${opacity * 0.06})`;
        ctx.fill();
      }

      frameRef.current = requestAnimationFrame(animate);
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [reducedMotion]);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
      {/* ── Layer 1: Deep ambient aurora ─────────────────────────────── */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#05070A] via-[#070B18] to-[#05070A]" />

      {/* ── Layer 2: Aurora mesh gradients ──────────────────────────── */}
      <ParallaxLayer speed={0.03} scrollRef={scrollRef}>
        <AuroraMesh reducedMotion={reducedMotion} />
      </ParallaxLayer>

      {/* ── Layer 3: Animated blobs ─────────────────────────────────── */}
      <ParallaxLayer speed={0.05} scrollRef={scrollRef}>
        <BlobLayer reducedMotion={reducedMotion} />
      </ParallaxLayer>

      {/* ── Layer 4: AI grid ────────────────────────────────────────── */}
      <ParallaxLayer speed={-0.02} scrollRef={scrollRef}>
        <AIGrid reducedMotion={reducedMotion} />
      </ParallaxLayer>

      {/* ── Layer 5: Floating circles / rings ────────────────────────── */}
      <FloatingCircles reducedMotion={reducedMotion} />

      {/* ── Layer 6: Glowing light streaks ───────────────────────────── */}
      <LightStreaks reducedMotion={reducedMotion} mouseRef={mouseRef} />

      {/* ── Layer 7: Glass reflection sheen ──────────────────────────── */}
      <GlassReflection />

      {/* ── Layer 8: Canvas particles (performance-optimized) ────────── */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ willChange: "transform" }}
      />

      {/* ── Layer 9: Static noise texture (SVG) ─────────────────────── */}
      <NoiseOverlay />

      {/* ── Layer 10: Vignette ──────────────────────────────────────── */}
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse at center, transparent 50%, rgba(5,7,10,0.4) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PARALLAX LAYER
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Wraps a layer with scroll-based parallax offset
 */
function ParallaxLayer({
  children,
  speed,
  scrollRef,
}: {
  children: React.ReactNode;
  speed: number;
  scrollRef: React.RefObject<number>;
}) {
  const elRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    let frame: number;

    const update = () => {
      if (el) {
        const y = (scrollRef.current ?? 0) * speed;
        el.style.transform = `translateY(${y}px)`;
      }
      frame = requestAnimationFrame(update);
    };

    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [speed, scrollRef]);

  return (
    <div ref={elRef} className="absolute inset-0" style={{ willChange: "transform" }}>
      {children}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// LAYER COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Aurora mesh — large flowing color fields that drift slowly
 */
function AuroraMesh({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <>
      {/* Primary violet aurora */}
      <div
        className="absolute -top-[30%] -left-[10%] w-[120%] h-[80%] rounded-full"
        style={{
          background:
            "radial-gradient(ellipse at 30% 50%, rgba(124,58,237,0.12) 0%, rgba(45,212,191,0.05) 30%, transparent 60%)",
          filter: "blur(80px)",
          transformOrigin: "center",
          willChange: "transform, opacity",
          animation: reducedMotion ? "none" : "auroraDrift 25s ease-in-out infinite",
        }}
      />
      {/* Secondary indigo aurora */}
      <div
        className="absolute -bottom-[20%] -right-[10%] w-[100%] h-[70%] rounded-full"
        style={{
          background:
            "radial-gradient(ellipse at 70% 50%, rgba(99,102,241,0.1) 0%, rgba(20,184,166,0.04) 35%, transparent 60%)",
          filter: "blur(100px)",
          transformOrigin: "center",
          willChange: "transform, opacity",
          animation: reducedMotion ? "none" : "auroraDrift 30s ease-in-out -7s infinite",
        }}
      />
      {/* Tertiary subtle indigo aurora */}
      <div
        className="absolute top-[20%] left-[40%] w-[80%] h-[60%] rounded-full opacity-60"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(139,92,246,0.06) 0%, rgba(59,130,246,0.03) 40%, transparent 60%)",
          filter: "blur(120px)",
          transformOrigin: "center",
          willChange: "transform, opacity",
          animation: reducedMotion ? "none" : "auroraDrift 22s ease-in-out -14s infinite",
        }}
      />
    </>
  );
}

/**
 * Animated blobs — morphing organic shapes
 */
function BlobLayer({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {Array.from({ length: BLOB_COUNT }).map((_, i) => {
        const size = 200 + i * 100;
        const positions = [
          { top: "15%", left: "10%" },
          { top: "60%", left: "70%" },
          { top: "80%", left: "20%" },
        ];
        const delays = [0, -3, -6];
        const colors = [
          "rgba(124,58,237,0.04)",
          "rgba(99,102,241,0.03)",
          "rgba(45,212,191,0.03)",
        ];

        return (
          <div
            key={i}
            className="absolute"
            style={{
              top: positions[i]?.top ?? "50%",
              left: positions[i]?.left ?? "50%",
              width: size,
              height: size,
              borderRadius: "40% 60% 70% 30% / 40% 50% 60% 50%",
              background: colors[i],
              filter: "blur(40px)",
              willChange: "transform, border-radius",
              animation: reducedMotion
                ? "none"
                : `blobMorph ${12 + i * 3}s ease-in-out ${delays[i]}s infinite`,
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * AI grid — animated grid with subtle glowing lines
 */
function AIGrid({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div
      className="absolute inset-0 opacity-[0.015]"
      style={{
        backgroundImage: `
          linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
        `,
        backgroundSize: "64px 64px",
        willChange: "transform",
        animation: reducedMotion ? "none" : "gridShift 60s linear infinite",
      }}
    />
  );
}

/**
 * Floating circles — orbiting ring elements with glow
 */
function FloatingCircles({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {Array.from({ length: CIRCLE_COUNT }).map((_, i) => {
        const size = 40 + i * 30;
        const top = 10 + i * 18;
        const left = 5 + i * 20;
        const delay = i * 1.2;
        const duration = 8 + i * 2;

        return (
          <div
            key={i}
            className="absolute rounded-full"
            style={{
              top: `${top % 100}%`,
              left: `${left % 100}%`,
              width: size,
              height: size,
              border: "1px solid rgba(124,58,237,0.08)",
              background: "rgba(124,58,237,0.02)",
              boxShadow: "inset 0 0 20px rgba(124,58,237,0.03)",
              willChange: "transform",
              animation: reducedMotion
                ? "none"
                : `circleFloat ${duration}s ease-in-out ${delay}s infinite`,
            }}
          />
        );
      })}

      {/* Tiny floating dots */}
      {Array.from({ length: 12 }).map((_, i) => {
        const size = 2 + (i % 3);
        const top = (i * 8.3) % 100;
        const left = (i * 7.7 + 10) % 100;
        const delay = i * 0.7;
        const duration = 5 + (i % 5) * 2;

        return (
          <div
            key={`dot-${i}`}
            className="absolute rounded-full bg-primary/20"
            style={{
              top: `${top}%`,
              left: `${left}%`,
              width: size,
              height: size,
              willChange: "transform, opacity",
              animation: reducedMotion
                ? "none"
                : `dotFloat ${duration}s ease-in-out ${delay}s infinite`,
              opacity: 0,
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * Light streaks — glowing lines that slowly drift across the screen
 * Uses a wrapper div for keyframe animation and inner div for mouse reactivity
 */
function LightStreaks({
  reducedMotion,
  mouseRef,
}: {
  reducedMotion: boolean;
  mouseRef: React.RefObject<{ x: number; y: number }>;
}) {
  const streakRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion || !streakRef.current) return;
    const el = streakRef.current;
    let frame: number;

    const animate = () => {
      if (!el) return;
      const mx = (mouseRef.current?.x ?? 0.5) - 0.5;
      const my = (mouseRef.current?.y ?? 0.5) - 0.5;
      el.style.setProperty("--mx", `${mx * 15}px`);
      el.style.setProperty("--my", `${my * 15}px`);
      frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, mouseRef]);

  if (reducedMotion) return null;

  return (
    <div ref={streakRef} className="absolute inset-0 overflow-hidden opacity-30">
      {Array.from({ length: STREAK_COUNT }).map((_, i) => {
        const top = 10 + i * 20;
        const left = -5 + i * 15;
        const delay = i * 4;
        const duration = 12 + i * 3;
        const width = 100 + i * 50;
        const isVertical = i % 2 === 0;

        return (
          <div
            key={i}
            className="absolute"
            style={{
              top: `${top % 100}%`,
              left: `${left % 100}%`,
              transform: `translate(var(--mx, 0px), var(--my, 0px))`,
              willChange: "transform",
            }}
          >
            <div
              className="h-full w-full"
              style={{
                width: isVertical ? 1 : width,
                height: isVertical ? width : 1,
                background: isVertical
                  ? `linear-gradient(to bottom, transparent, rgba(124,58,237,0.08), rgba(45,212,191,0.05), transparent)`
                  : `linear-gradient(to right, transparent, rgba(124,58,237,0.08), rgba(45,212,191,0.05), transparent)`,
                filter: "blur(1px)",
                willChange: "transform",
                animation: `lightStreak ${duration}s ease-in-out ${delay}s infinite`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Glass reflection — subtle animated sheen across the screen
 */
function GlassReflection() {
  return (
    <div
      className="absolute inset-0 opacity-[0.015]"
      style={{
        background:
          "linear-gradient(135deg, transparent 30%, rgba(255,255,255,0.03) 45%, rgba(255,255,255,0.05) 50%, rgba(255,255,255,0.03) 55%, transparent 70%)",
        backgroundSize: "200% 200%",
        willChange: "background-position",
        animation: "glassSheen 12s ease-in-out infinite",
        pointerEvents: "none",
      }}
    />
  );
}

/**
 * Static noise texture — SVG-based grain overlay (no animation for performance)
 */
function NoiseOverlay() {
  return (
    <div className="absolute inset-0 opacity-[0.012] mix-blend-overlay pointer-events-none">
      <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <filter id="noise">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.65"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.08" />
          </feComponentTransfer>
        </filter>
        <rect width="100%" height="100%" filter="url(#noise)" opacity="0.5" />
      </svg>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function createParticle(w: number, h: number, randomY: boolean): Particle {
  return {
    x: Math.random() * w,
    y: randomY ? Math.random() * h : -10,
    size: Math.random() * PARTICLE_MAX_SIZE + 0.3,
    speedX: (Math.random() - 0.5) * 0.3,
    speedY: -(Math.random() * 0.4 + 0.1),
    opacity: Math.random() * 0.5 + 0.3,
    life: 0,
    maxLife: 300 + Math.random() * 400,
  };
}
