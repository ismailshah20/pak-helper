/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * lib/use-auth-guard.ts — Client-side auth guard hook
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Usage in any protected client component:
 *
 *   "use client";
 *   import { useAuthGuard } from "@/lib/use-auth-guard";
 *
 *   export default function ProtectedPage() {
 *     const { isChecking, user } = useAuthGuard();
 *     if (isChecking) return <LoadingSpinner />;
 *     return <YourContent />;
 *   }
 *
 * The hook immediately calls GET /api/auth/me. If the response is 401
 * (missing or invalid JWT), it redirects to /login via window.location.replace.
 * While the check is in-flight, `isChecking` is true so you can show a spinner.
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { useEffect, useState } from "react";

export interface AuthUser {
  id: string;
  email: string;
}

interface AuthGuardState {
  isChecking: boolean;
  user: AuthUser | null;
}

export function useAuthGuard(): AuthGuardState {
  const [state, setState] = useState<AuthGuardState>({
    isChecking: true,
    user: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
        });

        if (cancelled) return;

        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setState({ isChecking: false, user: data.user });
            return;
          }
        }

        // Not authenticated — redirect to login
        window.location.replace("/login");
      } catch {
        // Network error — redirect to login silently
        if (!cancelled) {
          window.location.replace("/login");
        }
      }
    }

    check();

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
