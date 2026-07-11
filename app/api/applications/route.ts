/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * /api/applications — List & create applications (scoped to authenticated user)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * GET  — List all applications for the current user (newest first)
 * POST — Create a new application
 *
 * Both require a valid JWT in the httpOnly "pakhelper_token" cookie.
 *
 * GET Response (200):
 *   { "success": true, "applications": [ { id, title, company, ... }, ... ] }
 *
 * POST Request body:
 *   {
 *     "title": "string (required)",
 *     "company": "string (required)",
 *     "location"?: "string",
 *     "salary"?: "string",
 *     "formType"?: "string",
 *     "status"?: "Ready | Applied | Interview | Rejected | Hired",
 *     "url"?: "string",
 *     "referenceNumber"?: "string",
 *     "fields"?: Record<string,string>,
 *     "appliedOnSite"?: boolean
 *   }
 *
 * POST Response (201):
 *   { "success": true, "application": { id, title, company, ... } }
 *
 * Errors:
 *   400 — Missing required fields
 *   401 — Unauthenticated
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
  logger.error("[/api/applications] Error:", errMsg);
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
// GET — List all applications for the current user
// ═══════════════════════════════════════════════════════════════════════════════

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const apps = await prisma.application.findMany({
      where: { userId: auth.userId },
      orderBy: { appliedAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      applications: apps.map(buildApp),
    });
  } catch (error) {
    return serverError(error);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST — Create a new application
// ═══════════════════════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return unauthorized();

    const body = (await req.json()) as Record<string, unknown>;

    if (!body.title || typeof body.title !== "string") {
      return NextResponse.json(
        { success: false, message: "title (string) is required" },
        { status: 400 },
      );
    }
    if (!body.company || typeof body.company !== "string") {
      return NextResponse.json(
        { success: false, message: "company (string) is required" },
        { status: 400 },
      );
    }

    const validStatuses = ["Ready", "Applied", "Interview", "Rejected", "Hired"];
    const status = typeof body.status === "string" && validStatuses.includes(body.status)
      ? body.status
      : "Ready";

    const app = await prisma.application.create({
      data: {
        userId: auth.userId,
        title: body.title.trim(),
        company: body.company.trim(),
        location: typeof body.location === "string" ? body.location.trim() || null : null,
        salary: typeof body.salary === "string" ? body.salary.trim() || null : null,
        formType: typeof body.formType === "string" ? body.formType.trim() || null : null,
        status: status as Prisma.ApplicationCreateInput["status"],
        url: typeof body.url === "string" ? body.url.trim() || null : null,
        referenceNumber: typeof body.referenceNumber === "string" ? body.referenceNumber.trim() || null : null,
        fields: body.fields !== undefined ? (body.fields as Prisma.InputJsonValue) : undefined,
        appliedOnSite: typeof body.appliedOnSite === "boolean" ? body.appliedOnSite : false,
        appliedAt: new Date(),
      },
    });

    return NextResponse.json(
      { success: true, application: buildApp(app) },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}
