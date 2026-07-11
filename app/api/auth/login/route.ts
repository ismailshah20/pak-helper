/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/auth/login
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Accepts:
 *   { "email": "...", "password": "..." }
 *
 * Looks up the user by email, compares the password hash with bcryptjs,
 * signs a JWT, and returns it in an httpOnly cookie.
 *
 * Response (200):
 *   { "success": true, "user": { "id": "...", "email": "...", "name": "..." } }
 *
 * Errors:
 *   400 — Missing / invalid fields
 *   401 — Invalid email or password
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signToken, setAuthCookie } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limiter";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  // Rate limit: 5 requests per minute per IP
  const rateLimitResponse = checkRateLimit(req, 5);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const { email, password } = body;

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

    const trimmedEmail = email.trim().toLowerCase();

    // ── Look up user ────────────────────────────────────────────────────
    const user = await prisma.user.findUnique({
      where: { email: trimmedEmail },
    });

    if (!user || !user.passwordHash) {
      logger.log(
        "[/api/auth/login] User lookup:",
        `email="${trimmedEmail}"`,
        `| userFound=${!!user}`,
        `| hasPasswordHash=${!!user?.passwordHash}`,
      );
      // Use a generic message to avoid leaking which email exists
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 },
      );
    }

    // ── Verify password ─────────────────────────────────────────────────
    const passwordValid = await bcrypt.compare(password, user.passwordHash);

    if (!passwordValid) {
      logger.log(
        "[/api/auth/login] Password check:",
        `email="${trimmedEmail}"`,
        `| passwordValid=false`,
      );
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 },
      );
    }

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
      { status: 200 },
    );

    setAuthCookie(response, token);

    return response;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/auth/login] Error:", errMsg);
    return NextResponse.json(
      { success: false, message: "Login failed. Please try again." },
      { status: 500 },
    );
  }
}

/**
 * GET — return endpoint info for discoverability.
 */
export async function GET() {
  return NextResponse.json({
    endpoint: "POST /api/auth/login",
    description: "Authenticate with email + password. Returns JWT in httpOnly cookie.",
    requestBody: {
      email: "string (required)",
      password: "string (required)",
    },
    response: {
      success: "boolean",
      user: { id: "string", email: "string", name: "string | null" },
    },
  });
}
