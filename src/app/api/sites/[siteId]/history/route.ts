import { NextRequest, NextResponse } from "next/server";
import { getCmsState } from "@/lib/cms/store";
import { validateSiteId, verifySyncoraAuth } from "@/lib/cms/auth";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteError = validateSiteId(siteId);
  if (siteError) return siteError;

  const auth = verifySyncoraAuth(request);
  if (!auth.authorized) return auth.response!;

  const includeSnapshots =
    request.nextUrl.searchParams.get("includeSnapshots") === "true";
  const state = await getCmsState();

  const entries = state.history.map((entry) => ({
    versionId: entry.versionId,
    version: entry.version,
    timestamp: entry.timestamp,
    actor: entry.actor,
    action: entry.action,
    summary: entry.summary,
    changedPaths: entry.changedPaths,
    ...(includeSnapshots ? { snapshot: entry.snapshot } : {}),
  }));

  return NextResponse.json({
    siteId,
    currentVersion: state.currentVersion,
    updatedAt: state.updatedAt,
    hasPreview: state.preview !== null,
    totalEntries: entries.length,
    history: entries,
  });
}
