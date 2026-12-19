import { NextRequest, NextResponse } from "next/server";

export const DEFAULT_SYNCORA_API_KEY = "syncora_finedge_live_key_2026";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PATCH, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, x-api-key, Authorization, x-syncora-actor",
};

export function corsOptionsResponse(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function getExpectedApiKey(): string {
  return process.env.SYNCORA_API_KEY || DEFAULT_SYNCORA_API_KEY;
}

export function verifySyncoraAuth(request: NextRequest): {
  authorized: boolean;
  actor: string;
  response?: NextResponse;
} {
  const expectedKey = getExpectedApiKey();
  const headerKey = request.headers.get("x-api-key");
  const authHeader = request.headers.get("authorization");
  const bearerKey =
    authHeader && authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : null;

  const providedKey = headerKey || bearerKey;
  const actor = request.headers.get("x-syncora-actor") || "syncora-platform";

  if (!providedKey || providedKey !== expectedKey) {
    return {
      authorized: false,
      actor,
      response: NextResponse.json(
        {
          error: "Unauthorized",
          message:
            "Missing or invalid Syncora API key. Provide a valid key via 'x-api-key' or 'Authorization: Bearer <key>'.",
        },
        { status: 401 }
      ),
    };
  }

  return { authorized: true, actor };
}

export function validateSiteId(siteId: string): NextResponse | null {
  if (siteId !== "finedge") {
    return NextResponse.json(
      {
        error: "NotFound",
        message: `Unknown website identifier '${siteId}'. Expected 'finedge'.`,
      },
      { status: 404 }
    );
  }
  return null;
}
