import { NextRequest } from "next/server";
import { corsOptionsResponse, jsonResponse, validateSiteId } from "@/lib/cms/auth";
import { getMeta } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;
  const meta = await getMeta(siteId);
  if (!meta) return jsonResponse({ error: `Site '${siteId}' not found.` }, 404);
  return jsonResponse(meta);
}
