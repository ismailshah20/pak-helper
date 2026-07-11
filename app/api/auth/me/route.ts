/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * GET /api/auth/me
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Lightweight auth check — returns the current user's id and email if a valid
 * JWT is present in the httpOnly cookie, or 401 if missing/invalid.
 *
 * This is intended for client-side auth guards (useAuthGuard hook) to quickly
 * verify the session without loading full profile data from the database.
 *
 * Response (200):
 *   { "authenticated": true, "user": { "id": "...", "email": "..." } }
 *
 * Response (401):
 *   { "authenticated": false, "message": "Authentication required." }
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limiter";

export async function GET(req: NextRequest) {
  // Rate limit: 20 requests per minute per IP (lightweight JWT check)
  const rateLimitResponse = checkRateLimit(req, 20);
  if (rateLimitResponse) return rateLimitResponse;

  const auth = getAuthUser(req);

  if (!auth) {
    return NextResponse.json(
      { authenticated: false, message: "Authentication required." },
      { status: 401 },
    );
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: auth.userId,
      email: auth.email,
    },
  });
}
