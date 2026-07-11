/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * PATCH /api/applications/[id] — Update status / edit an application
 * DELETE /api/applications/[id] — Delete an application
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Both require a valid JWT in the httpOnly "pakhelper_token" cookie.
 *
 * PATCH Request body (all optional):
 *   {
 *     "status"?: "Ready | Applied | Interview | Rejected | Hired",
 *     "appliedOnSite"?: boolean,
 *     "title"?: "string",
 *     "company"?: "string",
 *     "location"?: "string",
 *     "salary"?: "string",
 *     "formType"?: "string",
 *     "url"?: "string",
 *     "referenceNumber"?: "string",
 *     "fields"?: Record<string,string>
 *   }
 *
 * PATCH Response (200):
 *   { "success": true, "application": { ... } }
 *
 * DELETE Response (200):
 *   { "success": true, "message": "Application deleted" }
 *
 * Errors:
 *   400 — Missing fields to update
 *   401 — Unauthenticated
 *   404 — Not found or does not belong to user
 *   500 — Server error
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-server";
import type { AppStatus } from "@/lib/auth";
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
  logger.error("[/api/applications/[id]] Error:", errMsg);
  return NextResponse.json(
    { success: false, message: "Something went wrong. Please try again." },
    { status: 500 },
  );
}

function buildApp(a: {
  id: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
  formType: string | null;
  status: string;
  url: string | null;
  referenceNumber: string | null;
  screenshotPath: string | null;
  fields: Prisma.JsonValue;
  appliedOnSite: boolean | null;
  appliedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: a.id,
    title: a.title,
    company: a.company,
    location: a.location,
    salary: a.salary,
    formType: a.formType,
    status: a.status as AppStatus,
    url: a.url,
    referenceNumber: a.referenceNumber,
    screenshotPath: a.screenshotPath,
    fields: a.fields as Record<string, string> | null,
    appliedOnSite: a.appliedOnSite,
    appliedAt: a.appliedAt.toISOString(),
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PATCH — Update an application
// ═══════════════════════════════════════════════════════════════════════════════

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const { id } = params;

    // Verify ownership
    const existing = await prisma.application.findUnique({ where: { id } });
    if (!existing || existing.userId !== auth.userId) {
      return NextResponse.json(
        { success: false, message: "Application not found or access denied" },
        { status: 404 },
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const updateData: Record<string, unknown> = {};

    const validStatuses = ["Ready", "Applied", "Interview", "Rejected", "Hired"];
    if (typeof body.status === "string" && validStatuses.includes(body.status)) {
      updateData.status = body.status;
    }
    if (typeof body.appliedOnSite === "boolean") {
      updateData.appliedOnSite = body.appliedOnSite;
    }
    if (typeof body.title === "string") updateData.title = body.title.trim();
    if (typeof body.company === "string") updateData.company = body.company.trim();
    if (body.location !== undefined) updateData.location = body.location === null ? null : String(body.location).trim();
    if (body.salary !== undefined) updateData.salary = body.salary === null ? null : String(body.salary).trim();
    if (body.formType !== undefined) updateData.formType = body.formType === null ? null : String(body.formType).trim();
    if (body.url !== undefined) updateData.url = body.url === null ? null : String(body.url).trim();
    if (body.referenceNumber !== undefined) updateData.referenceNumber = body.referenceNumber === null ? null : String(body.referenceNumber).trim();
    if (body.fields !== undefined) updateData.fields = body.fields as Prisma.InputJsonValue;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, message: "No valid fields to update" },
        { status: 400 },
      );
    }

    const updated = await prisma.application.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ success: true, application: buildApp(updated) });
  } catch (error) {
    return serverError(error);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE — Remove an application
// ═══════════════════════════════════════════════════════════════════════════════

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const { id } = params;

    // Verify ownership
    const existing = await prisma.application.findUnique({ where: { id } });
    if (!existing || existing.userId !== auth.userId) {
      return NextResponse.json(
        { success: false, message: "Application not found or access denied" },
        { status: 404 },
      );
    }

    await prisma.application.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: "Application deleted",
    });
  } catch (error) {
    return serverError(error);
  }
}
