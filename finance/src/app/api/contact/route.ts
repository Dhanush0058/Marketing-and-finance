import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { promises as fs } from "fs";
import os from "os";
import path from "path";

const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(80),
  email: z.string().trim().email("Please enter a valid email address"),
  phone: z.string().trim().max(30).optional(),
  service: z.string().trim().max(80).optional(),
  message: z
    .string()
    .trim()
    .min(10, "Please share a few details (at least 10 characters)")
    .max(1500),
});

const INQUIRIES_FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), "finedge-data", "contact-inquiries.json")
  : path.join(process.cwd(), "data", "contact-inquiries.json");

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = contactSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message: "Please check your form details.",
        issues: parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 422 }
    );
  }

  const inquiry = {
    id: `inq-${Date.now()}`,
    submittedAt: new Date().toISOString(),
    ...parsed.data,
  };

  try {
    await fs.mkdir(path.dirname(INQUIRIES_FILE), { recursive: true });
    let existing: unknown[] = [];
    try {
      const raw = await fs.readFile(INQUIRIES_FILE, "utf-8");
      existing = JSON.parse(raw) as unknown[];
    } catch {
      existing = [];
    }
    await fs.writeFile(
      INQUIRIES_FILE,
      JSON.stringify([inquiry, ...existing].slice(0, 100), null, 2),
      "utf-8"
    );
  } catch {
    // Non-fatal if file write fails
  }

  return NextResponse.json({
    ok: true,
    inquiryId: inquiry.id,
    message:
      "Thank you for reaching out to FinEdge. A senior advisor will contact you within 4 business hours.",
  });
}
