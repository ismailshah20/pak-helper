import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#05070A",
        surface: "#090B14",
        "surface-elevated": "#0E1322",
        card: "#141A2E",
        "card-hover": "#1A2140",
        primary: "#7C3AED",
        "primary-hover": "#8B5CF6",
        "primary-subtle": "rgba(124, 58, 237, 0.12)",
        "primary-glow": "rgba(124, 58, 237, 0.25)",
        accent: "#2DD4BF",
        "accent-hover": "#5EEAD4",
        "accent-subtle": "rgba(45, 212, 191, 0.12)",
        success: "#34D399",
        warning: "#FBBF24",
        danger: "#F87171",
        "text-secondary": "#8892B5",
        "text-tertiary": "#556080",
        "text-quaternary": "#3D4A6B",
        border: "rgba(255, 255, 255, 0.05)",
        "border-hover": "rgba(255, 255, 255, 0.1)",
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      fontSize: {
        hero: ["clamp(2.25rem, 5vw, 4rem)", { lineHeight: "1.05", fontWeight: "800", letterSpacing: "-0.04em" }],
        heading: ["clamp(1.5rem, 3vw, 2.5rem)", { lineHeight: "1.1", fontWeight: "700", letterSpacing: "-0.03em" }],
        "sub-heading": ["clamp(1.125rem, 1.8vw, 1.5rem)", { lineHeight: "1.25", fontWeight: "600", letterSpacing: "-0.02em" }],
        body: ["1rem", { lineHeight: "1.7", letterSpacing: "-0.01em" }],
        caption: ["0.875rem", { lineHeight: "1.5", letterSpacing: "-0.005em" }],
        micro: ["0.75rem", { lineHeight: "1.4", letterSpacing: "0.02em" }],
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "14px",
        xl: "18px",
        "2xl": "22px",
        "3xl": "28px",
      },
      boxShadow: {
        "premium-sm": "0 1px 2px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.02)",
        "premium": "0 4px 16px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.03)",
        "premium-lg": "0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04)",
        "premium-xl": "0 16px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.05)",
        "glow": "0 0 30px rgba(124,58,237,0.15), 0 0 60px rgba(124,58,237,0.05)",
        "glow-lg": "0 0 60px rgba(124,58,237,0.2), 0 0 120px rgba(124,58,237,0.08)",
        "glow-accent": "0 0 30px rgba(45,212,191,0.15), 0 0 60px rgba(45,212,191,0.05)",
        "inner-glow": "inset 0 1px 0 rgba(255,255,255,0.05)",
        /* Legacy aliases — keep for backward compat until pages are redesigned */
        "glow-teal": "0 0 30px rgba(45,212,191,0.15), 0 0 60px rgba(45,212,191,0.05)",
        "glow-teal-lg": "0 0 60px rgba(45,212,191,0.2), 0 0 120px rgba(45,212,191,0.08)",
      },
      animation: {
        "fade-up": "fadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "fade-down": "fadeDown 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "scale-in": "scaleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-up": "slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-down": "slideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-left": "slideLeft 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-right": "slideRight 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "glow": "glow 3s ease-in-out infinite",
        "float": "float 7s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite",
        "float-slow": "float 10s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite",
        "pulse-soft": "pulseSoft 2.5s ease-in-out infinite",
        "shimmer": "shimmer 2.5s linear infinite",
        "gradient-shift": "gradientShift 8s ease infinite",
        "spin-slow": "spin 4s linear infinite",
        "sidebar-item": "sidebarItem 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "indicator-bounce": "indicatorBounce 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
        "breathing-glow": "breathingGlow 4s ease-in-out infinite",
        "orb-drift": "orbDrift 20s ease-in-out infinite",
        "glass-shimmer": "glassShimmer 6s ease-in-out infinite",
      },
      keyframes: {
        fadeUp: {
          from: { opacity: "0", transform: "translateY(20px) scale(0.98)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        fadeDown: {
          from: { opacity: "0", transform: "translateY(-16px) scale(0.98)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        scaleIn: {
          from: { opacity: "0", transform: "scale(0.92)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        slideUp: {
          from: { opacity: "0", transform: "translateY(24px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        slideDown: {
          from: { opacity: "0", transform: "translateY(-12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        slideLeft: {
          from: { opacity: "0", transform: "translateX(16px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        slideRight: {
          from: { opacity: "0", transform: "translateX(-16px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        glow: {
          "0%, 100%": { boxShadow: "0 0 20px rgba(124, 58, 237, 0.08)" },
          "50%": { boxShadow: "0 0 40px rgba(124, 58, 237, 0.16)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px) rotate(0deg)" },
          "33%": { transform: "translateY(-10px) rotate(0.5deg)" },
          "66%": { transform: "translateY(-5px) rotate(-0.5deg)" },
        },
        pulseSoft: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.7" },
          "50%": { transform: "scale(1.05)", opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
        gradientShift: {
          "0%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" },
        },
        sidebarItem: {
          from: { opacity: "0", transform: "translateX(-12px) scale(0.96)" },
          to: { opacity: "1", transform: "translateX(0) scale(1)" },
        },
        indicatorBounce: {
          from: { transform: "scaleX(0.7) scaleY(0.7)", opacity: "0" },
          to: { transform: "scaleX(1) scaleY(1)", opacity: "1" },
        },
        breathingGlow: {
          "0%, 100%": { opacity: "0.3", transform: "scale(1)" },
          "50%": { opacity: "0.6", transform: "scale(1.05)" },
        },
        orbDrift: {
          "0%, 100%": { transform: "translate(0, 0) rotate(0deg)" },
          "25%": { transform: "translate(30px, -20px) rotate(90deg)" },
          "50%": { transform: "translate(-20px, 30px) rotate(180deg)" },
          "75%": { transform: "translate(20px, -10px) rotate(270deg)" },
        },
        glassShimmer: {
          "0%, 100%": { opacity: "0", transform: "translateX(-100%)" },
          "50%": { opacity: "1", transform: "translateX(100%)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
