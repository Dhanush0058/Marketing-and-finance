import { NextRequest } from "next/server";
import {
  corsOptionsResponse,
  jsonResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";
import { applyPatch, getPublicContent } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const preview =
    request.nextUrl.searchParams.get("preview") === "true" ||
    request.nextUrl.searchParams.get("mode") === "preview";
  if (preview) {
    const auth = verifySyncoraAuth(request);
    if (!auth.authorized) return auth.response!;
  }
  const result = await getPublicContent(siteId, preview);
  if (!result) return jsonResponse({ error: `Site '${siteId}' not found.` }, 404);
  return jsonResponse(result);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonResponse({ error: "JSON body must be an object." }, 400);
  }

  const obj = body as Record<string, unknown>;
  const hasUpdatesEnvelope =
    typeof obj.updates === "object" && obj.updates !== null && !Array.isArray(obj.updates);
  const metaKeys = new Set(["mode", "actor", "note", "changeNote", "mergeArraysById", "updates"]);

  const patch: Record<string, unknown> = hasUpdatesEnvelope
    ? (obj.updates as Record<string, unknown>)
    : Object.fromEntries(Object.entries(obj).filter(([k]) => !metaKeys.has(k)));

  const modeRaw = String(obj.mode ?? "publish").toLowerCase();
  if (modeRaw !== "publish" && modeRaw !== "draft") {
    return jsonResponse({ error: "mode must be 'publish' or 'draft'." }, 400);
  }

  const res = await applyPatch(siteId, patch, {
    mode: modeRaw,
    actor: String(obj.actor ?? auth.actor),
    note: String(obj.note ?? obj.changeNote ?? ""),
    mergeArraysById: obj.mergeArraysById !== false,
  });
  return jsonResponse(res.body, res.status);
}
