/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/auth/signup
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Accepts:
 *   { "email": "...", "password": "...", "name": "..." }
 *
 * Validates input, hashes password with bcryptjs, creates a User row via
 * Prisma, signs a JWT, and returns it in an httpOnly cookie.
 *
 * Response (201):
 *   { "success": true, "user": { "id": "...", "email": "...", "name": "..." } }
 *
 * Errors:
 *   400 — Missing / invalid fields
 *   409 — Email already registered
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signToken, setAuthCookie } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limiter";
import { logger } from "@/lib/logger";

const SALT_ROUNDS = 12;

export async function POST(req: NextRequest) {
  // Rate limit: 5 requests per minute per IP
  const rateLimitResponse = checkRateLimit(req, 5);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      name?: string;
    };

    const { email, password, name } = body;

    // ── Validate input ──────────────────────────────────────────────────
    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { success: false, message: "Email is required" },
        { status: 400 },
      );
    }

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { success: false, message: "Password is required" },
        { status: 400 },
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, message: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return NextResponse.json(
        { success: false, message: "Invalid email format" },
        { status: 400 },
      );
    }

    // ── Check for existing user ─────────────────────────────────────────
    const existing = await prisma.user.findUnique({
      where: { email: trimmedEmail },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, message: "An account with this email already exists" },
        { status: 409 },
      );
    }

    // ── Hash password ──────────────────────────────────────────────────
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // ── Create user ────────────────────────────────────────────────────
    const user = await prisma.user.create({
      data: {
        email: trimmedEmail,
        name: name?.trim() || null,
        passwordHash,
      },
    });

    // ── Sign JWT ────────────────────────────────────────────────────────
    const token = signToken(user.id, user.email);

    // ── Build response with cookie ──────────────────────────────────────
    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
      },
      { status: 201 },
    );

    setAuthCookie(response, token);

    return response;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/auth/signup] Error:", errMsg);
    return NextResponse.json(
      { success: false, message: "Signup failed. Please try again." },
      { status: 500 },
    );
  }
}

/**
 * GET — return endpoint info for discoverability.
 */
export async function GET() {
  return NextResponse.json({
    endpoint: "POST /api/auth/signup",
    description: "Create a new user account. Returns JWT in httpOnly cookie.",
    requestBody: {
      email: "string (required)",
      password: "string (required, min 8 chars)",
      name: "string (optional)",
    },
    response: {
      success: "boolean",
      user: { id: "string", email: "string", name: "string | null" },
    },
  });
}
