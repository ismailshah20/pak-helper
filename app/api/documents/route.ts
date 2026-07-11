/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * /api/documents — Uploaded document tracking (scoped to authenticated user)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * All endpoints require a valid JWT in the httpOnly "pakhelper_token" cookie.
 *
 * ── GET  /api/documents — List all uploaded documents for the current user
 * ── POST /api/documents — Record a document that was uploaded/saved
 *
 * GET Response (200):
 *   {
 *     "success": true,
 *     "documents": [
 *       { "id": "...", "fileName": "resume.pdf", "filePath": "/uploads/...",
 *         "fileSize": 12345, "mimeType": "application/pdf", "category": "resume",
 *         "createdAt": "2025-01-01T00:00:00.000Z" },
 *       ...
 *     ]
 *   }
 *
 * POST Request body:
 *   {
 *     "fileName": "string (required)",
 *     "filePath": "string (required)",
 *     "fileSize": "number (required)",
 *     "mimeType": "string (required)",
 *     "category": "string (optional)"   // e.g. "resume", "photo", "certificate", "transcript", "cnic"
 *   }
 *
 * POST Response (201):
 *   { "success": true, "document": { id, fileName, filePath, fileSize, mimeType, category, createdAt } }
 *
 * Errors:
 *   400 — Missing required fields
 *   401 — Unauthenticated
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-server";
import { logger } from "@/lib/logger";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function unauthorized() {
  return NextResponse.json(
    { success: false, message: "Authentication required. Please sign in." },
    { status: 401 },
  );
}

function serverError(error: unknown) {
  const errMsg = error instanceof Error ? error.message : String(error);
  logger.error("[/api/documents] Error:", errMsg);
  return NextResponse.json(
    { success: false, message: "Something went wrong. Please try again." },
    { status: 500 },
  );
}

function buildDoc(d: {
  id: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  category: string | null;
  createdAt: Date;
}) {
  return {
    id: d.id,
    fileName: d.fileName,
    filePath: d.filePath,
    fileSize: d.fileSize,
    mimeType: d.mimeType,
    category: d.category,
    createdAt: d.createdAt.toISOString(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// GET — List all uploaded documents for the current user
// ═══════════════════════════════════════════════════════════════════════════════

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const docs = await prisma.uploadedDocument.findMany({
      where: { userId: auth.userId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      documents: docs.map(buildDoc),
    });
  } catch (error) {
    return serverError(error);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST — Record a document that was uploaded
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const body = (await req.json()) as {
      fileName?: string;
      filePath?: string;
      fileSize?: number;
      mimeType?: string;
      category?: string;
    };

    // ── Validate required fields ──────────────────────────────────────
    if (!body.fileName || typeof body.fileName !== "string") {
      return NextResponse.json(
        { success: false, message: "fileName (string) is required" },
        { status: 400 },
      );
    }
    if (!body.filePath || typeof body.filePath !== "string") {
      return NextResponse.json(
        { success: false, message: "filePath (string) is required" },
        { status: 400 },
      );
    }
    if (typeof body.fileSize !== "number" || body.fileSize < 0) {
      return NextResponse.json(
        { success: false, message: "fileSize (positive number) is required" },
        { status: 400 },
      );
    }
    if (!body.mimeType || typeof body.mimeType !== "string") {
      return NextResponse.json(
        { success: false, message: "mimeType (string) is required" },
        { status: 400 },
      );
    }

    const doc = await prisma.uploadedDocument.create({
      data: {
        userId: auth.userId,
        fileName: body.fileName.trim(),
        filePath: body.filePath.trim(),
        fileSize: body.fileSize,
        mimeType: body.mimeType.trim(),
        category: typeof body.category === "string" ? body.category.trim() || null : null,
      },
    });

    return NextResponse.json(
      { success: true, document: buildDoc(doc) },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}
