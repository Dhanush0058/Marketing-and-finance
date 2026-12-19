import { NextRequest } from "next/server";
import { CORS_HEADERS, corsOptionsResponse, validateSiteId } from "@/lib/cms/auth";
import { subscribeSyncEvents } from "@/lib/cms/events";
import { getMeta } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteErr = validateSiteId(siteId);
  if (siteErr) return siteErr;

  const encoder = new TextEncoder();
  let unsubscribe = () => {};
  let keepAlive: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Stream closed
        }
      };

      const meta = await getMeta(siteId);
      send({
        type: "connected",
        siteId,
        version: meta?.version ?? 1,
        updatedAt: meta?.updatedAt ?? new Date().toISOString(),
      });

      unsubscribe = subscribeSyncEvents((event) => {
        if (event.siteId === siteId) send(event);
      });

      keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keep-alive\n\n`));
        } catch {
          if (keepAlive) clearInterval(keepAlive);
        }
      }, 20000);

      request.signal.addEventListener("abort", () => {
        unsubscribe();
        if (keepAlive) clearInterval(keepAlive);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      unsubscribe();
      if (keepAlive) clearInterval(keepAlive);
    },
  });

  return new Response(stream, {
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
