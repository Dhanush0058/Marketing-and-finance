import { NextRequest } from "next/server";
import {
  corsOptionsResponse,
  jsonResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";
import { dryRunValidate } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const hasUpdates =
    typeof body.updates === "object" && body.updates !== null && !Array.isArray(body.updates);
  const patch = hasUpdates
    ? (body.updates as Record<string, unknown>)
    : Object.fromEntries(Object.entries(body).filter(([k]) => k !== "mergeArraysById"));

  const res = await dryRunValidate(
    siteId,
    Object.keys(patch).length > 0 ? patch : null,
    body.mergeArraysById !== false
  );
  return jsonResponse(res.body, res.status);
}
