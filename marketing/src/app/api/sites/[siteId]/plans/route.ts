import { NextRequest } from "next/server";
import {
  corsOptionsResponse,
  jsonResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";
import {
  applyPatch,
  createMarketingPlan,
  listMarketingPlans,
} from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const data = await listMarketingPlans(siteId);
  if (!data) return jsonResponse({ error: `Site '${siteId}' not found.` }, 404);
  return jsonResponse(data);
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const res = await createMarketingPlan(
    siteId,
    body,
    String(body.actor ?? auth.actor ?? "mobile-app")
  );
  return jsonResponse(res.body, res.status === 200 ? 201 : res.status);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  if (typeof body.id !== "string" || !body.id.trim()) {
    return jsonResponse({ error: "Plan 'id' is required for PATCH." }, 400);
  }

  const res = await applyPatch(
    siteId,
    { marketingPlans: { items: [body] } },
    {
      mode: "publish",
      actor: String(body.actor ?? auth.actor ?? "mobile-app"),
      note: String(body.note ?? `Updated plan ${body.id}`),
    }
  );
  return jsonResponse(res.body, res.status);
}
