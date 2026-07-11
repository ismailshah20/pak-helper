/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/auth/reset-password
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Accepts:
 *   { "token": "...", "newPassword": "..." }
 *
 * Validates the token:
 *   - Must exist in the PasswordResetToken table
 *   - Must not be expired (checked against expiresAt)
 *   - Must not have been used already
 *
 * If valid, hashes the new password with bcrypt, updates the User's
 * passwordHash, marks the token as used, and returns success.
 *
 * Response (200):
 *   { "success": true, "message": "Password has been reset successfully." }
 *
 * Errors:
 *   400 — Missing / invalid fields
 *   400 — Token expired or already used
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limiter";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  // Rate limit: 5 requests per minute per IP
  const rateLimitResponse = checkRateLimit(req, 5);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const body = (await req.json()) as {
      token?: string;
      newPassword?: string;
    };

    const { token, newPassword } = body;

    // ── Validate input ──────────────────────────────────────────────────
    if (!token || typeof token !== "string") {
      return NextResponse.json(
        { success: false, message: "Token is required" },
        { status: 400 },
      );
    }

    if (!newPassword || typeof newPassword !== "string") {
      return NextResponse.json(
        { success: false, message: "New password is required" },
        { status: 400 },
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        {
          success: false,
          message: "Password must be at least 8 characters",
        },
        { status: 400 },
      );
    }

    const trimmedToken = token.trim();

    // ── Find the token ──────────────────────────────────────────────────
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token: trimmedToken },
      include: { user: true },
    });

    if (!resetToken) {
      logger.log(
        "[/api/auth/reset-password] Invalid token:",
        `token="${trimmedToken.slice(0, 12)}..."`,
      );
      return NextResponse.json(
        { success: false, message: "Invalid or expired reset token." },
        { status: 400 },
      );
    }

    // ── Check expiry ────────────────────────────────────────────────────
    if (new Date() > resetToken.expiresAt) {
      logger.log(
        "[/api/auth/reset-password] Expired token:",
        `token="${trimmedToken.slice(0, 12)}..."`,
        `| expiredAt=${resetToken.expiresAt.toISOString()}`,
      );
      return NextResponse.json(
        { success: false, message: "Reset token has expired. Please request a new one." },
        { status: 400 },
      );
    }

    // ── Check if already used ───────────────────────────────────────────
    if (resetToken.used) {
      logger.log(
        "[/api/auth/reset-password] Already-used token:",
        `token="${trimmedToken.slice(0, 12)}..."`,
      );
      return NextResponse.json(
        { success: false, message: "This reset token has already been used." },
        { status: 400 },
      );
    }

    // ── Hash the new password ───────────────────────────────────────────
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    // ── Update user password and mark token as used (in a transaction) ──
    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { used: true },
      }),
    ]);

    logger.log(
      "[/api/auth/reset-password] Password reset successful:",
      `userId="${resetToken.userId}"`,
      `email="${resetToken.user.email}"`,
    );

    return NextResponse.json({
      success: true,
      message: "Password has been reset successfully. You can now sign in with your new password.",
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/auth/reset-password] Error:", errMsg);
    return NextResponse.json(
      { success: false, message: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}

/**
 * GET — return endpoint info.
 */
export async function GET() {
  return NextResponse.json({
    endpoint: "POST /api/auth/reset-password",
    description:
      "Reset a forgotten password using a secure token from the forgot-password flow. " +
      "Validates token expiry and usage, then updates the user's password hash.",
    requestBody: {
      token: "string (required) — the reset token from the URL",
      newPassword: "string (required, min 8 chars) — the new password",
    },
    response: {
      success: "boolean",
      message: "string",
    },
  });
}
