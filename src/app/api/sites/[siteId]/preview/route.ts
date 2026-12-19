import { NextRequest, NextResponse } from "next/server";
import {
  discardPreviewContent,
  getCmsState,
  publishPreviewContent,
} from "@/lib/cms/store";
import { validateSiteId, verifySyncoraAuth } from "@/lib/cms/auth";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteError = validateSiteId(siteId);
  if (siteError) return siteError;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  const state = await getCmsState();
  return NextResponse.json({
    siteId,
    hasPreview: state.preview !== null,
    previewUpdatedAt: state.previewUpdatedAt,
    preview: state.preview,
  });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteError = validateSiteId(siteId);
  if (siteError) return siteError;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  let action = "publish";
  try {
    const body = (await request.json()) as { action?: string };
    if (body?.action === "discard") action = "discard";
  } catch {
    // default action is publish
  }

  if (action === "discard") {
    await discardPreviewContent();
    return NextResponse.json({
      ok: true,
      siteId,
      message: "Staged preview discarded.",
    });
  }

  const result = await publishPreviewContent(auth.actor);
  if (!result.ok) {
    return NextResponse.json(
      { error: "BadRequest", message: result.message },
      { status: 400 }
    );
  }

  return NextResponse.json({
    siteId,
    ...result,
  });
}
