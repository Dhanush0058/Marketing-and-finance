import { NextRequest } from "next/server";
import { validateSiteId } from "@/lib/cms/auth";
import { subscribeCmsUpdates } from "@/lib/cms/events";
import { getPublishedContent } from "@/lib/cms/store";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ siteId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { siteId } = await context.params;
  const siteError = validateSiteId(siteId);
  if (siteError) return siteError;

  const encoder = new TextEncoder();
  const initial = await getPublishedContent();

  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      send("connected", {
        siteId,
        version: initial.version,
        updatedAt: initial.updatedAt,
      });

      const unsubscribe = subscribeCmsUpdates((evt) => {
        send("update", evt);
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Stream closed
        }
      }, 20000);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
      };

      request.signal.addEventListener("abort", () => {
        cleanup?.();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
