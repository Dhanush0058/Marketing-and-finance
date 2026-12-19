import { NextRequest } from "next/server";
import {
  corsOptionsResponse,
  jsonResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";
import { addInquiry, listInquiries } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  const result = await listInquiries(siteId);
  if (!result) return jsonResponse({ error: `Site '${siteId}' not found.` }, 404);
  return jsonResponse(result);
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const res = await addInquiry(siteId, body);
  return jsonResponse(res.body, res.status);
}
