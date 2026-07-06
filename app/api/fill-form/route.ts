import { NextRequest, NextResponse } from "next/server";
import {
  validateFields,
  getFormStatus,
  generateReferenceNumber,
  FormField,
  FormType,
} from "@/lib/formFiller";

// ─── POST /api/fill-form ─────────────────────────────────────────────────────
// Validates a set of form fields and, if everything checks out, generates a
// reference number — mirroring the "Haan, Submit Karo 🚀" flow in FormPreview.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { formType, fields } = body as {
      formType?: FormType | "Unknown";
      fields?: FormField[];
    };

    if (!Array.isArray(fields)) {
      return NextResponse.json(
        { error: "Missing or invalid fields array" },
        { status: 400 }
      );
    }

    const errors = validateFields(fields);
    const status = getFormStatus(fields);

    if (errors.length > 0) {
      return NextResponse.json({
        success: false,
        status,
        errors,
        message: "Kuch fields adhuri hain. Pehle unhe complete karo.",
      });
    }

    const referenceNumber = generateReferenceNumber(formType ?? "Unknown");

    return NextResponse.json({
      success: true,
      status,
      referenceNumber,
      message: "Form submit ho gaya! ✅",
    });
  } catch (error) {
    console.error("[/api/fill-form] Error:", error);
    return NextResponse.json(
      { success: false, message: "Sorry, thoda masla aa gaya. Dobara try karo." },
      { status: 500 }
    );
  }
}
