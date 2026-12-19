import { NextRequest } from "next/server";
import {
  corsOptionsResponse,
  jsonResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";
import { rollbackSite } from "@/lib/cms/store";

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
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const versionNum =
    typeof body.version === "number"
      ? body.version
      : typeof body.version === "string" && /^\d+$/.test(body.version)
      ? Number(body.version)
      : undefined;

  const res = await rollbackSite(siteId, {
    historyId: typeof body.historyId === "string" ? body.historyId : undefined,
    version: versionNum,
    actor: String(body.actor ?? auth.actor),
    note: String(body.note ?? ""),
  });
  return jsonResponse(res.body, res.status);
}
