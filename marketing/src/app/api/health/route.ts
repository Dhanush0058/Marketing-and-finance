import { DEFAULT_SITE_ID, corsOptionsResponse, jsonResponse } from "@/lib/cms/auth";
import { getMeta } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET() {
  const meta = await getMeta(DEFAULT_SITE_ID);
  return jsonResponse({
    status: "ok",
    service: "growthx-syncora-api",
    siteId: DEFAULT_SITE_ID,
    version: meta?.version ?? null,
    timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  });
}
