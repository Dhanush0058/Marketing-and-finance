import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const DEFAULT_SITE_ID = "growthx";
export const DEFAULT_SYNCORA_API_KEY = "syncora-growthx-demo-key-2026";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PATCH, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, X-API-Key, Authorization, x-syncora-actor",
};

export function corsOptionsResponse(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function jsonResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: {
      ...CORS_HEADERS,
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export function getExpectedApiKey(): string {
  return (
    process.env.SYNCORA_API_KEY ||
    process.env.GROWTHX_API_KEY ||
    DEFAULT_SYNCORA_API_KEY
  );
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifySyncoraAuth(request: NextRequest): {
  authorized: boolean;
  actor: string;
  response?: NextResponse;
} {
  const expectedKey = getExpectedApiKey();
  const headerKey = request.headers.get("x-api-key")?.trim() || "";
  const authHeader = request.headers.get("authorization")?.trim() || "";
  const bearerKey = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const providedKey = headerKey || bearerKey;
  const actor =
    request.headers.get("x-syncora-actor")?.trim() || "syncora-platform";

  if (!providedKey || !timingSafeEquals(providedKey, expectedKey)) {
    return {
      authorized: false,
      actor,
      response: jsonResponse(
        {
          error:
            "Unauthorized. Provide a valid Syncora API key via X-API-Key or Authorization: Bearer <key>.",
        },
        401
      ),
    };
  }

  return { authorized: true, actor };
}

export function validateSiteId(siteId: string): NextResponse | null {
  if (siteId !== DEFAULT_SITE_ID) {
    return jsonResponse(
      {
        error: `Unknown website identifier '${siteId}'. Expected '${DEFAULT_SITE_ID}'.`,
      },
      404
    );
  }
  return null;
}
