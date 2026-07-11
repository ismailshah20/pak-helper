/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Toast Provider — Container Component
 *
 * Renders all active toasts in a fixed overlay. Mounted once in the root layout.
 * Handles dismiss, AnimatePresence for enter/exit animations, and stacking.
 * ═══════════════════════════════════════════════════════════════════════════════
 */

"use client";

import { AnimatePresence } from "framer-motion";
import { ToastProvider as ToastStoreProvider, useToast } from "@/lib/toast";
import { ToastItem } from "./Toast";

// ─── Toast Container (renders toasts) ───────────────────────────────────────

function ToastContainer() {
  const { toasts, dismiss } = useToast();

  return (
    <div
      className="fixed top-4 right-4 z-[100] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none"
      aria-live="polite"
      aria-label="Notifications"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastItem toast={toast} onDismiss={dismiss} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ─── Combined Provider (store + container) ───────────────────────────────────

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <ToastStoreProvider>
      {children}
      <ToastContainer />
    </ToastStoreProvider>
  );
}

// Re-export the hook for convenience
export { useToast } from "@/lib/toast";
