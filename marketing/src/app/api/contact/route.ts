import { NextRequest } from "next/server";
import { DEFAULT_SITE_ID, corsOptionsResponse, jsonResponse } from "@/lib/cms/auth";
import { addInquiry } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }
  const res = await addInquiry(DEFAULT_SITE_ID, body);
  return jsonResponse(res.body, res.status);
}
