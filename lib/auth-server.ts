/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * lib/auth-server.ts — JWT Helpers (server‑only)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Provides:
 *   - signToken(userId, email) → JWT string
 *   - verifyToken(token) → { userId, email } | null
 *   - setAuthCookie(response, token) → sets httpOnly cookie
 *   - clearAuthCookie(response) → clears the cookie
 *   - getAuthUser(request) → { userId, email } | null  (extracts + verifies)
 *
 * Cookie name:  pakhelper_token
 * Cookie flags: httpOnly, secure, sameSite=lax, path=/, maxAge=7d
 *
 * Environment:  JWT_SECRET must be set in .env.local
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import jwt from "jsonwebtoken";
import { NextResponse, NextRequest } from "next/server";

// ─── Typed payload ────────────────────────────────────────────────────────────

export interface JwtPayload {
  userId: string;
  email: string;
}

// ─── Config ───────────────────────────────────────────────────────────────────

const COOKIE_NAME = "pakhelper_token";
const COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      "JWT_SECRET environment variable is not set. " +
        "Add it to .env.local: JWT_SECRET=your-256-bit-secret"
    );
  }
  return secret;
}

// ─── Sign ─────────────────────────────────────────────────────────────────────

export function signToken(userId: string, email: string): string {
  return jwt.sign({ userId, email } satisfies JwtPayload, getSecret(), {
    expiresIn: "7d",
  });
}

// ─── Verify ───────────────────────────────────────────────────────────────────

export function verifyToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, getSecret()) as JwtPayload;
    if (typeof decoded.userId !== "string" || typeof decoded.email !== "string") {
      return null;
    }
    return { userId: decoded.userId, email: decoded.email };
  } catch {
    return null;
  }
}

// ─── Cookie helpers (NextResponse) ────────────────────────────────────────────

/**
 * Set the httpOnly JWT cookie on a NextResponse.
 */
export function setAuthCookie(
  response: NextResponse,
  token: string,
): NextResponse {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

/**
 * Clear the auth cookie (e.g. on logout).
 */
export function clearAuthCookie(response: NextResponse): NextResponse {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

// ─── Extract from incoming request ────────────────────────────────────────────

/**
 * Read the JWT from the httpOnly cookie, verify it, and return the payload.
 * Returns `null` if the cookie is missing or the token is invalid/expired.
 */
export function getAuthUser(request: NextRequest): JwtPayload | null {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}
