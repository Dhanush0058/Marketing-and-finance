import { NextRequest } from "next/server";
import { DEFAULT_SITE_ID, corsOptionsResponse, jsonResponse, verifySyncoraAuth } from "@/lib/cms/auth";
import { getPublicContent } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(request: NextRequest) {
  const preview =
    request.nextUrl.searchParams.get("preview") === "true" ||
    request.nextUrl.searchParams.get("mode") === "preview";
  if (preview) {
    const auth = verifySyncoraAuth(request);
    if (!auth.authorized) return auth.response!;
  }
  const data = await getPublicContent(DEFAULT_SITE_ID, preview);
  return jsonResponse(data);
}
