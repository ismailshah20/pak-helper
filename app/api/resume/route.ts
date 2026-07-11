/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * /api/resume — Resume CRUD (scoped to the authenticated user)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * All endpoints require a valid JWT in the httpOnly "pakhelper_token" cookie.
 *
 * ── GET    /api/resume        — List all resumes for the current user
 * ── POST   /api/resume        — Create a new resume
 * ── PUT    /api/resume?id=xxx — Update an existing resume (must own it)
 * ── DELETE /api/resume?id=xxx — Delete a resume (must own it)
 *
 * Request/Response shapes:
 *
 * GET Response (200):
 *   { "success": true, "resumes": [ { id, title, content, filePath, createdAt, updatedAt }, ... ] }
 *
 * POST Request body:
 *   { "title": "string", "content": { ... CvData ... } | null, "filePath": "string | null" }
 * POST Response (201):
 *   { "success": true, "resume": { id, title, content, ... } }
 *
 * PUT Request body:
 *   { "title"?: "string", "content"?: { ... }, "filePath"?: "string | null" }
 * PUT Response (200):
 *   { "success": true, "resume": { id, title, content, ... } }
 *
 * DELETE Response (200):
 *   { "success": true, "message": "Resume deleted" }
 *
 * Errors:
 *   400 — Missing id (for PUT/DELETE)
 *   401 — Unauthenticated
 *   404 — Resume not found or does not belong to user
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-server";
import { logger } from "@/lib/logger";

// ─── Response type ───────────────────────────────────────────────────────────

export interface ResumeResponse {
  id: string;
  title: string;
  content: Prisma.JsonValue;
  filePath: string | null;
  createdAt: string;
  updatedAt: string;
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
  logger.error("[/api/resume] Error:", errMsg);
  return NextResponse.json(
    { success: false, message: "Something went wrong. Please try again." },
    { status: 500 },
  );
}

function buildResume(r: {
  id: string;
  title: string;
  content: Prisma.JsonValue;
  filePath: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ResumeResponse {
  return {
    id: r.id,
    title: r.title,
    content: r.content,
    filePath: r.filePath,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function getIdParam(req: NextRequest): string | null {
  const id = req.nextUrl.searchParams.get("id");
  return id && id.trim() ? id.trim() : null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// GET  — List all resumes for the authenticated user
// ═══════════════════════════════════════════════════════════════════════════════

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const resumes = await prisma.resume.findMany({
      where: { userId: auth.userId },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      resumes: resumes.map(buildResume),
    });
  } catch (error) {
    return serverError(error);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST — Create a new resume
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const body = (await req.json()) as {
      title?: string;
      content?: unknown;
      filePath?: string | null;
    };

    if (!body.title || typeof body.title !== "string") {
      return NextResponse.json(
        { success: false, message: "title (string) is required" },
        { status: 400 },
      );
    }

    const resume = await prisma.resume.create({
      data: {
        userId: auth.userId,
        title: body.title.trim(),
        content: body.content !== undefined ? (body.content as Prisma.InputJsonValue) : undefined,
        filePath: body.filePath ?? undefined,
      },
    });

    return NextResponse.json(
      { success: true, resume: buildResume(resume) },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PUT  — Update an existing resume (must belong to current user)
// ═══════════════════════════════════════════════════════════════════════════════

export async function PUT(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const id = getIdParam(req);
    if (!id) {
      return NextResponse.json(
        { success: false, message: "Query parameter ?id= is required" },
        { status: 400 },
      );
    }

    // Verify ownership
    const existing = await prisma.resume.findUnique({ where: { id } });
    if (!existing || existing.userId !== auth.userId) {
      return NextResponse.json(
        { success: false, message: "Resume not found or access denied" },
        { status: 404 },
      );
    }

    const body = (await req.json()) as {
      title?: string;
      content?: unknown;
      filePath?: string | null;
    };

    const updateData: Record<string, unknown> = {};

    if (typeof body.title === "string") {
      updateData.title = body.title.trim();
    }
    if (body.content !== undefined) {
      updateData.content = body.content as Prisma.InputJsonValue;
    }
    if (body.filePath !== undefined) {
      updateData.filePath = body.filePath;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, message: "No fields to update" },
        { status: 400 },
      );
    }

    const resume = await prisma.resume.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ success: true, resume: buildResume(resume) });
  } catch (error) {
    return serverError(error);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE — Remove a resume (must belong to current user)
// ═══════════════════════════════════════════════════════════════════════════════

export async function DELETE(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const id = getIdParam(req);
    if (!id) {
      return NextResponse.json(
        { success: false, message: "Query parameter ?id= is required" },
        { status: 400 },
      );
    }

    // Verify ownership
    const existing = await prisma.resume.findUnique({ where: { id } });
    if (!existing || existing.userId !== auth.userId) {
      return NextResponse.json(
        { success: false, message: "Resume not found or access denied" },
        { status: 404 },
      );
    }

    await prisma.resume.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: "Resume deleted",
    });
  } catch (error) {
    return serverError(error);
  }
}
