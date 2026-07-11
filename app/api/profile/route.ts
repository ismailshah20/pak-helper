/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * GET /api/profile  — Fetch the current user's profile (User + UserProfile)
 * PUT /api/profile  — Update the current user's profile (upsert UserProfile)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Both endpoints require a valid JWT in the httpOnly "pakhelper_token" cookie.
 *
 * GET Response (200):
 *   {
 *     "success": true,
 *     "profile": {
 *       "name": "string | null",
 *       "email": "string",
 *       "phone": "string | null",
 *       "city": "string | null",
 *       "profession": "string | null",
 *       "skills": "string[]",
 *       "experience": "array | null",
 *       "education": "array | null",
 *       "createdAt": "ISO string"
 *     }
 *   }
 *
 * PUT Request body:
 *   {
 *     "name": "string (optional)",
 *     "phone": "string (optional)",
 *     "city":  "string (optional)",
 *     "profession": "string (optional)",
 *     "skills": "string[] (optional)",
 *     "experience": "array (optional)",
 *     "education": "array (optional)"
 *   }
 *
 * PUT Response (200):
 *   { "success": true, "profile": { ... merged profile ... } }
 *
 * Errors:
 *   401 — Unauthenticated (missing or invalid JWT)
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-server";
import { logger } from "@/lib/logger";

// ─── Response shape ───────────────────────────────────────────────────────────

export interface ProfileResponse {
  name: string | null;
  email: string;
  phone: string | null;
  city: string | null;
  profession: string | null;
  skills: Prisma.JsonValue;
  experience: Prisma.JsonValue;
  education: Prisma.JsonValue;
  createdAt: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function unauthorized() {
  return NextResponse.json(
    { success: false, message: "Authentication required. Please sign in." },
    { status: 401 },
  );
}

function serverError(error: unknown) {
  const errMsg = error instanceof Error ? error.message : String(error);
  logger.error("[/api/profile] Error:", errMsg);
  return NextResponse.json(
    { success: false, message: "Something went wrong. Please try again." },
    { status: 500 },
  );
}

// ─── Prisma JSON helper ───────────────────────────────────────────────────────

/**
 * Safely cast an arbitrary value to Prisma.InputJsonValue so it can be passed
 * to Prisma create/update calls for Json? fields.
 */
function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function buildProfileResponse(user: {
  name: string | null;
  email: string;
  createdAt: Date;
  profile: {
    phone: string | null;
    city: string | null;
    profession: string | null;
    skills: Prisma.JsonValue;
    experience: Prisma.JsonValue;
    education: Prisma.JsonValue;
  } | null;
}): ProfileResponse {
  return {
    name: user.name,
    email: user.email,
    phone: user.profile?.phone ?? null,
    city: user.profile?.city ?? null,
    profession: user.profile?.profession ?? null,
    skills: user.profile?.skills ?? [],
    experience: user.profile?.experience ?? null,
    education: user.profile?.education ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// GET
// ═══════════════════════════════════════════════════════════════════════════════

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      include: { profile: true },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      profile: buildProfileResponse(user),
    });
  } catch (error) {
    return serverError(error);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PUT
// ═══════════════════════════════════════════════════════════════════════════════

export async function PUT(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const body = (await req.json()) as Record<string, unknown>;

    // ── Update User-level fields ────────────────────────────────────
    const userUpdate: Record<string, string | null> = {};

    if (typeof body.name === "string") {
      userUpdate.name = body.name.trim() || null;
    }

    if (typeof body.email === "string") {
      const trimmed = body.email.trim().toLowerCase();
      // Check for conflicts before updating email
      const existing = await prisma.user.findUnique({
        where: { email: trimmed },
      });
      if (existing && existing.id !== auth.userId) {
        return NextResponse.json(
          { success: false, message: "This email is already in use by another account." },
          { status: 409 },
        );
      }
      userUpdate.email = trimmed;
    }

    if (Object.keys(userUpdate).length > 0) {
      await prisma.user.update({
        where: { id: auth.userId },
        data: userUpdate,
      });
    }

    // ── Upsert UserProfile ──────────────────────────────────────────
    // Build the update payload with proper Prisma types.
    const createData: Record<string, unknown> = { userId: auth.userId };
    const updateData: Record<string, unknown> = {};

    if (typeof body.phone === "string") {
      const val = body.phone.trim() || null;
      createData.phone = val;
      updateData.phone = val;
    }
    if (typeof body.city === "string") {
      const val = body.city.trim() || null;
      createData.city = val;
      updateData.city = val;
    }
    if (typeof body.profession === "string") {
      const val = body.profession.trim() || null;
      createData.profession = val;
      updateData.profession = val;
    }
    if (body.skills !== undefined) {
      createData.skills = toJsonValue(body.skills);
      updateData.skills = toJsonValue(body.skills);
    }
    if (body.experience !== undefined) {
      createData.experience = toJsonValue(body.experience);
      updateData.experience = toJsonValue(body.experience);
    }
    if (body.education !== undefined) {
      createData.education = toJsonValue(body.education);
      updateData.education = toJsonValue(body.education);
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.userProfile.upsert({
        where: { userId: auth.userId },
        create: createData as Prisma.UserProfileCreateInput,
        update: updateData as Prisma.UserProfileUpdateInput,
      });
    }

    // ── Return the full merged profile ───────────────────────────────
    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      include: { profile: true },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found after update." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      profile: buildProfileResponse(user),
    });
  } catch (error) {
    return serverError(error);
  }
}
