/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Toast Notification System
 *
 * A lightweight, context-based toast store that allows any component to
 * trigger premium toast notifications with success, error, warning, info,
 * and loading variants.
 * ═══════════════════════════════════════════════════════════════════════════════
 */

"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";

// ─── Types ───────────────────────────────────────────────────────────────────

export type ToastVariant = "success" | "error" | "warning" | "info" | "loading";

export interface Toast {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  /** Auto-dismiss duration in ms. Set to 0 to keep until manually dismissed. */
  duration?: number;
  /** Optional action button */
  action?: {
    label: string;
    onClick: () => void;
  };
  /** Timestamp for ordering */
  createdAt: number;
}

export interface ToastOptions {
  title: string;
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastContextValue {
  toasts: Toast[];
  toast: (variant: ToastVariant, options: ToastOptions) => string;
  dismiss: (id: string) => void;
  success: (options: ToastOptions) => string;
  error: (options: ToastOptions) => string;
  warning: (options: ToastOptions) => string;
  info: (options: ToastOptions) => string;
  loading: (options: ToastOptions) => string;
}

// ─── Context ─────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}

// ─── Provider ────────────────────────────────────────────────────────────────

const DEFAULT_DURATION = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counterRef = useRef(0);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (variant: ToastVariant, options: ToastOptions): string => {
      const id = `toast-${++counterRef.current}-${Date.now()}`;
      const duration = options.duration ?? DEFAULT_DURATION;

      const toast: Toast = {
        id,
        variant,
        title: options.title,
        description: options.description,
        duration: duration > 0 ? duration : undefined,
        action: options.action,
        createdAt: Date.now(),
      };

      setToasts((prev) => [...prev, toast]);

      // Auto-dismiss
      if (duration > 0) {
        setTimeout(() => {
          dismiss(id);
        }, duration);
      }

      return id;
    },
    [dismiss],
  );

  const toast = useCallback(
    (variant: ToastVariant, options: ToastOptions) => addToast(variant, options),
    [addToast],
  );

  const success = useCallback(
    (options: ToastOptions) => addToast("success", options),
    [addToast],
  );
  const error = useCallback(
    (options: ToastOptions) => addToast("error", options),
    [addToast],
  );
  const warning = useCallback(
    (options: ToastOptions) => addToast("warning", options),
    [addToast],
  );
  const info = useCallback(
    (options: ToastOptions) => addToast("info", options),
    [addToast],
  );
  const loading = useCallback(
    (options: ToastOptions) => addToast("loading", { ...options, duration: 0 }),
    [addToast],
  );

  return (
    <ToastContext.Provider
      value={{ toasts, toast, dismiss, success, error, warning, info, loading }}
    >
      {children}
    </ToastContext.Provider>
  );
}
