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
 * and sends a password reset email via Resend.
 *
 * Always returns a success message regardless of whether the email exists,
 * to avoid leaking which accounts are registered.
 *
 * Response (200):
 *   { "success": true, "message": "If that email is registered, a password reset link has been sent." }
 *
 * Errors:
 *   400 — Missing / invalid email
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limiter";
import { logger } from "@/lib/logger";

// ── Resend client ────────────────────────────────────────────────────────────

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error(
      "RESEND_API_KEY environment variable is not set. " +
        "Add it to .env.local: RESEND_API_KEY=your-resend-api-key",
    );
  }
  return new Resend(apiKey);
}

function getSenderAddress(): string {
  return process.env.RESEND_FROM || "PakHelper <noreply@pakhelper.vercel.app>";
}

// ── Email template ───────────────────────────────────────────────────────────

function buildResetEmailHtml(link: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Password</title>
  <style>
    body { margin: 0; padding: 0; background-color: #0a192f; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .container { max-width: 480px; margin: 40px auto; background: linear-gradient(135deg, #0a192f 0%, #112240 100%); border: 1px solid #1e3a5f; border-radius: 16px; overflow: hidden; }
    .header { padding: 32px 32px 0; text-align: center; }
    .logo { display: inline-flex; align-items: center; gap: 8px; }
    .logo-icon { width: 28px; height: 28px; background: #14b8a6; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; font-size: 16px; }
    .logo-text { font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; }
    .body { padding: 24px 32px 32px; }
    h1 { font-size: 18px; font-weight: 700; color: #ffffff; margin: 0 0 8px; text-align: center; }
    p { font-size: 14px; line-height: 1.6; color: #94a3b8; margin: 0 0 20px; text-align: center; }
    .btn-container { text-align: center; margin: 28px 0; }
    .btn { display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #0d9488, #14b8a6); color: #ffffff; font-size: 15px; font-weight: 700; text-decoration: none; border-radius: 12px; box-shadow: 0 4px 20px rgba(20, 184, 166, 0.3); }
    .btn:hover { background: linear-gradient(135deg, #0f766e, #0d9488); }
    .note { font-size: 12px; color: #64748b; text-align: center; margin: 20px 0 0; padding-top: 20px; border-top: 1px solid #1e3a5f; }
    .footer { padding: 0 32px 24px; text-align: center; }
    .footer p { font-size: 11px; color: #475569; margin: 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">
        <span class="logo-icon">✦</span>
        <span class="logo-text">PakHelper</span>
      </div>
    </div>
    <div class="body">
      <h1>Reset Your Password</h1>
      <p>We received a request to reset the password for your PakHelper account. Click the button below to set a new password.</p>
      <div class="btn-container">
        <a href="${link}" class="btn">Reset Password</a>
      </div>
      <p style="font-size: 13px; color: #64748b; margin-bottom: 0;">
        Or copy this link into your browser:<br />
        <span style="font-size: 11px; word-break: break-all; color: #475569;">${link}</span>
      </p>
      <div class="note">
        This link will expire in <strong>30 minutes</strong>. If you didn't request a password reset, you can safely ignore this email.
      </div>
    </div>
    <div class="footer">
      <p>PakHelper — AI-powered job application assistant for Pakistan</p>
    </div>
  </div>
</body>
</html>`;
}

// ── POST handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // Rate limit: 5 requests per minute per IP
  const rateLimitResponse = checkRateLimit(req, 5);
  if (rateLimitResponse) return rateLimitResponse;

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
      "If that email is registered, a password reset link has been sent.";

    if (!user) {
      logger.log(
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

    // ── Send email via Resend ────────────────────────────────────────────
    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL ||
      (process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");
    const resetLink = `${baseUrl}/reset-password?token=${rawToken}`;

    try {
      const resend = getResendClient();
      const from = getSenderAddress();

      const { error } = await resend.emails.send({
        from,
        to: [trimmedEmail],
        subject: "Reset Your PakHelper Password",
        html: buildResetEmailHtml(resetLink),
      });

      if (error) {
        logger.error(
          "[/api/auth/forgot-password] Resend error:",
          error,
        );
        // Fall back to logging the link
        logger.log(
          "═══════════════════════════════════════════════════════════\n" +
            `  RESET LINK for ${trimmedEmail}\n` +
            `  ${resetLink}\n` +
            `  Expires at: ${expiresAt.toISOString()}\n` +
            "  (Resend failed — link logged as fallback)\n" +
            "═══════════════════════════════════════════════════════════",
        );
      } else {
        logger.log(
          "[/api/auth/forgot-password] Reset email sent:",
          `email="${trimmedEmail}"`,
          `| resetLink=${resetLink}`,
        );
      }
    } catch (emailErr) {
      // If Resend fails, log the link so it's not completely lost
      logger.error(
        "[/api/auth/forgot-password] Resend client error:",
        emailErr instanceof Error ? emailErr.message : String(emailErr),
      );
      logger.log(
        "═══════════════════════════════════════════════════════════\n" +
          `  RESET LINK for ${trimmedEmail} (Resend unavailable)\n` +
          `  ${resetLink}\n` +
          `  Expires at: ${expiresAt.toISOString()}\n` +
          "═══════════════════════════════════════════════════════════",
      );
    }

    return NextResponse.json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error("[/api/auth/forgot-password] Error:", errMsg);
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
      "expiry and sent to the user's email via Resend.",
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
