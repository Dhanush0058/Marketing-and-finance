import { NextRequest, NextResponse } from "next/server";
import {
  getActiveContent,
  getPublishedContent,
  patchSiteContent,
} from "@/lib/cms/store";
import {
  CORS_HEADERS,
  corsOptionsResponse,
  validateSiteId,
  verifySyncoraAuth,
} from "@/lib/cms/auth";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteError = validateSiteId(siteId);
  if (siteError) return siteError;

  const mode = request.nextUrl.searchParams.get("mode");
  if (mode === "preview") {
    const auth = verifySyncoraAuth(request);
    if (!auth.authorized) return auth.response!;
    const active = await getActiveContent(true);
    return NextResponse.json(
      {
        siteId,
        version: active.version,
        updatedAt: active.updatedAt,
        isPreview: active.isPreview,
        content: active.content,
      },
      { headers: { ...CORS_HEADERS, "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const published = await getPublishedContent();
  return NextResponse.json(
    {
      siteId,
      version: published.version,
      updatedAt: published.updatedAt,
      hasPreview: published.hasPreview,
      isPreview: false,
      content: published.content,
    },
    { headers: { ...CORS_HEADERS, "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteError = validateSiteId(siteId);
  if (siteError) return siteError;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "BadRequest", message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
    return NextResponse.json(
      { error: "BadRequest", message: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const body = rawBody as Record<string, unknown>;
  const queryMode = request.nextUrl.searchParams.get("mode");
  const modeParam =
    queryMode === "preview" || body.mode === "preview" ? "preview" : "publish";

  // Support both { patch: { ... }, summary } and direct partial fields { pricing: { ... } }
  const patchPayload =
    typeof body.patch === "object" && body.patch !== null && !Array.isArray(body.patch)
      ? (body.patch as Record<string, unknown>)
      : (() => {
          const rest = { ...body };
          delete rest.mode;
          delete rest.summary;
          return rest;
        })();

  if (Object.keys(patchPayload).length === 0) {
    return NextResponse.json(
      {
        error: "BadRequest",
        message: "No content fields provided to update.",
      },
      { status: 400 }
    );
  }

  const result = await patchSiteContent(patchPayload, {
    mode: modeParam,
    actor: auth.actor,
    summary: typeof body.summary === "string" ? body.summary : undefined,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: "ValidationError",
        message:
          "Content update failed pre-publish validation. No changes were applied.",
        issues: result.issues,
      },
      { status: 422 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      siteId,
      mode: result.mode,
      version: result.version,
      versionId: result.versionId,
      updatedAt: result.updatedAt,
      changedPaths: result.changedPaths,
      content: result.content,
    },
    { headers: CORS_HEADERS }
  );
}
