import { NextRequest } from "next/server";
import {
  corsOptionsResponse,
  jsonResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";
import { discardDraft } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  const res = await discardDraft(siteId);
  return jsonResponse(res.body, res.status);
}
