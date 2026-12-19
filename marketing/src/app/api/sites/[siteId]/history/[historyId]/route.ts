import { NextRequest } from "next/server";
import {
  corsOptionsResponse,
  jsonResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";
import { getHistoryEntry } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string; historyId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId, historyId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  const entry = await getHistoryEntry(siteId, historyId);
  if (!entry) return jsonResponse({ error: "History entry not found." }, 404);
  return jsonResponse(entry);
}
