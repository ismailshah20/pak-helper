/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * POST /api/auth/forgot-password
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Accepts:
 *   { "email": "..." }
 *
 * Looks up the user by email. If found, generates a cryptographically secure
 * token, stores it in the PasswordResetToken table with a 30-minute expiry,
 * and logs the reset link to the console (since no email service is configured).
 *
 * Always returns a success message regardless of whether the email exists,
 * to avoid leaking which accounts are registered.
 *
 * Response (200):
 *   { "success": true, "message": "If that email is registered, a password reset link has been generated (check server console)." }
 *
 * Errors:
 *   400 — Missing / invalid email
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
    };

    const { email } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { success: false, message: "Email is required" },
        { status: 400 },
      );
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Look up the user
    const user = await prisma.user.findUnique({
      where: { email: trimmedEmail },
    });

    // Always return the same message to avoid leaking which emails exist
    const genericMessage =
      "If that email is registered, a password reset link has been generated (check server console).";

    if (!user) {
      console.log(
        "[/api/auth/forgot-password] No user found for:",
        `email="${trimmedEmail}"`,
      );
      return NextResponse.json({
        success: true,
        message: genericMessage,
      });
    }

    // Generate a secure random token
    const rawToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    // Save the token
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: rawToken,
        expiresAt,
      },
    });

    // Log the reset link (no email service configured yet)
    console.log(
      "═══════════════════════════════════════════════════════════\n" +
      `  RESET LINK for ${trimmedEmail}\n` +
      `  /reset-password?token=${rawToken}\n` +
      `  Expires at: ${expiresAt.toISOString()}\n` +
      "═══════════════════════════════════════════════════════════",
    );

    return NextResponse.json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/auth/forgot-password] Error:", errMsg);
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
    endpoint: "POST /api/auth/forgot-password",
    description:
      "Request a password reset. A secure token is generated with a 30-minute " +
      "expiry and logged to the server console (email sending not yet configured).",
    requestBody: {
      email: "string (required)",
    },
    response: {
      success: "boolean",
      message:
        "string — generic success message that doesn't reveal whether the email exists",
    },
  });
}
