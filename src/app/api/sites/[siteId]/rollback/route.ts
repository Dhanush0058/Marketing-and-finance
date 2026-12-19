import { NextRequest, NextResponse } from "next/server";
import { rollbackSiteContent } from "@/lib/cms/store";
import { validateSiteId, verifySyncoraAuth } from "@/lib/cms/auth";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteError = validateSiteId(siteId);
  if (siteError) return siteError;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  let versionId: string | undefined;
  try {
    const body = (await request.json()) as { versionId?: string };
    if (typeof body?.versionId === "string" && body.versionId.trim()) {
      versionId = body.versionId.trim();
    }
  } catch {
    // optional body
  }

  const result = await rollbackSiteContent(versionId, auth.actor);
  if (!result.ok) {
    return NextResponse.json(
      { error: "RollbackError", message: result.message },
      { status: 404 }
    );
  }

  return NextResponse.json({
    siteId,
    ...result,
  });
}
